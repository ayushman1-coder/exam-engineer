import { gunzipSync } from "node:zlib";
import { z } from "zod";
import { advancedPack, advancedPaperInfo } from "./advanced";
import { cleanAdvancedResponse, gradeAdvanced } from "./advanced-marking";
import type {
  AdvancedPassage,
  AdvancedPublicQuestion,
  AdvancedQuestion,
  AdvancedResult,
  AdvancedSubjectScore,
  AdvancedSubmitResult,
} from "./advanced-types";
import { bitsatPack, bitsatPaperInfo } from "./bitsat";
import { catalogPaper, catalogQuestionsByIds, readAssetFile, readLocalFile } from "./catalog";
import { CUSTOM_SUBJECTS, CUSTOM_TYPES, EXAMS, MAX_CUSTOM, perExam, type CustomFilters, type ExamCounts, type ExamKey } from "./custom-types";
import { dateLabel, sittingLabel } from "./labels";
import { ndaPack, ndaPaperInfo } from "./nda";
import { neetPack, neetPaperInfo, neetSubjectOf } from "./neet";
import { sscPack, sscPaperInfo } from "./ssc";
import { hasUsableLatex } from "./option-text";
import type { QuestionDetail } from "./types";

/** Questions that share everything but their number. Made by scripts/copy-catalog-assets.mjs. */
type Group = { exam: ExamKey; pack: string; subject: string; chapter: string | null; year: number; type: string; ids: string[] };
type StoredGroup = [exam: ExamKey, pack: string, subject: string, chapter: string | null, year: number, type: string, start: string, rest: string];
type Row = { id: string; exam: ExamKey; pack: string; subject: string };

/** A test opens at most this many papers of one exam, unless it needs more to fill up. */
const PACKS_PER_EXAM = 10;

let groupsCache: Promise<Group[]> | undefined;
async function indexGroups(): Promise<Group[]> {
  groupsCache ??= (async () => {
    const bytes = (await readLocalFile("custom-index.json.gz")) ?? (await readAssetFile("custom-index.json.gz"));
    if (!bytes) throw new Error("Custom test index not found");
    return (JSON.parse(gunzipSync(bytes).toString("utf8")) as StoredGroup[]).map(
      ([exam, pack, subject, chapter, year, type, start, rest]) => ({
        exam,
        pack,
        subject,
        chapter,
        year,
        type,
        ids: rest.split(" ").map((end) => start + end),
      }),
    );
  })();
  try {
    return await groupsCache;
  } catch (err) {
    groupsCache = undefined;
    throw err;
  }
}

export const customFilterSchema = z.object({
  subjects: z.array(z.enum(CUSTOM_SUBJECTS)).max(CUSTOM_SUBJECTS.length).default([]),
  chapters: z.array(z.string().max(100)).max(300).default([]),
  years: z.array(z.number().int()).max(60).default([]),
  types: z.array(z.enum(CUSTOM_TYPES)).max(4).default([]),
  papers: z.array(z.string().max(60)).max(100).optional(),
});
const size = z.number().int().min(0).max(MAX_CUSTOM).default(0);
export const customCountsSchema = z
  .object(perExam(() => size))
  .refine((c) => {
    const total = EXAMS.reduce((n, e) => n + c[e], 0);
    return total >= 1 && total <= MAX_CUSTOM;
  });
export const customIdsSchema = z.array(z.string().min(3).max(120)).min(1).max(MAX_CUSTOM);

/** Subjects of a few SSC Tier 2 papers. A test has them only when they are asked for. */
const TIER_2_ONLY = new Set(["computer", "finance"]);

function matcher(f: CustomFilters) {
  return ({ exam, pack, subject, chapter, year, type }: Group) => {
    // JEE Main keeps its papers and its chapters apart: never count a question twice.
    if (exam === "main" && (chapter != null) !== f.chapters.length > 0) return false;
    if (f.chapters.length && (!chapter || !f.chapters.includes(chapter))) return false;
    if (f.subjects.length ? !f.subjects.includes(subject) : TIER_2_ONLY.has(subject)) return false;
    if (f.years.length && !f.years.includes(year)) return false;
    if (f.papers?.length && !f.papers.includes(pack)) return false;
    return !f.types.length || (f.types as string[]).includes(type);
  };
}

export async function countCustom(filters: CustomFilters): Promise<ExamCounts> {
  const out: ExamCounts = perExam(() => 0);
  const matches = matcher(filters);
  for (const group of await indexGroups()) if (matches(group)) out[group.exam] += group.ids.length;
  return out;
}

/** How many questions of one chapter each paper of an exam has, without the ones that cannot be marked. */
export async function chapterPaperCounts(exam: ExamKey, chapter: string): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (const g of await indexGroups()) {
    if (g.exam === exam && g.chapter === chapter) out.set(g.pack, (out.get(g.pack) || 0) + g.ids.length);
  }
  return out;
}

