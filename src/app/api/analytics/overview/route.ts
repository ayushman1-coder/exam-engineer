import { activityRange, computeStreak } from "@/lib/activity";
import { sqlOne } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { json } from "@/lib/http";

export async function GET() {
  const guestId = await getOptionalGuestId();
  if (!guestId) {
    return json({
      totalQuestionsSolved: 0,
      totalCorrect: 0,
      totalIncorrect: 0,
      totalUnattemptedInCompletedTests: 0,
      overallAccuracy: null,
      totalTestsCompleted: 0,
      totalPracticeSessions: 0,
      totalStudySeconds: 0,
      averageSecondsPerQuestion: null,
      streak: 0,
      questionsSolvedToday: 0,
    });
  }
  const agg = await sqlOne<{
    solved: number;
    correct: number;
    incorrect: number;
    unattempted: number;
    tests: number;
    practice: number;
    study_seconds: number;
  }>(
    `select
      coalesce(sum(case when aq.is_correct is not null or aq.selected_option is not null or aq.numerical_value is not null then 1 else 0 end),0)::int as solved,
      coalesce(sum(case when aq.is_correct=true then 1 else 0 end),0)::int as correct,
      coalesce(sum(case when aq.is_correct=false then 1 else 0 end),0)::int as incorrect,
      coalesce(sum(case when ta.status='submitted' and aq.is_correct is null and aq.selected_option is null and aq.numerical_value is null then 1 else 0 end),0)::int as unattempted,
      coalesce(sum(case when ta.mode='test' and ta.status='submitted' then 1 else 0 end),0)::int as tests,
      coalesce(sum(case when ta.mode='practice' and ta.status='submitted' then 1 else 0 end),0)::int as practice,
      coalesce(sum(aq.active_seconds),0)::int as study_seconds
     from test_attempts ta
     left join attempt_questions aq on aq.attempt_id=ta.id
     where ta.guest_id=$1`,
    [guestId],
  );

  const attemptCounts = await sqlOne<{ tests: number; practice: number }>(
    `select
      count(*) filter (where mode='test' and status='submitted')::int as tests,
      count(*) filter (where mode='practice' and status='submitted')::int as practice
     from test_attempts where guest_id=$1`,
    [guestId],
  );

  const streak = await computeStreak(guestId);
  const today = await activityRange(guestId, 0);
  const solved = agg?.solved ?? 0;
  const correct = agg?.correct ?? 0;
  const incorrect = agg?.incorrect ?? 0;
  const graded = correct + incorrect;
  const study = agg?.study_seconds ?? 0;

  return json({
    totalQuestionsSolved: solved,
    totalCorrect: correct,
    totalIncorrect: incorrect,
    totalUnattemptedInCompletedTests: agg?.unattempted ?? 0,
    overallAccuracy: graded ? (100 * correct) / graded : null,
    totalTestsCompleted: attemptCounts?.tests ?? 0,
    totalPracticeSessions: attemptCounts?.practice ?? 0,
    totalStudySeconds: study,
    averageSecondsPerQuestion: solved ? study / solved : null,
    streak,
    questionsSolvedToday: today[0]?.questions_solved ?? 0,
  });
}
