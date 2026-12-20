import { connection } from "next/server";
import {
  catalogFilterQuestions,
  catalogQuestionListItem,
} from "@/lib/catalog";
import { databaseReady, sql } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { parseQuestionFilters } from "@/lib/filters";
import { json, jsonError } from "@/lib/http";
import { countQuestions, listQuestionIds } from "@/lib/questions";

async function catalogList(filters: ReturnType<typeof parseQuestionFilters>) {
  const listed = await catalogFilterQuestions(filters);
  return json({
    total: listed.total,
    offset: filters.offset ?? 0,
    limit: filters.limit ?? 50,
    questions: listed.questions.map(catalogQuestionListItem),
  });
}

export async function GET(req: Request) {
  await connection();
  const guestId = await getOptionalGuestId();
  const sp = new URL(req.url).searchParams;
  const filters = parseQuestionFilters(sp, guestId ?? undefined);
  filters.limit = filters.limit ?? 50;
  filters.offset = filters.offset ?? 0;
  filters.order = filters.order ?? "original";

  if (!(await databaseReady())) {
    try {
      return await catalogList(filters);
    } catch (err) {
      console.error("questions catalog", err);
      return jsonError("Questions are unavailable", 503);
    }
  }

  try {
    const [total, ids] = await Promise.all([
      countQuestions(filters),
      listQuestionIds(filters),
    ]);

    if (!ids.length) {
      return json({ total, offset: filters.offset, limit: filters.limit, questions: [] });
    }

    const rows = await sql<{
      id: string;
      subject_id: string;
      chapter_id: string | null;
      chapter_name: string | null;
      year: number | null;
      type: string;
      q_no: number | null;
    }>(
      `select q.id, q.subject_id, q.chapter_id, c.name as chapter_name,
              q.year, q.type, q.q_no
       from questions q
       left join chapters c on c.id = q.chapter_id
       where q.id = any($1)`,
      [ids],
    );
    const byId = new Map(rows.map((r) => [r.id, r]));
    const questions = ids.map((id) => byId.get(id)).filter(Boolean);

    return json({
      total,
      offset: filters.offset,
      limit: filters.limit,
      questions,
    });
  } catch (err) {
    console.error("questions", err);
    try {
      return await catalogList(filters);
    } catch (catalogErr) {
      console.error("questions catalog", catalogErr);
      return jsonError("Questions are unavailable", 503);
    }
  }
}
