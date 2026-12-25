import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import indexJson from "./catalog-index.json";
import type { QuestionDetail } from "./types";

export type CatalogPaper = {
  id: string;
  exam: string;
  year: number;
  exam_date: string | null;
  shift: number | null;
  session_label: string | null;
  question_count: number;
  source_page_url: string | null;
  source_pdf_url: string | null;
  bySubject: Record<string, { total: number; mcq: number; numerical: number; other: number }>;
  types: string[];
};

export type CatalogChapter = {
  id: string;
  subject_id: string;
  slug: string;
  name: string;
  question_count: number;
  years: number[];
  yearCounts: Record<string, number>;
};

type CatalogIndex = { papers: CatalogPaper[]; chapters: CatalogChapter[] };

const index = indexJson as CatalogIndex;

const packCache = new Map<string, Promise<QuestionDetail[]>>();
const PACK_CACHE_LIMIT = 12;
let liteCache: Promise<QuestionDetail[]> | undefined;

export function catalogIndex(): CatalogIndex {
  return index;
}

export function catalogYears() {
  type ShiftNode = { shift: number | null; paperId: string; questionCount: number };
  type DateNode = { examDate: string | null; shifts: ShiftNode[] };
  type SessionNode = { label: string | null; dates: DateNode[] };
  type YearNode = {
    year: number;
    sessions: SessionNode[];
    paperCount: number;
    questionCount: number;
  };

  const years = new Map<number, YearNode>();
  const papers = [...index.papers].sort((a, b) => {
    if (a.year !== b.year) return b.year - a.year;
    const session = String(a.session_label || "").localeCompare(String(b.session_label || ""));
    if (session) return session;
    const date = String(a.exam_date || "").localeCompare(String(b.exam_date || ""));
    if (date) return date;
    return (a.shift ?? 99) - (b.shift ?? 99) || a.id.localeCompare(b.id);
  });

  for (const paper of papers) {
    let year = years.get(paper.year);
    if (!year) {
      year = { year: paper.year, sessions: [], paperCount: 0, questionCount: 0 };
      years.set(paper.year, year);
    }
    year.paperCount += 1;
    year.questionCount += paper.question_count || 0;

    let session = year.sessions.find((s) => s.label === paper.session_label);
    if (!session) {
      session = { label: paper.session_label, dates: [] };
      year.sessions.push(session);
    }
    let dateNode = session.dates.find((d) => d.examDate === paper.exam_date);
    if (!dateNode) {
      dateNode = { examDate: paper.exam_date, shifts: [] };
      session.dates.push(dateNode);
    }
    dateNode.shifts.push({
      shift: paper.shift,
      paperId: paper.id,
      questionCount: paper.question_count || 0,
    });
  }

  return [...years.values()].sort((a, b) => b.year - a.year);
}

export function catalogChapters(subject: string) {
  return index.chapters
    .filter((c) => c.subject_id === subject)
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((c) => ({
      id: c.id,
      subject_id: c.subject_id,
      slug: c.slug,
      name: c.name,
      question_count: c.question_count,
      questionCount: c.question_count,
    }));
}

export function catalogFilters() {
  const years = new Set<number>();
  for (const paper of index.papers) years.add(paper.year);
  for (const chapter of index.chapters) {
    for (const year of chapter.years || []) years.add(year);
  }
  const sessions = [
    ...new Set(index.papers.map((p) => p.session_label).filter((s): s is string => Boolean(s))),
  ].sort();
  const types = [...new Set(index.papers.flatMap((p) => p.types || []))].sort();
  return {
    subjects: ["chemistry", "mathematics", "physics"],
    years: [...years].sort((a, b) => b - a),
    sessions,
    types,
    difficulties: [] as string[],
    chapters: index.chapters.map((c) => ({
      id: c.id,
      name: c.name,
      subject_id: c.subject_id,
    })),
  };
}

export function catalogPaperList(filters: {
  years?: number[];
  sessions?: string[];
  dates?: string[];
  shifts?: number[];
}) {
  return index.papers
    .filter((p) => !filters.years?.length || filters.years.includes(p.year))
    .filter(
      (p) =>
        !filters.sessions?.length ||
        (p.session_label != null && filters.sessions.includes(p.session_label)),
    )
    .filter(
      (p) => !filters.dates?.length || (p.exam_date != null && filters.dates.includes(p.exam_date)),
    )
    .filter(
      (p) => !filters.shifts?.length || (p.shift != null && filters.shifts.includes(p.shift)),
    )
    .sort((a, b) => {
      if (a.year !== b.year) return b.year - a.year;
      return (
        String(a.exam_date || "").localeCompare(String(b.exam_date || "")) ||
        (a.shift ?? 99) - (b.shift ?? 99) ||
        a.id.localeCompare(b.id)
      );
    })
    .map((p) => ({
      id: p.id,
      exam: p.exam,
      year: p.year,
      exam_date: p.exam_date,
      shift: p.shift,
      session_label: p.session_label,
      question_count: p.question_count,
      source_page_url: p.source_page_url,
      source_pdf_url: p.source_pdf_url,
    }));
}