function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Random questions of one exam, shared evenly between its subjects. */
function pick(pool: Row[], need: number): Row[] {
  const subjects = [...new Set(pool.map((r) => r.subject))];
  const share = Math.ceil(need / subjects.length);
  const byPack = new Map<string, Row[]>();
  for (const r of pool) {
    const same = byPack.get(r.pack);
    if (same) same.push(r);
    else byPack.set(r.pack, [r]);
  }

  // Few papers, so that opening the test stays fast. More are added while a subject is short.
  const chosen = new Map<string, Row[]>(subjects.map((s) => [s, []]));
  let used = 0;
  let found = 0;
  for (const rows of shuffled([...byPack.values()])) {
    const short = subjects.some((s) => chosen.get(s)!.length < share);
    if (used >= PACKS_PER_EXAM && found >= need && !short) break;
    for (const r of rows) chosen.get(r.subject)!.push(r);
    used += 1;
    found += rows.length;
  }
  const queues = [...chosen.values()].map(shuffled);
  const out: Row[] = [];
  while (out.length < need && queues.some((q) => q.length)) {
    for (const q of queues) if (q.length && out.length < need) out.push(q.pop()!);
  }
  return out;
}

/** Ids of the questions of a new test, by subject and then by exam. Null when an exam has too few. */
export async function pickCustom(filters: CustomFilters, counts: ExamCounts): Promise<string[] | null> {
  const groups = (await indexGroups()).filter(matcher(filters));
  const picked: Row[] = [];
  for (const exam of EXAMS) {
    if (!counts[exam]) continue;
    const pool = groups.flatMap(({ exam: e, pack, subject, ids }) => (e === exam ? ids.map((id) => ({ id, exam: e, pack, subject })) : []));
    if (pool.length < counts[exam]) return null;
    picked.push(...pick(pool, counts[exam]));
  }
  const rank = (r: Row) => CUSTOM_SUBJECTS.indexOf(r.subject as (typeof CUSTOM_SUBJECTS)[number]) * 10 + EXAMS.indexOf(r.exam);
  return picked.sort((a, b) => rank(a) - rank(b)).map((r) => r.id);
}

function mainSource(paperId: string | null, year: number | null) {
  const paper = paperId ? catalogPaper(paperId) : null;
  if (!paper) return `${year && year < 2013 ? "AIEEE" : "JEE Main"} ${year || ""}`.trim();
  return `JEE Main, ${dateLabel(paper.exam_date) || paper.year}, ${sittingLabel(paper).toLowerCase()}`;
}

/** A JEE Main question in the form that the shared player and marking use. */
function fromMain(q: QuestionDetail): AdvancedQuestion {
  const isNumber = q.type === "numerical";
  const image = (url: string, alt: string) => ({ url, alt, w: 0, h: 0 });
  const tolerance = Number(q.value_tolerance ?? 0);
  const keys = (q.correct_option || "").split(",").map((k) => k.trim().toUpperCase()).filter(Boolean);
  const value = q.correct_value == null ? null : Number(q.correct_value);
  return {
    id: q.id,
    position: 0,
    number: q.q_no ?? 0,
    subject: q.subject_id,
    section: null,
    type: isNumber ? "numerical" : q.type === "mcq_multi" ? "multiple_correct" : "single_correct",
    passageId: null,
    stem: q.stem_latex,
    images: q.assets
      .filter((a) => a.role === "stem_figure" || a.role === "figure" || a.role === "stem")
      .map((a) => image(a.url, "Figure")),
    options: isNumber
      ? []
      : q.options.map((o) => {
          const text = hasUsableLatex(o.latex, Boolean(o.image_url)) ? o.latex : null;
          return { key: o.label, text, image: !text && o.image_url ? image(o.image_url, `Option ${o.label}`) : null };
        }),
    match: null,
    marking: { full: q.marks ?? 4, negative: isNumber ? -(q.negative_marks ?? 0) : -1, partial: [], perRow: null, note: null },
    source: mainSource(q.paper_id, q.year),
    format: "main",
    answer: {
      // For one correct option, "A,B" means that either is accepted. For several, it is the whole set.
      options: isNumber ? null : q.type === "mcq_multi" ? [keys] : keys.map((k) => [k]),
      values: null,
      ranges: value == null ? null : [[value - tolerance, value + tolerance]],
      value,
      matches: null,
    },
    // No key: the exam authority dropped the question and gave everyone full marks.
    cancelled: q.correct_option || value !== null ? null : "bonus",
    note: null,
    solution: q.solution_latex || "A worked solution is not available for this question yet.",
  };
}

type PackExam = "advanced" | "neet" | "bitsat" | "nda" | "ssc";

