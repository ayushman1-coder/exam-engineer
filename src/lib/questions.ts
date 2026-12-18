import { sql } from "./db";
import type { QuestionDetail, QuestionOption, QuestionAsset } from "./types";

export type QuestionFilters = {
  subjectIds?: string[];
  chapterIds?: string[];
  topicIds?: string[];
  years?: number[];
  sessions?: string[];
  examDates?: string[];
  shifts?: number[];
  types?: string[];
  difficulties?: string[];
  paperId?: string;
  bookmarkedGuestId?: string;
  onlyIncorrectForGuest?: string;
  onlyUnattemptedForGuest?: string;
  search?: string;
  limit?: number;
  offset?: number;
  order?: "original" | "random" | "q_no";
};

function buildWhere(f: QuestionFilters) {
  const where: string[] = ["1=1"];
  const params: unknown[] = [];
  const add = (clause: string, value: unknown) => {
    params.push(value);
    where.push(clause.replace("?", `$${params.length}`));
  };

  if (f.paperId) add("q.paper_id = ?", f.paperId);
  if (f.subjectIds?.length) {
    params.push(f.subjectIds);
    where.push(`q.subject_id = any($${params.length})`);
  }
  if (f.chapterIds?.length) {
    // Always bind as a text[] and use = any(...). A length===1 special-case
    // previously used `q.chapter_id = $n` while still pushing the array, so
    // single-chapter pages (Practice) always matched 0 questions.
    params.push(f.chapterIds);
    where.push(`(q.chapter_id = any($${params.length}) or exists (
      select 1 from question_chapters qc where qc.question_id=q.id and qc.chapter_id = any($${params.length})
    ))`);
  }
  if (f.topicIds?.length) {
    params.push(f.topicIds);
    where.push(`q.topic_id = any($${params.length})`);
  }
  if (f.years?.length) {
    params.push(f.years);
    where.push(`q.year = any($${params.length})`);
  }
  if (f.sessions?.length) {
    params.push(f.sessions);
    where.push(`q.session_label = any($${params.length})`);
  }
  if (f.examDates?.length) {
    params.push(f.examDates);
    where.push(`q.exam_date::text = any($${params.length})`);
  }
  if (f.shifts?.length) {
    params.push(f.shifts);
    where.push(`q.shift = any($${params.length})`);
  }
  if (f.types?.length) {
    params.push(f.types);
    where.push(`q.type = any($${params.length})`);
  }
  if (f.difficulties?.length) {
    params.push(f.difficulties);
    where.push(`q.difficulty = any($${params.length})`);
  }
  if (f.search?.trim()) {
    params.push(`%${f.search.trim()}%`);
    where.push(`(q.id ilike $${params.length} or q.search_text ilike $${params.length} or q.stem_latex ilike $${params.length})`);
  }
  if (f.bookmarkedGuestId) {
    params.push(f.bookmarkedGuestId);
    where.push(`exists (select 1 from bookmarks b where b.question_id=q.id and b.guest_id=$${params.length})`);
  }
  if (f.onlyIncorrectForGuest) {
    params.push(f.onlyIncorrectForGuest);
    where.push(`exists (
      select 1 from attempt_questions aq
      join test_attempts ta on ta.id=aq.attempt_id
      where aq.question_id=q.id and ta.guest_id=$${params.length} and aq.is_correct=false
    )`);
  }
  if (f.onlyUnattemptedForGuest) {
    params.push(f.onlyUnattemptedForGuest);
    where.push(`not exists (
      select 1 from attempt_questions aq
      join test_attempts ta on ta.id=aq.attempt_id
      where aq.question_id=q.id and ta.guest_id=$${params.length}
        and (aq.answered_at is not null or aq.selected_option is not null or aq.numerical_value is not null)
    )`);
  }

  return { whereSql: where.join(" and "), params };
}