export function catalogPaper(id: string) {
  return index.papers.find((p) => p.id === id) || null;
}

export function catalogChapter(id: string) {
  return index.chapters.find((c) => c.id === id) || null;
}

export function catalogQuestionCount(filters: {
  chapterIds?: string[];
  years?: number[];
  subjectIds?: string[];
  paperId?: string;
  sessions?: string[];
  examDates?: string[];
  shifts?: number[];
  types?: string[];
}) {
  if (filters.paperId) {
    return catalogPaper(filters.paperId)?.question_count ?? 0;
  }
  if (filters.chapterIds?.length) {
    const wanted = new Set(filters.chapterIds);
    let total = 0;
    for (const chapter of index.chapters) {
      if (!wanted.has(chapter.id)) continue;
      if (filters.subjectIds?.length && !filters.subjectIds.includes(chapter.subject_id)) continue;
      if (!filters.years?.length) {
        total += chapter.question_count;
        continue;
      }
      for (const year of filters.years) {
        total += chapter.yearCounts?.[String(year)] ?? 0;
      }
    }
    return total;
  }
  return index.papers
    .filter((p) => !filters.years?.length || filters.years.includes(p.year))
    .filter((p) => !filters.sessions?.length || (p.session_label && filters.sessions.includes(p.session_label)))
    .filter((p) => !filters.examDates?.length || (p.exam_date && filters.examDates.includes(p.exam_date)))
    .filter((p) => !filters.shifts?.length || (p.shift != null && filters.shifts.includes(p.shift)))
    .reduce((sum, p) => sum + p.question_count, 0);
}

function packFileNames(id: string) {
  const encoded = `${encodeURIComponent(id)}.json.gz`;
  const decoded = `${id}.json.gz`;
  return encoded === decoded ? [encoded] : [encoded, decoded];
}

export async function readLocalFile(relPath: string): Promise<Buffer | null> {
  const candidates = [
    path.join(process.cwd(), "seed", "catalog", relPath),
    path.join(process.cwd(), "public", "__catalog", relPath),
  ];
  for (const file of candidates) {
    try {
      return await readFile(/* turbopackIgnore: true */ file);
    } catch {
      /* try the next candidate */
    }
  }
  return null;
}

async function readLocalPack(kind: "papers" | "chapters", id: string): Promise<Buffer | null> {
  for (const name of packFileNames(id)) {
    const buf = await readLocalFile(path.join(kind, name));
    if (buf) return buf;
  }
  return null;
}

export async function readAssetFile(relPath: string): Promise<Buffer | null> {
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const assets = getCloudflareContext().env.ASSETS;
    if (!assets) return null;
    const url = `https://assets.local/__catalog/${relPath}`;
    const response = await assets.fetch(url, { redirect: "manual" });
    if (!response.ok) {
      await response.body?.cancel();
      return null;
    }
    return Buffer.from(await response.arrayBuffer());
  } catch {
    return null;
  }
}

async function readAssetPack(kind: "papers" | "chapters", id: string): Promise<Buffer | null> {
  const encoded = await readAssetFile(`${kind}/${encodeURIComponent(id)}.json.gz`);
  if (encoded) return encoded;
  if (encodeURIComponent(id) !== id) {
    return readAssetFile(`${kind}/${id}.json.gz`);
  }
  return null;
}

async function readPackBytes(kind: "papers" | "chapters", id: string): Promise<Buffer> {
  const local = await readLocalPack(kind, id);
  if (local) return local;
  const asset = await readAssetPack(kind, id);
  if (asset) return asset;
  throw new Error(`Catalog pack not found: ${kind}/${id}`);
}

