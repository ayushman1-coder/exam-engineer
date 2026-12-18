import { connection } from "next/server";
import { sql } from "@/lib/db";
import { json, jsonError } from "@/lib/http";

export async function GET(req: Request) {
  await connection();
  const subject = new URL(req.url).searchParams.get("subject")?.trim();
  if (!subject) return jsonError("subject query param is required", 400);

  const rows = await sql<{
    id: string;
    subject_id: string;
    slug: string;
    name: string;
    question_count: number;
  }>(
    `select c.id, c.subject_id, c.slug, c.name,
            (
              select count(distinct q.id)::int
              from questions q
              where q.chapter_id = c.id
                 or exists (
                   select 1 from question_chapters qc
                   where qc.chapter_id = c.id and qc.question_id = q.id
                 )
            ) as question_count
     from chapters c
     where c.subject_id = $1
     order by c.name`,
    [subject],
  );

  return json({
    subject,
    chapters: rows.map((r) => ({
      ...r,
      questionCount: r.question_count,
    })),
  });
}
