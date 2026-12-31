import {
  catalogFilterQuestions,
  catalogQuestionListItem,
} from "@/lib/catalog";
import { databaseReady, sql } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { json, jsonError } from "@/lib/http";
import { countQuestions, listQuestionIds } from "@/lib/questions";

async function catalogSearch(q: string, limit: number, offset: number) {
  const listed = await catalogFilterQuestions({
    search: q,
    limit,
    offset,
    order: "newest",
  });
  return json({
    q,
    total: listed.total,
    offset,
    limit,
    questions: listed.questions.map((question) => ({
      ...catalogQuestionListItem(question),
      stem_latex: (question.stem_latex || "").slice(0, 900),
    })),
  });
}

export async function GET(req: Request) {
  await getOptionalGuestId();
  const sp = new URL(req.url).searchParams;
  // Longer than any phrase in a question is of no use, and each search reads every paper.
  const q = (sp.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return jsonError("Type at least two letters", 400);

  const limit = Math.min(Math.max(Number(sp.get("limit") ?? 30) || 30, 1), 100);
  const offset = Math.max(Number(sp.get("offset") ?? 0) || 0, 0);
  const filters = { search: q, limit, offset, order: "original" as const };

  if (!(await databaseReady())) {
    try {
      return await catalogSearch(q, limit, offset);
    } catch (err) {
      console.error("search catalog", err);
      return jsonError("Search is unavailable", 503);
    }
  }

  try {
    const [total, ids] = await Promise.all([
      countQuestions(filters),
      listQuestionIds(filters),
    ]);

    if (!ids.length) {
      return json({ q, total, offset, limit, questions: [] });
    }

    const rows = await sql<{
      id: string;
      subject_id: string;
      chapter_id: string | null;
      chapter_name: string | null;
      year: number | null;
      type: string;
      q_no: number | null;
      stem_latex: string;
    }>(
      `select q.id, q.subject_id, q.chapter_id, c.name as chapter_name,
              q.year, q.type, q.q_no, left(q.stem_latex, 900) as stem_latex
       from questions q
       left join chapters c on c.id = q.chapter_id
       where q.id = any($1)`,
      [ids],
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    const questions = ids.map((id) => byId.get(id)).filter(Boolean);

    return json({ q, total, offset, limit, questions });
  } catch (err) {
    console.error("search", err);
    try {
      return await catalogSearch(q, limit, offset);
    } catch (catalogErr) {
      console.error("search catalog", catalogErr);
      return jsonError("Search is unavailable", 503);
    }
  }
}
