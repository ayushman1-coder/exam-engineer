import { connection } from "next/server";
import { sql, sqlOne } from "@/lib/db";
import { json, jsonError } from "@/lib/http";

const SUBJECT_ORDER = ["physics", "chemistry", "mathematics"] as const;

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await ctx.params;
  const paper = await sqlOne<{
    id: string;
    exam: string;
    year: number;
    exam_date: string | null;
    shift: number | null;
    session_label: string | null;
    question_count: number;
    source_page_url: string | null;
    source_pdf_url: string | null;
  }>(
    `select id, exam, year, exam_date::text as exam_date, shift, session_label,
            question_count, source_page_url, source_pdf_url
     from exam_papers where id=$1`,
    [id],
  );
  if (!paper) return jsonError("Paper not found", 404);

  const countRow = await sqlOne<{ c: number }>(
    `select count(*)::int as c from questions where paper_id=$1`,
    [id],
  );

  const typeRows = await sql<{ subject_id: string; type: string; c: number }>(
    `select subject_id, type, count(*)::int as c
     from questions
     where paper_id=$1
     group by subject_id, type`,
    [id],
  );

  const bySubject: Record<
    string,
    { total: number; mcq: number; numerical: number; other: number }
  > = {};
  for (const subject of SUBJECT_ORDER) {
    bySubject[subject] = { total: 0, mcq: 0, numerical: 0, other: 0 };
  }
  let mcq = 0;
  let numerical = 0;
  let other = 0;
  for (const row of typeRows) {
    const subject = String(row.subject_id || "").toLowerCase();
    const bucket =
      bySubject[subject] ??
      (bySubject[subject] = { total: 0, mcq: 0, numerical: 0, other: 0 });
    bucket.total += row.c;
    if (row.type === "mcq_single" || row.type === "mcq_multi" || row.type === "assert_reason") {
      bucket.mcq += row.c;
      mcq += row.c;
    } else if (row.type === "numerical") {
      bucket.numerical += row.c;
      numerical += row.c;
    } else {
      bucket.other += row.c;
      other += row.c;
    }
  }

  const liveCount = countRow?.c ?? 0;
  const durationSeconds = 3 * 60 * 60;

  return json({
    paper: {
      ...paper,
      live_question_count: liveCount,
    },
    breakdown: {
      total: liveCount,
      mcq,
      numerical,
      other,
      bySubject,
      durationSeconds,
      marking: {
        mcq: { correct: 4, incorrect: -1 },
        numerical: { correct: 4, incorrect: 0 },
        note: "Default JEE Main Paper-1 style marking unless a paper-specific scheme is stored.",
      },
    },
  });
}