export async function countQuestions(f: QuestionFilters = {}): Promise<number> {
  const { whereSql, params } = buildWhere(f);
  const rows = await sql<{ c: number }>(
    `select count(*)::int as c from questions q where ${whereSql}`,
    params,
  );
  return rows[0]?.c ?? 0;
}

export async function listQuestionIds(f: QuestionFilters = {}): Promise<string[]> {
  const { whereSql, params } = buildWhere(f);
  let order = "q.year nulls last, q.paper_id nulls last, q.q_no nulls last, q.id";
  // md5 hash order is much cheaper than ORDER BY random() on large chapters.
  if (f.order === "random") order = "md5(q.id || clock_timestamp()::text)";
  if (f.order === "q_no") {
    // Full papers: Physics → Chemistry → Maths, then q_no (CBT-style sections).
    order = f.paperId
      ? `case q.subject_id when 'physics' then 1 when 'chemistry' then 2 when 'mathematics' then 3 else 4 end, q.q_no nulls last, q.id`
      : "q.q_no nulls last, q.id";
  }
  const limit = Math.min(Math.max(f.limit ?? 50, 1), 500);
  const offset = Math.max(f.offset ?? 0, 0);
  params.push(limit);
  const limitIdx = params.length;
  params.push(offset);
  const offsetIdx = params.length;
  const rows = await sql<{ id: string }>(
    `select q.id from questions q where ${whereSql} order by ${order} limit $${limitIdx} offset $${offsetIdx}`,
    params,
  );
  return rows.map((r) => r.id);
}

export async function getQuestionsByIds(
  ids: string[],
  opts: { includeAnswers?: boolean; guestId?: string } = {},
): Promise<QuestionDetail[]> {
  if (!ids.length) return [];
  const rows = await sql<QuestionDetail>(
    `select q.*, c.name as chapter_name
     from questions q
     left join chapters c on c.id=q.chapter_id
     where q.id = any($1)`,
    [ids],
  );
  const options = await sql<{
    question_id: string;
    label: string;
    latex: string | null;
    url: string | null;
  }>(
    `select qo.question_id, qo.label, qo.latex, a.url
     from question_options qo
     left join assets a on a.id=qo.asset_id
     where qo.question_id = any($1)
     order by qo.sort_order, qo.label`,
    [ids],
  );
  const assets = await sql<{
    question_id: string;
    role: string;
    url: string;
    alt: string | null;
    position: number;
  }>(
    `select qa.question_id, qa.role, a.url, a.alt, qa.position
     from question_assets qa
     join assets a on a.id=qa.asset_id
     where qa.question_id = any($1)
     order by qa.position`,
    [ids],
  );

  let bookmarks = new Set<string>();
  if (opts.guestId) {
    const b = await sql<{ question_id: string }>(
      `select question_id from bookmarks where guest_id=$1 and question_id = any($2)`,
      [opts.guestId, ids],
    );
    bookmarks = new Set(b.map((x) => x.question_id));
  }

  const optMap = new Map<string, QuestionOption[]>();
  for (const o of options) {
    const list = optMap.get(o.question_id) || [];
    list.push({ label: o.label, latex: o.latex, image_url: o.url });
    optMap.set(o.question_id, list);
  }
  const assetMap = new Map<string, QuestionAsset[]>();
  for (const a of assets) {
    const list = assetMap.get(a.question_id) || [];
    list.push({ role: a.role, url: a.url, alt: a.alt, position: a.position });
    assetMap.set(a.question_id, list);
  }

  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((q) => {
      const detail: QuestionDetail = {
        ...(q as QuestionDetail),
        options: optMap.get(q!.id) || [],
        assets: assetMap.get(q!.id) || [],
        bookmarked: bookmarks.has(q!.id),
      };
      if (!opts.includeAnswers) {
        detail.correct_option = null;
        detail.correct_value = null;
        detail.solution_latex = null;
      }
      return detail;
    });
}
