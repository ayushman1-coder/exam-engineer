import { connection } from "next/server";
import { catalogFilters } from "@/lib/catalog";
import { sql } from "@/lib/db";
import { json } from "@/lib/http";

export async function GET() {
  await connection();
  try {
    const [subjects, years, sessions, types, difficulties, chapters] = await Promise.all([
      sql<{ id: string }>(`select id from subjects order by id`),
      sql<{ year: number }>(
        `select distinct year from questions
         where year is not null
         order by year desc`,
      ),
      sql<{ session_label: string }>(
        `select distinct session_label from exam_papers
         where session_label is not null and session_label <> ''
         order by session_label`,
      ),
      sql<{ type: string }>(`select distinct type from questions order by type`),
      sql<{ difficulty: string }>(
        `select distinct difficulty from questions where difficulty is not null order by difficulty`,
      ),
      sql<{ id: string; name: string; subject_id: string }>(
        `select id, name, subject_id from chapters order by subject_id, name`,
      ),
    ]);

    if (!years.length && !chapters.length) return json(catalogFilters());

    return json({
      subjects: subjects.map((s) => s.id),
      years: years.map((y) => y.year),
      sessions: sessions.map((s) => s.session_label),
      types: types.map((t) => t.type),
      difficulties: difficulties.map((d) => d.difficulty),
      chapters,
    });
  } catch (err) {
    console.error("meta/filters", err);
    return json(catalogFilters());
  }
}
