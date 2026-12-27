import { readFile } from "node:fs/promises";
import path from "node:path";
import { gunzipSync } from "node:zlib";
import indexJson from "./bitsat-index.json";
import chaptersJson from "./bitsat-chapters.json";
import { publicAdvancedPaper } from "./advanced";
import type { AdvancedChapterInfo, AdvancedPublicPaper } from "./advanced-types";
import type { NeetPack } from "./neet";

/** An original paper on the BITSAT pattern. These are not previous-year papers. */
export type BitsatPaperInfo = {
  id: string;
  title: string;
  session: string;
  questions: number;
  marks: number;
  durationSeconds: number;
  subjects: Record<string, { questions: number; marks: number }>;
};

/** The year in a pack is 0: the questions did not come in any year's exam. */
export type BitsatPack = NeetPack;

const papers: BitsatPaperInfo[] = indexJson.papers;
const cache = new Map<string, Promise<BitsatPack>>();

export const bitsatPapers = () => papers;
export const bitsatPaperInfo = (id: string) => papers.find((p) => p.id === id) || null;

const chapters: AdvancedChapterInfo[] = chaptersJson.chapters.map(({ questions, ...chapter }) => ({
  ...chapter,
  questions: questions.length,
}));

/** Used by custom tests. The ids are those of JEE Main and JEE Advanced where the chapter is the same. */
export const bitsatChapters = () => chapters;

const YEAR_WISE = "https://www.selfstudys.com/books/bitsat-previous-year-paper/english/year-wise";

/** Previous-year papers on SelfStudys. They are linked, not copied: that site holds the rights to its papers and solutions. */
export const BITSAT_YEAR_LINKS = [
  [2026, 58978],
  [2025, 57529],
  [2024, 53876],
  [2023, 47699],
  [2022, 47698],
  [2021, 47671],
  [2020, 47224],
  [2019, 47223],
  [2018, 47222],
  [2017, 47221],
  [2016, 47220],
  [2015, 47219],
  [2014, 47218],
  [2013, 47217],
  [2012, 47216],
  [2011, 47215],
  [2010, 47214],
  [2009, 47213],
].map(([year, page]) => ({ year: year!, href: `${YEAR_WISE}/${year}/${page}` }));

async function readBytes(name: string): Promise<Buffer> {
  for (const file of [
    path.join(process.cwd(), "seed", "bitsat", "papers", name),
    path.join(process.cwd(), "public", "__catalog", "bitsat", name),
  ]) {
    try {
      return await readFile(/* turbopackIgnore: true */ file);
    } catch {
      /* try the next place */
    }
  }
  const { getCloudflareContext } = await import("@opennextjs/cloudflare");
  const response = await getCloudflareContext().env.ASSETS!.fetch(`https://assets.local/__catalog/bitsat/${name}`, {
    redirect: "manual",
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`BITSAT file not found: ${name}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

/** Full paper with answers. Server only. */
export async function bitsatPack(id: string): Promise<BitsatPack | null> {
  if (!bitsatPaperInfo(id)) return null;
  let pending = cache.get(id);
  if (!pending) {
    pending = readBytes(`${id}.json.gz`).then((buf) => JSON.parse(gunzipSync(buf).toString("utf8")) as BitsatPack);
    cache.set(id, pending);
  }
  try {
    return await pending;
  } catch (err) {
    cache.delete(id);
    throw err;
  }
}

export function publicBitsatPaper(pack: BitsatPack): AdvancedPublicPaper & { title: string } {
  return { ...publicAdvancedPaper(pack), title: pack.title };
}
