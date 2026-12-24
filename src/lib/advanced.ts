import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import indexJson from "./advanced-index.json";
import chaptersJson from "./advanced-chapters.json";
import type {
  AdvancedChapterInfo,
  AdvancedPack,
  AdvancedPaperInfo,
  AdvancedPublicChapter,
  AdvancedPublicPaper,
} from "./advanced-types";

const papers = (indexJson as { papers: AdvancedPaperInfo[] }).papers;
const cache = new Map<string, Promise<AdvancedPack>>();
const CACHE_LIMIT = 6;

export function advancedPapers(): AdvancedPaperInfo[] {
  return papers;
}

export function advancedPaperInfo(id: string): AdvancedPaperInfo | null {
  return papers.find((p) => p.id === id) || null;
}

const chapters: AdvancedChapterInfo[] = chaptersJson.chapters.map(({ questions, ...chapter }) => ({
  ...chapter,
  questions: questions.length,
}));

export function advancedChapters(): AdvancedChapterInfo[] {
  return chapters;
}

export function advancedChapterInfo(id: string): AdvancedChapterInfo | null {
  return chapters.find((c) => c.id === id) || null;
}

/** `name` is a file under seed/advanced/papers, or a chapter pack made by the build. */
async function readBytes(name: string): Promise<Buffer> {
  for (const file of [
    path.join(process.cwd(), "seed", "advanced", "papers", name),
    path.join(process.cwd(), "public", "__catalog", "advanced", name),
  ]) {
    try {
      return await readFile(/* turbopackIgnore: true */ file);
    } catch {
      /* try the next place */
    }
  }
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const response = await getCloudflareContext().env.ASSETS!.fetch(
    `https://assets.local/__catalog/advanced/${name}`,
    { redirect: "manual" },
  );
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`JEE Advanced file not found: ${name}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** Full paper with answers. Server only. */
export async function advancedPack(id: string): Promise<AdvancedPack | null> {
  if (!advancedPaperInfo(id)) return null;
  let pending = cache.get(id);
  if (!pending) {
    pending = readBytes(`${id}.json.gz`).then((buf) => JSON.parse(gunzipSync(buf).toString("utf8")) as AdvancedPack);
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

/** Questions of one chapter, without answers. */
export async function advancedChapter(id: string): Promise<AdvancedPublicChapter | null> {
  if (!advancedChapterInfo(id)) return null;
  const bytes = await readBytes(`chapters/${id}.json.gz`);
  return JSON.parse(gunzipSync(bytes).toString("utf8")) as AdvancedPublicChapter;
}

/** Remove answers, solutions and answer notes before the paper goes to the browser. */
export function publicAdvancedPaper(pack: AdvancedPack): AdvancedPublicPaper {
  return {
    ...pack,
    questions: pack.questions.map(
      ({ answer: _answer, solution: _solution, note: _note, cancelled: _cancelled, ...question }) => question,
    ),
  };
}
