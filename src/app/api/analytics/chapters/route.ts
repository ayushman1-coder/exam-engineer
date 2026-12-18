import { sql } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { json } from "@/lib/http";

export async function GET() {
  const guestId = await getOptionalGuestId();
  if (!guestId) return json({ chapters: [] });
  // Join only this guest's attempt_questions so aggregates never mix visitors.
  const rows = await sql(
    `select c.id as chapter_id, c.name as chapter_name, c.subject_id,
            (select count(*)::int from questions qq where qq.chapter_id=c.id) as available,
            count(aq.id) filter (where aq.is_correct is not null or aq.selected_option is not null or aq.numerical_value is not null)::int as attempted,
            count(aq.id) filter (where aq.is_correct=true)::int as correct,
            count(aq.id) filter (where aq.is_correct=false)::int as incorrect,
            coalesce(avg(aq.active_seconds) filter (where aq.active_seconds > 0),0)::float as avg_seconds
     from chapters c
     inner join questions q on q.chapter_id=c.id
     inner join attempt_questions aq on aq.question_id=q.id
     inner join test_attempts ta on ta.id=aq.attempt_id and ta.guest_id=$1
     group by c.id, c.name, c.subject_id
     having count(aq.id) > 0
     order by
       case when (count(aq.id) filter (where aq.is_correct=true)+count(aq.id) filter (where aq.is_correct=false))>0
         then (count(aq.id) filter (where aq.is_correct=true))::float /
              nullif((count(aq.id) filter (where aq.is_correct=true)+count(aq.id) filter (where aq.is_correct=false)),0)
         else 1 end asc,
       c.name
     limit 100`,
    [guestId],
  );
  return json({
    chapters: rows.map((r: Record<string, unknown>) => {
      const correct = Number(r.correct || 0);
      const incorrect = Number(r.incorrect || 0);
      const graded = correct + incorrect;
      return {
        ...r,
        accuracy: graded ? (100 * correct) / graded : null,
      };
    }),
  });
}
