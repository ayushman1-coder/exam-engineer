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

async function readPack(kind: "papers" | "chapters", id: string): Promise<QuestionDetail[]> {
  const key = `${kind}:${id}`;
  const cached = packCache.get(key);
  if (cached) return cached;
  const pending = (async () => {
    const file = path.join(
      process.cwd(),
      "seed",
      "catalog",
      kind,
      `${encodeURIComponent(id)}.json.gz`,
    );
    const buf = await readFile(file);
    const parsed = JSON.parse(gunzipSync(buf).toString("utf8")) as {
      questions: QuestionDetail[];
    };
    return parsed.questions || [];
  })();
  packCache.set(key, pending);
  try {
    return await pending;
  } catch (err) {
    packCache.delete(key);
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
