import { sql } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { json } from "@/lib/http";

export async function GET() {
  const guestId = await getOptionalGuestId();
  if (!guestId) return json({ subjects: [] });
  const rows = await sql(
    `select q.subject_id as subject,
            count(*) filter (where aq.is_correct is not null or aq.selected_option is not null or aq.numerical_value is not null)::int as attempted,
            count(*) filter (where aq.is_correct=true)::int as correct,
            count(*) filter (where aq.is_correct=false)::int as incorrect,
            coalesce(sum(aq.active_seconds),0)::int as time_seconds,
            coalesce(sum(aq.marks_awarded),0)::float as marks
     from attempt_questions aq
     join test_attempts ta on ta.id=aq.attempt_id
     join questions q on q.id=aq.question_id
     where ta.guest_id=$1
     group by q.subject_id
     order by q.subject_id`,
    [guestId],
  );
  return json({
    subjects: rows.map((r: Record<string, unknown>) => {
      const correct = Number(r.correct || 0);
      const incorrect = Number(r.incorrect || 0);
      const attempted = Number(r.attempted || 0);
      const graded = correct + incorrect;
      return {
        ...r,
        accuracy: graded ? (100 * correct) / graded : null,
        averageSeconds: attempted ? Number(r.time_seconds) / attempted : null,
      };
    }),
  });
}
