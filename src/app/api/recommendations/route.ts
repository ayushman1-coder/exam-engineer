import { sql } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { json } from "@/lib/http";

export async function GET() {
  const guestId = await getOptionalGuestId();
  if (!guestId) return json({ recommendations: [], reason: "Start practising to unlock recommendations." });
  const attempted = await sql<{ c: number }>(
    `select count(*)::int c from attempt_questions aq
     join test_attempts ta on ta.id=aq.attempt_id
     where ta.guest_id=$1 and (aq.is_correct is not null or aq.selected_option is not null)`,
    [guestId],
  );
  if ((attempted[0]?.c ?? 0) < 10) {
    return json({
      recommendations: [],
      reason: "Need at least 10 answered questions before personalised recommendations.",
    });
  }

  const weak = await sql<{
    chapter_id: string;
    chapter_name: string;
    subject_id: string;
    incorrect: number;
    graded: number;
    accuracy: number;
    avg_seconds: number;
  }>(
    `select c.id as chapter_id, c.name as chapter_name, c.subject_id,
            count(*) filter (where aq.is_correct=false)::int as incorrect,
            count(*) filter (where aq.is_correct is not null)::int as graded,
            (100.0 * count(*) filter (where aq.is_correct=true) /
              nullif(count(*) filter (where aq.is_correct is not null),0))::float as accuracy,
            coalesce(avg(aq.active_seconds),0)::float as avg_seconds
     from attempt_questions aq
     join test_attempts ta on ta.id=aq.attempt_id
     join questions q on q.id=aq.question_id
     join chapters c on c.id=q.chapter_id
     where ta.guest_id=$1 and q.chapter_id is not null
     group by c.id, c.name, c.subject_id
     having count(*) filter (where aq.is_correct is not null) >= 3
     order by accuracy asc nulls last, incorrect desc
     limit 5`,
    [guestId],
  );

  const recommendations = weak.map((w) => ({
    type: "weak_chapter",
    chapterId: w.chapter_id,
    chapterName: w.chapter_name,
    subjectId: w.subject_id,
    accuracy: w.accuracy,
    reason: `Low accuracy (${Number(w.accuracy).toFixed(0)}%) with ${w.incorrect} incorrect answers in ${w.chapter_name}. Practise incorrect and unattempted questions from this chapter.`,
    suggested: {
      mode: "practice",
      chapterIds: [w.chapter_id],
      onlyIncorrect: true,
      count: 15,
    },
  }));

  const slow = weak.filter((w) => w.avg_seconds >= 120).slice(0, 2);
  for (const s of slow) {
    recommendations.push({
      type: "slow_chapter",
      chapterId: s.chapter_id,
      chapterName: s.chapter_name,
      subjectId: s.subject_id,
      accuracy: s.accuracy,
      reason: `Average ${Math.round(s.avg_seconds)}s per question in ${s.chapter_name}. Try a short timed practice set.`,
      suggested: {
        mode: "test",
        chapterIds: [s.chapter_id],
        onlyIncorrect: false,
        count: 10,
      },
    });
  }

  return json({ recommendations });
}
