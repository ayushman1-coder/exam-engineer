import { sql } from "./db";

export type DailyActivityBump = {
  questionsSolved?: number;
  correct?: number;
  incorrect?: number;
  practiceSeconds?: number;
  testSeconds?: number;
  /** ISO date `YYYY-MM-DD`; defaults to today (UTC). */
  activityDate?: string;
};

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

/** Upsert counters on daily_activity for a guest. */
export async function bumpDailyActivity(
  guestId: string,
  bump: DailyActivityBump,
): Promise<void> {
  const date = bump.activityDate ?? todayUtc();
  const questionsSolved = Math.max(0, Math.floor(bump.questionsSolved ?? 0));
  const correct = Math.max(0, Math.floor(bump.correct ?? 0));
  const incorrect = Math.max(0, Math.floor(bump.incorrect ?? 0));
  const practiceSeconds = Math.max(0, Math.floor(bump.practiceSeconds ?? 0));
  const testSeconds = Math.max(0, Math.floor(bump.testSeconds ?? 0));

  if (
    questionsSolved === 0 &&
    correct === 0 &&
    incorrect === 0 &&
    practiceSeconds === 0 &&
    testSeconds === 0
  ) {
    return;
  }

  await sql(
    `insert into daily_activity (
       guest_id, activity_date, questions_solved, correct_count, incorrect_count,
       practice_seconds, test_seconds
     ) values ($1, $2::date, $3, $4, $5, $6, $7)
     on conflict (guest_id, activity_date) do update set
       questions_solved = daily_activity.questions_solved + excluded.questions_solved,
       correct_count = daily_activity.correct_count + excluded.correct_count,
       incorrect_count = daily_activity.incorrect_count + excluded.incorrect_count,
       practice_seconds = daily_activity.practice_seconds + excluded.practice_seconds,
       test_seconds = daily_activity.test_seconds + excluded.test_seconds`,
    [guestId, date, questionsSolved, correct, incorrect, practiceSeconds, testSeconds],
  );
}
