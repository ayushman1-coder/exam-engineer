import { connection } from "next/server";
import { sql } from "@/lib/db";
import { csvParam, intCsvParam, json } from "@/lib/http";

export async function GET(req: Request) {
  await connection();
  const sp = new URL(req.url).searchParams;
  const where: string[] = ["1=1"];
  const params: unknown[] = [];

  const years = intCsvParam(sp.get("years") ?? sp.get("year"));
  if (years?.length) {
    params.push(years);
    where.push(`year = any($${params.length})`);
  }
  const sessions = csvParam(sp.get("sessions") ?? sp.get("session"));
  if (sessions?.length) {
    params.push(sessions);
    where.push(`session_label = any($${params.length})`);
  }
  const dates = csvParam(sp.get("dates") ?? sp.get("date"));
  if (dates?.length) {
    params.push(dates);
    where.push(`exam_date::text = any($${params.length})`);
  }
  const shifts = intCsvParam(sp.get("shifts") ?? sp.get("shift"));
  if (shifts?.length) {
    params.push(shifts);
    where.push(`shift = any($${params.length})`);
  }

  const rows = await sql<{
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
     from exam_papers
     where ${where.join(" and ")}
     order by year desc, exam_date nulls last, shift nulls last, id`,
    params,
  );

  return json({ papers: rows });
}
