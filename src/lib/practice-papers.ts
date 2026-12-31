import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { publicAdvancedPaper } from "./advanced";
import type { AdvancedChapterInfo, AdvancedPublicChapter, AdvancedPublicPaper } from "./advanced-types";
import type { NeetPack } from "./neet";

/** An original paper on the pattern of a real exam, or, when it has a `year`, the paper set that year. */
export type PracticePaperInfo = {
  id: string;
  title: string;
  session: string;
  /** The year the paper was set. Original practice papers have none. */
  year?: number;
  /** The year whose pattern the paper follows, if it follows one. */
  patternYear?: number | null;
  /** Papers sat together, such as Mathematics and General Ability, share a number. */
  set?: number;
  questions: number;
  marks: number;
  durationSeconds: number;
  /** Marks for one question, when they differ between the papers of an exam. */
  marking?: { full: number; negative: number };
  subjects: Record<string, { questions: number; marks: number }>;
};

/** The year in a practice pack is 0: its questions did not come in any year's exam. */
export type PracticePack = NeetPack;

type ChapterRow = { id: string; subject: string; name: string; questions: string[] };

async function readBytes(exam: string, name: string): Promise<Buffer> {
  for (const file of [
    path.join(process.cwd(), "seed", exam, "papers", name),
    path.join(process.cwd(), "public", "__catalog", exam, name),
  ]) {
    try {
      return await readFile(/* turbopackIgnore: true */ file);
    } catch {
      /* try the next place */
    }
  }
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const response = await getCloudflareContext().env.ASSETS!.fetch(`https://assets.local/__catalog/${exam}/${name}`, {
    redirect: "manual",
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`${exam} file not found: ${name}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** Papers kept open in memory. A custom test can open many, and the server has little room. */
const CACHE_LIMIT = 16;

/** The order of the subjects on the chapter pages. */
const SUBJECT_ORDER = [
  "physics",
  "chemistry",
  "mathematics",
  "english",
  "logical_reasoning",
  "general_science",
  "history_and_polity",
  "geography",
  "current_affairs",
];
const place = (subject: string) => (SUBJECT_ORDER.indexOf(subject) + 1 || SUBJECT_ORDER.length + 1);

/** The practice papers of one exam. `exam` is the folder name under seed/. */
export function practiceExam(exam: string, papers: PracticePaperInfo[], chapterRows: ChapterRow[]) {
  const cache = new Map<string, Promise<PracticePack>>();
  const chapters: AdvancedChapterInfo[] = chapterRows.map(({ questions, ...chapter }) => ({
    ...chapter,
    questions: questions.length,
  }));
  const info = (id: string) => papers.find((p) => p.id === id) || null;
  // The chapter pages put the exam before the id, so that progress is not mixed with JEE Advanced's.
  const pages: AdvancedChapterInfo[] = chapters
    .map((c) => ({ ...c, id: `${exam}-${c.id}` }))
    .sort((a, b) => place(a.subject) - place(b.subject) || a.name.localeCompare(b.name));
  const page = (id: string) => pages.find((c) => c.id === id) || null;

  return {
    papers: () => papers,
    info,
    /** Used by custom tests. The ids are those of JEE Main and JEE Advanced where the chapter is the same. */
    chapters: () => chapters,
    /** Chapters as they are listed on the site, with ids such as "nda-physics-ray-optics". */
    chapterPages: () => pages,
    chapterPage: page,
    /** How many questions of a chapter page each paper has. A question id starts with its paper: "nda-2026-1-mathematics_MAT_Q9". */
    chapterPapers(id: string): Map<string, number> {
      const found = new Map<string, number>();
      for (const q of chapterRows.find((c) => `${exam}-${c.id}` === id)?.questions || []) {
        const paper = q.slice(0, q.indexOf("_"));
        found.set(paper, (found.get(paper) || 0) + 1);
      }
      return found;
    },
    /** Questions of one chapter from every paper, without answers. */
    async chapter(id: string): Promise<AdvancedPublicChapter | null> {
      if (!page(id)) return null;
      const bytes = await readBytes(exam, `chapters/${id}.json.gz`);
      return JSON.parse(gunzipSync(bytes).toString("utf8")) as AdvancedPublicChapter;
    },
    /** Full paper with answers. Server only. */
    async pack(id: string): Promise<PracticePack | null> {
      if (!info(id)) return null;
      let pending = cache.get(id);
      if (!pending) {
        pending = readBytes(exam, `${id}.json.gz`).then((buf) => JSON.parse(gunzipSync(buf).toString("utf8")) as PracticePack);
        cache.set(id, pending);
        if (cache.size > CACHE_LIMIT) cache.delete(cache.keys().next().value!);
      }
      try {
        return await pending;
      } catch (err) {
        cache.delete(id);
        throw err;
      }
    },
  };
}

export function publicPracticePaper(pack: PracticePack): AdvancedPublicPaper & { title: string } {
  return { ...publicAdvancedPaper(pack), title: pack.title };
}
