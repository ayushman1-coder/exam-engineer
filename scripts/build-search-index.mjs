/**
 * The search index: every question of every exam, without answers.
 *
 *   search/meta.bin.gz    first line: { count, subjects }. Then two bytes a question: exam and subject.
 *   search/docs/N.json.gz 200 questions each: [id, chapter, year, number, beginning of the text]
 *   search/words/N.txt.gz one line a word: the word, a tab, and its questions as gaps in base 36
 *   search/suggest.json.gz words and short phrases to offer while a visitor types, the best first
 *
 * Questions are numbered from the newest year to the oldest, so a list of numbers is already in the
 * order of the results. A search opens only the files of its words and of the questions it shows.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { DOCS_PER_FILE, SEARCH_EXAMS, searchWords, WORD_FILES, wordFile } from "../src/lib/search-words.mjs";

const PREVIEW = 700;

/** The beginning of a question. It never ends inside a formula. */
function preview(text) {
  if (text.length <= PREVIEW) return text;
  let cut = text.slice(0, PREVIEW);
  if ((cut.match(/(?<!\\)\$/g) || []).length % 2) cut = cut.slice(0, cut.lastIndexOf("$"));
  const open = cut.lastIndexOf("\\begin{");
  if (open > cut.lastIndexOf("\\end{")) cut = cut.slice(0, open);
  return `${cut.trimEnd()} …`;
}

const sameText = (stem) => stem.replace(/[^\p{L}\p{N}]+/gu, "").toLowerCase();
const readGz = (file) => JSON.parse(gunzipSync(readFileSync(file)).toString("utf8"));
const packsIn = (dir) => readdirSync(dir).filter((n) => n.endsWith(".json.gz")).sort().map((n) => readGz(path.join(dir, n)));

/** Everyday words and verbs of a question. They are found, but nobody needs them offered. */
const PLAIN = new Set(
  (
    "about above according across acting acts additional adjacent after again against almost along already also although always among amount another answers appear " +
    "approximately around arranged asked assertion assume attached average became because become becomes before begin begins behind below beneficial benefit beside best better between " +
    "both bring brought called came cannot carries carry carrying case cases certain change changed changes chosen close code codes column comes coming common complete consider " +
    "considered consist consisting consists contain contained containing contains correctly corresponding decrease decreased decreases defined denote denotes depend depends describe described " +
    "different difference directly distinct done down drawn during either equal equals every exactly example except expressed expression falls family famous figure filled final first fixed " +
    "form formed forming forms four full further general get gets getting give gives giving goes going good great greater greatest half happens held help high higher highest hold however " +
    "identical identify important include included includes including increase increased increases indicate initial initially instead just keep keeping kept kind known known large larger largest last least " +
    "leave leaves left length less like list listed lies lying longer lower lowest made mainly make makes making many match matched matching maximum mean means meet mentioned minimum model " +
    "much must name named names nature near nearest nearly need needed needs never next none number numbers object obtain obtained occur occurs often once open opposite order original others outside " +
    "pair pairs part particular parts passes passing people perform performed person place placed point points position possible present produce produced produces product products proper property properties " +
    "provided putting quantity ratio read reason received related remain remaining remains represent represented represents required result results right same second seen sequence series several shown shows side similar " +
    "simple since single situated size small smaller smallest something start started starting starts still strongest study such suitable suppose system take taken takes taking team term terms then third three through time times " +
    "together total towards true false turn type types unit units unknown used useful uses using usually various very want went well were whether within without work working would write written wrong year years young " +
    "another becoming connected given moves moving released starts undergoes " +
    "executing executes emitted joining meets bent treated reacts reacted heated passed thrown dropped projected hangs acted exerted applied occupied dipped dissolved added"
  ).split(" "),
);
const JOINS = new Set(["of", "and"]);
const SCIENCE = new Set(["physics", "chemistry", "mathematics", "botany", "zoology", "biology"]);

/**
 * Words and phrases of two or three words that questions of this site use often, the best first.
 * A word of a science subject counts three times: "ben" should offer benzene before Bengal.
 */
function suggestions(docs) {
  const counts = new Map();
  for (const { subject, stem } of docs) {
    if (subject === "english" || subject === "computer") continue;
    const text = stem
      .replace(/\$\$?[^$]+\$\$?/g, " | ")
      .replace(/\[\[IMG\d+\]\]|<[^>]*>/g, " | ")
      .replace(/\\[a-zA-Z]+/g, " | ")
      .toLowerCase();
    const seen = new Set();
    for (const part of text.split(/[^a-z\- ]+/)) {
      const list = part.split(/ +/).filter(Boolean);
      const plain = list.map((w) => !/^[a-z]{2,}(?:-[a-z]{2,})*$/.test(w) || w.length < 4 || w.length > 24 || PLAIN.has(w) || !searchWords(w).length);
      for (let i = 0; i < list.length; i++) {
        if (plain[i]) continue;
        seen.add(list[i]);
        if (i + 1 < list.length && !plain[i + 1]) {
          seen.add(`${list[i]} ${list[i + 1]}`);
          if (i + 2 < list.length && !plain[i + 2]) seen.add(list.slice(i, i + 3).join(" "));
        } else if (i + 2 < list.length && JOINS.has(list[i + 1]) && !plain[i + 2]) seen.add(list.slice(i, i + 3).join(" "));
      }
    }
    for (const g of seen) counts.set(g, (counts.get(g) || 0) + (SCIENCE.has(subject) ? 3 : 1));
  }
  // "capacitor" and "capacitors" are one suggestion, with the more usual spelling.
  const best = new Map();
  for (const [text, n] of counts) {
    if (n < (text.includes(" ") ? 15 : 9)) continue;
    const key = searchWords(text).join(" ");
    const had = best.get(key);
    if (had) best.set(key, { text: had.most >= n ? had.text : text, most: Math.max(had.most, n), n: had.n + n });
    else best.set(key, { text, most: n, n });
  }
  // "electron gain" is always followed by "enthalpy": only the longer one is offered.
  const all = [...best.values()].sort((a, b) => b.n - a.n || a.text.localeCompare(b.text));
  const cut = new Set();
  for (const { text, n } of all) {
    const parts = text.split(" ");
    if (parts.length !== 3) continue;
    for (const short of [parts.slice(0, 2).join(" "), parts.slice(1).join(" ")]) if (n >= (counts.get(short) || 0) * 0.7) cut.add(short);
  }
  return all.filter((s) => !cut.has(s.text)).map((s) => s.text);
}