async function readPack(kind: "papers" | "chapters", id: string): Promise<QuestionDetail[]> {
  const key = `${kind}:${id}`;
  const cached = packCache.get(key);
  if (cached) return cached;
  const pending = (async () => {
    const buf = await readPackBytes(kind, id);
    const parsed = JSON.parse(gunzipSync(buf).toString("utf8")) as {
      questions: QuestionDetail[];
    };
    // A wrong numerical answer costs a mark only since 2022.
    return (parsed.questions || []).map((q) =>
      q.type === "numerical" ? { ...q, negative_marks: (q.year ?? 0) >= 2022 ? 1 : 0 } : q,
    );
  })();
  packCache.set(key, pending);
  if (packCache.size > PACK_CACHE_LIMIT) {
    const oldest = packCache.keys().next().value;
    if (oldest && oldest !== key) packCache.delete(oldest);
  }
  try {
    return await pending;
  } catch (err) {
    packCache.delete(key);
    throw err;
  }
}

function asCatalogQuestion(row: Partial<QuestionDetail> & { id: string }): QuestionDetail {
  return {
    id: row.id,
    subject_id: row.subject_id || "",
    chapter_id: row.chapter_id ?? null,
    topic_id: row.topic_id ?? null,
    paper_id: row.paper_id ?? null,
    q_no: row.q_no ?? null,
    section: row.section ?? null,
    type: row.type || "other",
    stem_latex: row.stem_latex || "",
    marks: row.marks ?? 4,
    negative_marks: row.negative_marks ?? 1,
    difficulty: row.difficulty ?? null,
    correct_option: null,
    correct_value: null,
    value_tolerance: null,
    solution_latex: null,
    solution_status: row.solution_status || "pending",
    year: row.year ?? null,
    shift: row.shift ?? null,
    exam_date: row.exam_date ?? null,
    session_label: row.session_label ?? null,
    options: [],
    assets: [],
    chapter_name: row.chapter_name ?? null,
    bookmarked: false,
  };
}

async function loadLiteQuestions(): Promise<QuestionDetail[]> {
  if (liteCache) return liteCache;
  liteCache = (async () => {
    const local = await readLocalFile("questions-lite.json.gz");
    const asset = local ?? (await readAssetFile("questions-lite.json.gz"));
    if (!asset) throw new Error("Catalog questions index not found");
    const parsed = JSON.parse(gunzipSync(asset).toString("utf8")) as {
      questions?: Array<Partial<QuestionDetail> & { id: string }>;
    };
    return (parsed.questions || []).map(asCatalogQuestion);
  })();
  try {
    return await liteCache;
  } catch (err) {
    liteCache = undefined;
    throw err;
  }
}

export async function catalogPaperQuestions(paperId: string) {
  return readPack("papers", paperId);
}

export async function catalogChapterQuestions(chapterId: string) {
  return readPack("chapters", chapterId);
}

export function stripCatalogAnswers(question: QuestionDetail, includeAnswers: boolean): QuestionDetail {
  if (includeAnswers) return { ...question, bookmarked: false };
  return {
    ...question,
    correct_option: null,
    correct_value: null,
    solution_latex: null,
    bookmarked: false,
  };
}

export type CatalogQuestionFilters = {
  subjectIds?: string[];
  chapterIds?: string[];
  years?: number[];
  sessions?: string[];
  examDates?: string[];
  shifts?: number[];
  types?: string[];
  paperId?: string;
  search?: string;
  limit?: number;
  offset?: number;
  order?: "original" | "random" | "q_no";
};

function matchesCatalogFilters(question: QuestionDetail, filters: CatalogQuestionFilters) {
  if (filters.paperId && question.paper_id !== filters.paperId) return false;
  if (filters.subjectIds?.length && !filters.subjectIds.includes(question.subject_id)) return false;
  if (filters.chapterIds?.length && (!question.chapter_id || !filters.chapterIds.includes(question.chapter_id))) {
    return false;
  }
  if (filters.years?.length && (question.year == null || !filters.years.includes(question.year))) return false;
  if (
    filters.sessions?.length &&
    (!question.session_label || !filters.sessions.includes(question.session_label))
  ) {
    return false;
  }
  if (filters.examDates?.length && (!question.exam_date || !filters.examDates.includes(question.exam_date))) {
    return false;
  }
  if (filters.shifts?.length && (question.shift == null || !filters.shifts.includes(question.shift))) {
    return false;
  }
  if (filters.types?.length && !filters.types.includes(question.type)) return false;
  const search = filters.search?.trim().toLowerCase();
  if (search) {
    const haystack = [
      question.id,
      question.stem_latex,
      question.chapter_name,
      question.subject_id,
      question.year != null ? String(question.year) : "",
      question.paper_id,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(search)) return false;
  }
  return true;
}

