import { gunzipSync } from "node:zlib";
import { readAssetFile, readLocalFile } from "./catalog";
import { questionSource } from "./custom";
import type { SearchExam, SearchHit, SearchResult } from "./search-types";
import { DOCS_PER_FILE, MIN_BEGINNING, SEARCH_EXAMS, searchWords, wordFile } from "./search-words.mjs";

/** The index is made by scripts/build-search-index.mjs, which says what is in each file. */
type Doc = [id: string, chapter: string | null, year: number, number: number, stem: string];
type Meta = { count: number; subjects: string[]; bytes: Buffer };

async function open(name: string): Promise<Buffer> {
  const data = (await readLocalFile(`search/${name}`)) ?? (await readAssetFile(`search/${name}`));
  if (!data) throw new Error(`Search file not found: ${name}`);
  return gunzipSync(data);
}

/** Keeps the last few files that were read. */
function keep<T>(limit: number, load: (n: number) => Promise<T>) {
  const cache = new Map<number, Promise<T>>();
  return (n: number) => {
    let pending = cache.get(n);
    if (pending) cache.delete(n);
    else {
      pending = load(n);
      pending.catch(() => cache.delete(n));
    }
    cache.set(n, pending);
    if (cache.size > limit) cache.delete(cache.keys().next().value!);
    return pending;
  };
}

const metaFile = keep(1, async (): Promise<Meta> => {
  const data = await open("meta.bin.gz");
  const end = data.indexOf(10);
  return { ...(JSON.parse(data.subarray(0, end).toString("utf8")) as Omit<Meta, "bytes">), bytes: data.subarray(end + 1) };
});
const wordsOf = keep(24, async (n) => (await open(`words/${n}.txt.gz`)).toString("utf8"));
const docsOf = keep(12, async (n) => JSON.parse((await open(`docs/${n}.json.gz`)).toString("utf8")) as Doc[]);

/** Marks in `found` every question that has the word, or a word that begins with it. */
async function look(word: string, found: Uint8Array) {
  const text = await wordsOf(wordFile(word));
  const whole = word.length < MIN_BEGINNING;
  const start = `\n${word}${whole ? "\t" : ""}`;
  for (let at = text.indexOf(start); at !== -1; at = text.indexOf(start, at + 1)) {
    const tab = text.indexOf("\t", at);
    const end = text.indexOf("\n", tab);
    let n = -1;
    for (const gap of text.slice(tab + 1, end).split(" ")) {
      n += parseInt(gap, 36);
      found[n] = 1;
    }
  }
}

export async function searchQuestions(
  query: string,
  { exam, subject, offset = 0, limit = 30 }: { exam?: SearchExam; subject?: string; offset?: number; limit?: number } = {},
): Promise<SearchResult> {
  const words = searchWords(query).slice(0, 12);
  const none: SearchResult = { q: query, total: 0, offset, exams: {}, subjects: {}, questions: [] };
  if (!words.length) return none;

  const meta = await metaFile(0);
  let all: Uint8Array | null = null;
  for (const word of words) {
    const found = new Uint8Array(meta.count);
    await look(word, found);
    if (!all) all = found;
    else for (let i = 0; i < found.length; i++) all[i]! &= found[i]!;
  }

  const exams: SearchResult["exams"] = {};
  const subjects: SearchResult["subjects"] = {};
  const picked: number[] = [];
  let total = 0;
  for (let i = 0; i < meta.count; i++) {
    if (!all![i]) continue;
    const e = SEARCH_EXAMS[meta.bytes[i * 2]!] as SearchExam;
    exams[e] = (exams[e] || 0) + 1;
    if (exam && e !== exam) continue;
    const s = meta.subjects[meta.bytes[i * 2 + 1]!]!;
    subjects[s] = (subjects[s] || 0) + 1;
    if (subject && s !== subject) continue;
    if (total >= offset && picked.length < limit) picked.push(i);
    total += 1;
  }

  const questions: SearchHit[] = [];
  for (const n of picked) {
    const [id, chapter, year, number, stem] = (await docsOf(Math.floor(n / DOCS_PER_FILE)))[n % DOCS_PER_FILE]!;
    questions.push({
      id,
      exam: SEARCH_EXAMS[meta.bytes[n * 2]!] as SearchExam,
      subject: meta.subjects[meta.bytes[n * 2 + 1]!]!,
      chapter,
      source: questionSource(id, year, number),
      stem,
    });
  }
  return { q: query, total, offset, exams, subjects, questions };
}
