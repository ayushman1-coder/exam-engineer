import { sql } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { json } from "@/lib/http";

export async function GET(req: Request) {
  const guestId = await getOptionalGuestId();
  const sp = new URL(req.url).searchParams;
  if (!guestId) return json({ tests: [] });
  const limit = Math.min(Math.max(Number(sp.get("limit") ?? 100) || 100, 1), 200);
  const offset = Math.max(Number(sp.get("offset") ?? 0) || 0, 0);

  const rows = await sql(
    `select id, title, mode, source_type, status, marks_obtained, total_marks, accuracy,
            correct_count, incorrect_count, unattempted_count, total_active_seconds,
            started_at::text, submitted_at::text, created_at::text,
            cardinality(question_ids) as question_count
     from test_attempts
     where guest_id=$1 and mode='test'
     order by created_at desc
     limit $2 offset $3`,
    [guestId, limit, offset],
  );
  return json({ tests: rows });
}
