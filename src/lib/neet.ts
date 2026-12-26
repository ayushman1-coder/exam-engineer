import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import indexJson from "./neet-index.json";
import chaptersJson from "./neet-chapters.json";
import { publicAdvancedPaper } from "./advanced";
import { cleanAdvancedResponse, gradeAdvanced } from "./advanced-marking";
import type {
  AdvancedChapterInfo,
  AdvancedPack,
  AdvancedPublicChapter,
  AdvancedPublicPaper,
  AdvancedResult,
  AdvancedSubjectScore,
  AdvancedSubmitResult,
  AdvancedType,
} from "./advanced-types";

export type NeetPaperInfo = {
  id: string;
  exam: "NEET" | "AIPMT";
  year: number;
  title: string;
  /** Date, phase or code of the paper. */
  session: string;
  questions: number;
  /** Marks that can be scored: in Section B only 10 of 15 questions count. */
  marks: number;
  durationSeconds: number;
  /** Each subject has Section A and Section B (2021 to 2024). */
  sectionB: boolean;
  subjects: Record<string, { questions: number; marks: number }>;
  types: Partial<Record<AdvancedType, number>>;
  bonus: number;
  /** Questions left out because the paper copy was incomplete. */
  missing: number;
  /** A written (descriptive) paper: model answers only, no marking and no timed test. */
  written?: boolean;
};

export type NeetPack = AdvancedPack & { exam: string; title: string; session: string; sourceNote: string };

/** Questions in Section B that are marked. The first ones answered count. */
export const SECTION_B_LIMIT = 10;

const papers = (indexJson as unknown as { papers: NeetPaperInfo[] }).papers;
const cache = new Map<string, Promise<NeetPack>>();
const CACHE_LIMIT = 6;

export function neetPapers(): NeetPaperInfo[] {
  return papers;
}

export function neetPaperInfo(id: string): NeetPaperInfo | null {
  return papers.find((p) => p.id === id) || null;
}

const chapters: AdvancedChapterInfo[] = chaptersJson.chapters.map(({ questions, ...chapter }) => ({
  ...chapter,
  questions: questions.length,
}));

/** NEET chapters. Biology is split into Botany and Zoology, as in the papers since 2021. */
export function neetChapters(): AdvancedChapterInfo[] {
  return chapters;
}

let subjectOf: Map<string, string> | undefined;
/** Physics, Chemistry, Botany or Zoology. Older papers call every biology question "biology". */
export function neetSubjectOf(questionId: string, subject: string): string {
  subjectOf ??= new Map(chaptersJson.chapters.flatMap((c) => c.questions.map((q): [string, string] => [q, c.subject])));
  return subjectOf.get(questionId) ?? subject;
}

export function neetChapterInfo(id: string): AdvancedChapterInfo | null {
  return chapters.find((c) => c.id === id) || null;
}

async function readBytes(name: string): Promise<Buffer> {
  for (const file of [
    path.join(process.cwd(), "seed", "neet", "papers", name),
    path.join(process.cwd(), "public", "__catalog", "neet", name),
  ]) {
    try {
      return await readFile(/* turbopackIgnore: true */ file);
    } catch {
      /* try the next place */
    }
  }
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const response = await getCloudflareContext().env.ASSETS!.fetch(`https://assets.local/__catalog/neet/${name}`, {
    redirect: "manual",
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`NEET file not found: ${name}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** Full paper with answers. Server only. */
export async function neetPack(id: string): Promise<NeetPack | null> {
  if (!neetPaperInfo(id)) return null;
  let pending = cache.get(id);
  if (!pending) {
    pending = readBytes(`${id}.json.gz`).then((buf) => JSON.parse(gunzipSync(buf).toString("utf8")) as NeetPack);
    cache.set(id, pending);
    if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  }
  try {
    return await pending;
  } catch (err) {
    cache.delete(id);
    throw err;
  }
}

/** Questions of one chapter from every paper, without answers. */
export async function neetChapter(id: string): Promise<AdvancedPublicChapter | null> {
  if (!neetChapterInfo(id)) return null;
  const bytes = await readBytes(`chapters/${id}.json.gz`);
  return JSON.parse(gunzipSync(bytes).toString("utf8")) as AdvancedPublicChapter;
}

export function publicNeetPaper(pack: NeetPack): AdvancedPublicPaper & { title: string } {
  return { ...publicAdvancedPaper(pack), title: pack.title };
}

/**
 * Marks a whole test. In papers with Section B, only the first 10 questions
 * answered in each subject's Section B are marked, as in the exam.
 */
export function markNeetTest(pack: NeetPack, responses: Record<string, unknown> | undefined): AdvancedSubmitResult {
  const results: Record<string, AdvancedResult> = {};
  const subjects = new Map<string, AdvancedSubjectScore>();
  // Section B questions seen and answered so far, per subject.
  const inB = new Map<string, number>();
  const answeredB = new Map<string, number>();
  for (const q of [...pack.questions].sort((a, b) => a.position - b.position)) {
    const row = subjects.get(q.subject) || {
      subject: q.subject,
      marks: 0,
      total: 0,
      correct: 0,
      partial: 0,
      incorrect: 0,
      unattempted: 0,
    };
    subjects.set(q.subject, row);
    const response = cleanAdvancedResponse(responses?.[q.id]);
    let result = gradeAdvanced(q, response);
    if (q.section === "B") {
      const seen = (inB.get(q.subject) || 0) + 1;
      inB.set(q.subject, seen);
      if (response.options?.length) {
        const answered = (answeredB.get(q.subject) || 0) + 1;
        answeredB.set(q.subject, answered);
        if (answered > SECTION_B_LIMIT) {
          const extra = `Not marked: only the first ${SECTION_B_LIMIT} questions you answered in Section B count.`;
          result = { ...result, outcome: "unattempted", marks: 0, note: result.note ? `${extra} ${result.note}` : extra };
        }
      }
      if (seen <= SECTION_B_LIMIT) row.total += q.marking.full;
    } else {
      row.total += q.marking.full;
    }
    results[q.id] = result;
    row.marks += result.marks;
    if (result.outcome !== "cancelled") row[result.outcome] += 1;
  }
  const list = [...subjects.values()];
  return {
    marks: list.reduce((sum, s) => sum + s.marks, 0),
    total: list.reduce((sum, s) => sum + s.total, 0),
    subjects: list,
    results,
  };
}