function sortCatalogQuestions(questions: QuestionDetail[], order: CatalogQuestionFilters["order"]) {
  const rows = [...questions];
  if (order === "random") {
    for (let i = rows.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [rows[i], rows[j]] = [rows[j], rows[i]];
    }
    return rows;
  }
  rows.sort((a, b) => {
    if (order === "q_no") {
      const rank = (subject: string) =>
        subject === "physics" ? 1 : subject === "chemistry" ? 2 : subject === "mathematics" ? 3 : 4;
      return rank(a.subject_id) - rank(b.subject_id) || (a.q_no ?? 0) - (b.q_no ?? 0) || a.id.localeCompare(b.id);
    }
    return (
      (a.year ?? 0) - (b.year ?? 0) ||
      String(a.paper_id || "").localeCompare(String(b.paper_id || "")) ||
      (a.q_no ?? 0) - (b.q_no ?? 0) ||
      a.id.localeCompare(b.id)
    );
  });
  return rows;
}

async function loadCatalogQuestionPool(filters: CatalogQuestionFilters): Promise<QuestionDetail[]> {
  if (filters.paperId) {
    return catalogPaperQuestions(filters.paperId);
  }
  if (filters.chapterIds?.length) {
    const out: QuestionDetail[] = [];
    const seen = new Set<string>();
    for (const chapterId of filters.chapterIds) {
      for (const question of await catalogChapterQuestions(chapterId)) {
        if (seen.has(question.id)) continue;
        seen.add(question.id);
        out.push(question);
      }
    }
    return out;
  }
  try {
    return await loadLiteQuestions();
  } catch {
    const out: QuestionDetail[] = [];
    const seen = new Set<string>();
    for (const paper of index.papers) {
      if (filters.years?.length && !filters.years.includes(paper.year)) continue;
      if (filters.sessions?.length && (!paper.session_label || !filters.sessions.includes(paper.session_label))) {
        continue;
      }
      if (filters.examDates?.length && (!paper.exam_date || !filters.examDates.includes(paper.exam_date))) {
        continue;
      }
      if (filters.shifts?.length && (paper.shift == null || !filters.shifts.includes(paper.shift))) {
        continue;
      }
      for (const question of await catalogPaperQuestions(paper.id)) {
        if (seen.has(question.id)) continue;
        seen.add(question.id);
        out.push(question);
      }
    }
    return out;
  }
}

export async function catalogFilterQuestions(filters: CatalogQuestionFilters = {}) {
  const matched = sortCatalogQuestions(
    (await loadCatalogQuestionPool(filters)).filter((question) => matchesCatalogFilters(question, filters)),
    filters.order ?? "original",
  );
  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 500);
  const offset = Math.max(filters.offset ?? 0, 0);
  return {
    total: matched.length,
    questions: matched.slice(offset, offset + limit),
  };
}

function catalogOwnerId(id: string) {
  const match = id.match(/^(.*):q\d+$/i);
  return match?.[1] || null;
}

export async function catalogQuestionById(id: string): Promise<QuestionDetail | null> {
  const owner = catalogOwnerId(id);
  if (owner && catalogPaper(owner)) {
    const found = (await catalogPaperQuestions(owner)).find((question) => question.id === id);
    if (found) return found;
  }
  if (owner && catalogChapter(owner)) {
    const found = (await catalogChapterQuestions(owner)).find((question) => question.id === id);
    if (found) return found;
  }
  return null;
}

export async function catalogQuestionsByIds(ids: string[]): Promise<QuestionDetail[]> {
  const wanted = new Set(ids);
  const found = new Map<string, QuestionDetail>();
  const papers = new Set<string>();
  const chapters = new Set<string>();
  for (const id of ids) {
    const owner = catalogOwnerId(id);
    if (owner && catalogPaper(owner)) papers.add(owner);
    else if (owner && catalogChapter(owner)) chapters.add(owner);
  }
  for (const paperId of papers) {
    for (const question of await catalogPaperQuestions(paperId)) {
      if (wanted.has(question.id)) found.set(question.id, question);
    }
  }
  for (const chapterId of chapters) {
    for (const question of await catalogChapterQuestions(chapterId)) {
      if (wanted.has(question.id)) found.set(question.id, question);
    }
  }
  return ids.map((id) => found.get(id)).filter((question): question is QuestionDetail => Boolean(question));
}

export function catalogQuestionListItem(question: QuestionDetail) {
  return {
    id: question.id,
    subject_id: question.subject_id,
    chapter_id: question.chapter_id,
    chapter_name: question.chapter_name ?? null,
    year: question.year,
    type: question.type,
    q_no: question.q_no,
  };
}
