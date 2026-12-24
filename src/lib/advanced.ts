import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import indexJson from "./advanced-index.json";
import type { AdvancedPack, AdvancedPaperInfo, AdvancedPublicPaper } from "./advanced-types";

const papers = (indexJson as { papers: AdvancedPaperInfo[] }).papers;
const cache = new Map<string, Promise<AdvancedPack>>();
const CACHE_LIMIT = 6;

export function advancedPapers(): AdvancedPaperInfo[] {
  return papers;
}

export function advancedPaperInfo(id: string): AdvancedPaperInfo | null {
  return papers.find((p) => p.id === id) || null;
}

async function readBytes(id: string): Promise<Buffer> {
  const name = `${id}.json.gz`;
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
    throw new Error(`JEE Advanced paper not found: ${id}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** Full paper with answers. Server only. */
export async function advancedPack(id: string): Promise<AdvancedPack | null> {
  if (!advancedPaperInfo(id)) return null;
  let pending = cache.get(id);
  if (!pending) {
    pending = readBytes(id).then((buf) => JSON.parse(gunzipSync(buf).toString("utf8")) as AdvancedPack);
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

/** Remove answers, solutions and answer notes before the paper goes to the browser. */
export function publicAdvancedPaper(pack: AdvancedPack): AdvancedPublicPaper {
  return {
    ...pack,
    questions: pack.questions.map(
      ({ answer: _answer, solution: _solution, note: _note, cancelled: _cancelled, ...question }) => question,
    ),
  };
}