/** "2026_P2_PHY_Q14" → "2026-paper-2", "neet-2025_BOT_Q101" → "neet-2025" */
function packOf(id: string): { exam: PackExam; pack: string } | null {
  const advanced = /^(\d{4})_P(\d)_/.exec(id);
  if (advanced) {
    const pack = `${advanced[1]}-paper-${advanced[2]}`;
    return advancedPaperInfo(pack) ? { exam: "advanced", pack } : null;
  }
  const pack = id.split("_")[0]!;
  if (!id.includes("_")) return null;
  if (bitsatPaperInfo(pack)) return { exam: "bitsat", pack };
  if (ndaPaperInfo(pack)) return { exam: "nda", pack };
  if (sscPaperInfo(pack)) return { exam: "ssc", pack };
  return neetPaperInfo(pack) ? { exam: "neet", pack } : null;
}

/** Where a question comes from, in words: "NEET 2025, question 12". */
export function questionSource(id: string, year: number, number: number): string {
  if (id.includes(":")) {
    const paper = id.replace(/:q\d+$/i, "");
    return mainSource(paper, year) + (catalogPaper(paper) ? `, question ${number}` : "");
  }
  const at = packOf(id);
  if (!at) return "";
  const paper = at.exam === "advanced" ? advancedPaperInfo(at.pack) : null;
  const title = paper
    ? `JEE Advanced ${paper.year} Paper ${paper.paper}`
    : (neetPaperInfo(at.pack) ?? bitsatPaperInfo(at.pack) ?? ndaPaperInfo(at.pack) ?? sscPaperInfo(at.pack))?.title;
  return `${title}, question ${number}`;
}

/** The questions with their answers, in the order asked for. Unknown ids are left out. Server only. */
export async function customQuestions(ids: string[]) {
  const found = new Map<string, AdvancedQuestion>();
  const passages: Record<string, AdvancedPassage> = {};
  for (const q of await catalogQuestionsByIds(ids.filter((id) => id.includes(":")))) found.set(q.id, fromMain(q));

  const wanted = new Set(ids);
  const packs = new Map<string, PackExam>();
  for (const id of ids) {
    const at = id.includes(":") ? null : packOf(id);
    if (at) packs.set(at.pack, at.exam);
  }
  for (const [id, exam] of packs) {
    const pack = await { advanced: advancedPack, neet: neetPack, bitsat: bitsatPack, nda: ndaPack, ssc: sscPack }[exam](id);
    if (!pack) continue;
    const info = neetPaperInfo(id) ?? bitsatPaperInfo(id) ?? ndaPaperInfo(id) ?? sscPaperInfo(id);
    for (const q of pack.questions) {
      if (!wanted.has(q.id)) continue;
      if (q.passageId && pack.passages[q.passageId]) passages[q.passageId] = pack.passages[q.passageId]!;
      found.set(q.id, {
        ...q,
        // The rules of a paper's sections do not apply outside that paper.
        section: null,
        subject: exam === "neet" ? neetSubjectOf(q.id, q.subject) : q.subject,
        source: info ? `${info.title}, question ${q.number}` : `JEE Advanced ${pack.year} Paper ${pack.paper}, question ${q.number}`,
      });
    }
  }
  return { passages, questions: ids.flatMap((id) => found.get(id) || []) };
}

export function publicQuestion(q: AdvancedQuestion): AdvancedPublicQuestion {
  const { answer: _answer, solution: _solution, note: _note, cancelled: _cancelled, ...rest } = q;
  return rest;
}

/** Sums such as 100 × −0.83 pick up rounding errors: keep two decimals. */
const tidy = (n: number) => Math.round(n * 100) / 100;

/** Marks a whole custom test. Each question keeps the marking of its own exam. */
export function markCustom(questions: AdvancedQuestion[], responses: Record<string, unknown> | undefined): AdvancedSubmitResult {
  const results: Record<string, AdvancedResult> = {};
  const subjects = new Map<string, AdvancedSubjectScore>();
  for (const q of questions) {
    const result = gradeAdvanced(q, cleanAdvancedResponse(responses?.[q.id]));
    results[q.id] = result;
    const row = subjects.get(q.subject) || {
      subject: q.subject,
      marks: 0,
      total: 0,
      correct: 0,
      partial: 0,
      incorrect: 0,
      unattempted: 0,
    };
    row.marks += result.marks;
    if (q.cancelled !== "zero") row.total += q.marking.full;
    if (result.outcome !== "cancelled") row[result.outcome] += 1;
    subjects.set(q.subject, row);
  }
  const list = [...subjects.values()].map((s) => ({ ...s, marks: tidy(s.marks), total: tidy(s.total) }));
  return {
    marks: tidy(list.reduce((sum, s) => sum + s.marks, 0)),
    total: tidy(list.reduce((sum, s) => sum + s.total, 0)),
    subjects: list,
    results,
  };
}