/** @param {{ catalog: string, exams: Array<{ exam: string, dir: string, index: string, chapters: string }>, dest: string }} from */
export function buildSearchIndex({ catalog, exams, dest }) {
  const docs = [];

  // JEE Main keeps its papers and its chapters apart. The chapter copies name the chapter of a paper's
  // question, and hold questions of years that have no paper here.
  const chapterOf = new Map();
  const older = [];
  const mainPapers = packsIn(path.join(catalog, "papers")).map((p) => p.questions);
  const firstYear = Math.min(...mainPapers.flat().map((q) => q.year ?? 9999));
  for (const { questions } of packsIn(path.join(catalog, "chapters"))) {
    for (const q of questions) {
      const text = sameText(q.stem_latex);
      if (q.chapter_name) chapterOf.set(text, q.chapter_name);
      if ((q.year ?? 9999) < firstYear) older.push(q);
    }
  }
  const isOlder = new Set(older);
  const seen = new Set();
  for (const q of [...mainPapers.flat(), ...older]) {
    const text = sameText(q.stem_latex);
    if (isOlder.has(q)) {
      // One question can be in two chapters.
      if (seen.has(text)) continue;
      seen.add(text);
    }
    docs.push({
      exam: "main",
      id: q.id,
      subject: q.subject_id,
      chapter: q.chapter_name || chapterOf.get(text) || null,
      year: q.year ?? 0,
      order: 0,
      number: q.q_no ?? 0,
      stem: q.stem_latex || "",
    });
  }

  for (const { exam, dir, index, chapters } of exams) {
    const names = new Map();
    const subjects = new Map();
    for (const c of JSON.parse(readFileSync(chapters, "utf8")).chapters) {
      for (const id of c.questions) {
        names.set(id, c.name);
        subjects.set(id, c.subject);
      }
    }
    // The index lists the newest paper first.
    const order = new Map(JSON.parse(readFileSync(index, "utf8")).papers.map((p, i) => [p.id, { i, year: p.year || p.patternYear || 0 }]));
    for (const pack of packsIn(dir)) {
      const paper = order.get(pack.id);
      if (!paper) continue;
      for (const q of pack.questions) {
        docs.push({
          exam,
          id: q.id,
          // Older NEET papers call every biology question "biology": the chapter says Botany or Zoology.
          subject: exam === "neet" ? (subjects.get(q.id) ?? q.subject) : q.subject,
          chapter: names.get(q.id) ?? null,
          year: paper.year,
          order: paper.i,
          number: q.number,
          stem: q.stem,
          also: q.hi?.stem,
        });
      }
    }
  }

  const place = Object.fromEntries(SEARCH_EXAMS.map((e, i) => [e, i]));
  docs.sort(
    (a, b) =>
      b.year - a.year ||
      place[a.exam] - place[b.exam] ||
      a.order - b.order ||
      (a.exam === "main" ? b.id.split(":q")[0].localeCompare(a.id.split(":q")[0]) : 0) ||
      a.number - b.number,
  );

  mkdirSync(path.join(dest, "docs"), { recursive: true });
  mkdirSync(path.join(dest, "words"), { recursive: true });
  const write = (name, data) => writeFileSync(path.join(dest, name), gzipSync(Buffer.from(data), { level: 9 }));

  const subjects = [...new Set(docs.map((d) => d.subject))].sort();
  const bytes = Buffer.alloc(docs.length * 2);
  const words = new Map();
  docs.forEach((d, n) => {
    bytes[n * 2] = place[d.exam];
    bytes[n * 2 + 1] = subjects.indexOf(d.subject);
    for (const w of searchWords([d.stem, d.also, d.chapter].filter(Boolean).join(" "))) {
      const list = words.get(w);
      if (list) list.push(n);
      else words.set(w, [n]);
    }
  });
  write("meta.bin.gz", Buffer.concat([Buffer.from(`${JSON.stringify({ count: docs.length, subjects })}\n`), bytes]));

  for (let at = 0; at < docs.length; at += DOCS_PER_FILE) {
    const rows = docs.slice(at, at + DOCS_PER_FILE).map((d) => [d.id, d.chapter, d.year, d.number, preview(d.stem)]);
    write(`docs/${at / DOCS_PER_FILE}.json.gz`, JSON.stringify(rows));
  }

  const files = Array.from({ length: WORD_FILES }, () => []);
  for (const [word, list] of words) {
    let last = -1;
    const gaps = list.map((n) => {
      const gap = n - last;
      last = n;
      return gap.toString(36);
    });
    files[wordFile(word)].push(`${word}\t${gaps.join(" ")}`);
  }
  files.forEach((lines, n) => write(`words/${n}.txt.gz`, `\n${lines.sort().join("\n")}\n`));
  write("suggest.json.gz", JSON.stringify(suggestions(docs)));
  return { questions: docs.length, words: words.size };
}
