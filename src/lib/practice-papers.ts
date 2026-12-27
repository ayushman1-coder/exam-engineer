import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import { publicAdvancedPaper } from "./advanced";
import type { AdvancedChapterInfo, AdvancedPublicPaper } from "./advanced-types";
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

/** The practice papers of one exam. `exam` is the folder name under seed/. */
export function practiceExam(exam: string, papers: PracticePaperInfo[], chapterRows: ChapterRow[]) {
  const cache = new Map<string, Promise<PracticePack>>();
  const chapters: AdvancedChapterInfo[] = chapterRows.map(({ questions, ...chapter }) => ({
    ...chapter,
    questions: questions.length,
  }));
  const info = (id: string) => papers.find((p) => p.id === id) || null;

  return {
    papers: () => papers,
    info,
    /** Used by custom tests. The ids are those of JEE Main and JEE Advanced where the chapter is the same. */
    chapters: () => chapters,
    /** Full paper with answers. Server only. */
    async pack(id: string): Promise<PracticePack | null> {
      if (!info(id)) return null;
      let pending = cache.get(id);
      if (!pending) {
        pending = readBytes(exam, `${id}.json.gz`).then((buf) => JSON.parse(gunzipSync(buf).toString("utf8")) as PracticePack);
        cache.set(id, pending);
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
