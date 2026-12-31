/**
 * Copy the read-only catalog packs into public/__catalog so Cloudflare static
 * assets can serve them to the Worker. Filenames are decoded (`%3A` -> `:`)
 * because the asset server resolves URL paths after decoding.
 *
 * These files include answer keys. Runtime middleware must 404 /__catalog.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { buildSearchIndex } from "./build-search-index.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "seed", "catalog");
const DEST = path.join(ROOT, "public", "__catalog");
// JEE Advanced packs live outside seed/catalog because build-catalog.mjs rebuilds that folder.
const ADVANCED_SRC = path.join(ROOT, "seed", "advanced", "papers");
// NEET packs: copied as they are, read by src/lib/neet.ts.
const NEET_SRC = path.join(ROOT, "seed", "neet", "papers");
// Original practice papers, read by src/lib/practice-papers.ts.
const PRACTICE = ["bitsat", "nda", "ssc"].map((exam) => ({
  exam,
  src: path.join(ROOT, "seed", exam, "papers"),
  index: path.join(ROOT, "src", "lib", `${exam}-index.json`),
  chapters: path.join(ROOT, "src", "lib", `${exam}-chapters.json`),
}));
const ADVANCED_CHAPTERS = path.join(ROOT, "src", "lib", "advanced-chapters.json");
const NEET_CHAPTERS = path.join(ROOT, "src", "lib", "neet-chapters.json");
const NEET_INDEX = path.join(ROOT, "src", "lib", "neet-index.json");
const ADVANCED_INDEX = path.join(ROOT, "src", "lib", "advanced-index.json");

function decodeTree(dir) {
  for (const name of readdirSync(dir)) {
    const from = path.join(dir, name);
    const decoded = decodeURIComponent(name);
    const to = decoded === name ? from : path.join(dir, decoded);
    if (to !== from) renameSync(from, to);
    if (statSync(to).isDirectory()) decodeTree(to);
  }
}

function liteQuestion(question) {
  return {
    id: question.id,
    subject_id: question.subject_id,
    chapter_id: question.chapter_id ?? null,
    chapter_name: question.chapter_name ?? null,
    paper_id: question.paper_id ?? null,
    q_no: question.q_no ?? null,
    section: question.section ?? null,
    type: question.type,
    stem_latex: question.stem_latex || "",
    year: question.year ?? null,
    shift: question.shift ?? null,
    exam_date: question.exam_date ?? null,
    session_label: question.session_label ?? null,
  };
}

function ensureQuestionsLite() {
  const dest = path.join(SRC, "questions-lite.json.gz");
  const papersDir = path.join(SRC, "papers");
  if (!existsSync(papersDir)) return;
  const questions = [];
  for (const name of readdirSync(papersDir).sort()) {
    if (!name.endsWith(".json.gz")) continue;
    const parsed = JSON.parse(gunzipSync(readFileSync(path.join(papersDir, name))).toString("utf8"));
    for (const question of parsed.questions || []) questions.push(liteQuestion(question));
  }
  writeFileSync(dest, gzipSync(Buffer.from(JSON.stringify({ questions }))));
}

/**
 * One pack per JEE Advanced chapter, collected from the paper packs. Answers are
 * left out: the player checks each question against its own paper.
 */
function buildAdvancedChapters() {
  const passages = new Map();
  const questions = new Map();
  for (const name of readdirSync(ADVANCED_SRC)) {
    const pack = JSON.parse(gunzipSync(readFileSync(path.join(ADVANCED_SRC, name))).toString("utf8"));
    for (const [id, passage] of Object.entries(pack.passages)) passages.set(id, passage);
    for (const { answer, solution, note, cancelled, ...question } of pack.questions) {
      questions.set(question.id, { ...question, paperId: pack.id });
    }
  }
  const dest = path.join(DEST, "advanced", "chapters");
  mkdirSync(dest, { recursive: true });
  for (const chapter of JSON.parse(readFileSync(ADVANCED_CHAPTERS, "utf8")).chapters) {
    const list = chapter.questions.map((id) => {
      const question = questions.get(id);
      if (!question) throw new Error(`advanced-chapters.json: ${id} is unknown or listed twice`);
      questions.delete(id);
      return question;
    });
    const used = [...new Set(list.map((q) => q.passageId).filter(Boolean))];
    const pack = {
      id: chapter.id,
      subject: chapter.subject,
      name: chapter.name,
      passages: Object.fromEntries(used.map((id) => [id, passages.get(id)])),
      questions: list,
    };
    writeFileSync(path.join(dest, `${chapter.id}.json.gz`), gzipSync(Buffer.from(JSON.stringify(pack))));
  }
  if (questions.size) console.warn(`${questions.size} JEE Advanced questions have no chapter`);
}

/**
 * One pack per chapter of NEET, BITSAT or NDA, collected from every paper of the exam.
 * Answers are left out; each question keeps its paper so it is checked there.
 * `prefix` goes before the chapter id where the chapters file has the ids of JEE.
 */
function buildExamChapters({ exam, src, index, chapters, prefix = "", newestFirst = false }) {
  const papers = JSON.parse(readFileSync(index, "utf8")).papers;
  const titles = new Map(papers.map((p) => [p.id, p.title]));
  const passages = new Map();
  const questions = new Map();
  for (const name of readdirSync(src)) {
    if (!name.endsWith(".json.gz")) continue;
    const pack = JSON.parse(gunzipSync(readFileSync(path.join(src, name))).toString("utf8"));
    for (const [id, passage] of Object.entries(pack.passages || {})) passages.set(id, passage);
    for (const { answer, solution, note, cancelled, ...question } of pack.questions) {
      questions.set(question.id, {
        ...question,
        // The rules of a paper's sections do not apply outside that paper.
        section: null,
        paperId: pack.id,
        source: `${titles.get(pack.id) || pack.id}, question ${question.number}`,
      });
    }
  }
  // The index lists the newest paper first and original practice papers last.
  const place = new Map(papers.map((p, i) => [p.id, i]));
  const dest = path.join(DEST, exam, "chapters");
  mkdirSync(dest, { recursive: true });
  for (const chapter of JSON.parse(readFileSync(chapters, "utf8")).chapters) {
    const list = chapter.questions.map((id) => {
      const question = questions.get(id);
      if (!question) throw new Error(`${path.basename(chapters)}: ${id} is unknown or listed twice`);
      questions.delete(id);
      return question;
    });
    if (newestFirst) list.sort((a, b) => place.get(a.paperId) - place.get(b.paperId) || a.position - b.position);
    const used = [...new Set(list.map((q) => q.passageId).filter(Boolean))];
    const id = `${prefix}${chapter.id}`;
    const pack = {
      id,
      subject: chapter.subject,
      name: chapter.name,
      passages: Object.fromEntries(used.map((p) => [p, passages.get(p)])),
      questions: list,
    };
    writeFileSync(path.join(dest, `${id}.json.gz`), gzipSync(Buffer.from(JSON.stringify(pack))));
  }
  if (questions.size) console.warn(`${questions.size} ${exam} questions have no chapter`);
}

/**
 * The questions of every exam that can go into a custom test, so that one can be picked without
 * opening each paper. Questions of one pack, subject, chapter, year and type share a line:
 * [exam, pack, subject, chapter, year, type, beginning of the ids, "rest of each id"].
 * Written, cancelled and keyless questions are left out: they cannot be marked.
 */
const CUSTOM_TYPE = {
  mcq_single: "one",
  assert_reason: "one",
  single_correct: "one",
  assertion_reason: "one",
  match_following: "one",
  mcq_multi: "many",
  multiple_correct: "many",
  numerical: "number",
  integer: "number",
  matrix_match: "matrix",
};
function buildCustomIndex() {
  const read = (file) => JSON.parse(gunzipSync(readFileSync(file)).toString("utf8")).questions || [];
  const groups = new Map();
  const add = (exam, id, ...rest) => {
    const key = JSON.stringify([exam, ...rest]);
    const ids = groups.get(key);
    if (ids) ids.push(id);
    else groups.set(key, [id]);
  };
  for (const kind of ["papers", "chapters"]) {
    const dir = path.join(SRC, kind);
    for (const name of readdirSync(dir)) {
      if (!name.endsWith(".json.gz")) continue;
      for (const q of read(path.join(dir, name))) {
        const type = CUSTOM_TYPE[q.type];
        if (!type || (q.type === "numerical" ? q.correct_value == null : !q.correct_option)) continue;
        const pack = q.id.replace(/:q\d+$/i, "");
        // JEE Advanced uses the same chapter ids, except this one.
        const chapter = kind === "chapters" ? pack.replace(":", "-").replace(/^chemistry-thermodynamics-c$/, "chemistry-thermodynamics") : null;
        add("main", q.id, pack, q.subject_id, chapter, q.year, type);
      }
    }
  }
  const chapterOf = new Map();
  // Older NEET papers call every biology question "biology": the chapter says Botany or Zoology.
  const subjectOf = new Map();
  for (const c of JSON.parse(readFileSync(ADVANCED_CHAPTERS, "utf8")).chapters) {
    for (const id of c.questions) chapterOf.set(id, c.id);
  }
  // NEET chapters share the JEE ids where the chapter is the same, after "neet-".
  if (existsSync(NEET_CHAPTERS)) {
    for (const c of JSON.parse(readFileSync(NEET_CHAPTERS, "utf8")).chapters) {
      for (const id of c.questions) {
        chapterOf.set(id, c.id.replace(/^neet-/, ""));
        subjectOf.set(id, c.subject);
      }
    }
  }
  for (const { chapters } of PRACTICE) {
    for (const c of JSON.parse(readFileSync(chapters, "utf8")).chapters) {
      for (const id of c.questions) chapterOf.set(id, c.id);
    }
  }
  for (const [exam, dir] of [["advanced", ADVANCED_SRC], ["neet", NEET_SRC], ...PRACTICE.map((p) => [p.exam, p.src])]) {
    for (const name of readdirSync(dir)) {
      const pack = JSON.parse(gunzipSync(readFileSync(path.join(dir, name))).toString("utf8"));
      for (const q of pack.questions) {
        const type = CUSTOM_TYPE[q.type];
        if (!type || q.cancelled) continue;
        const subject = subjectOf.get(q.id) ?? q.subject;
        // SSC CGL and SSC CHSL are two exams in a custom test.
        const key = exam === "ssc" ? pack.id.split("-")[1] : exam;
        add(key, q.id, pack.id, subject, chapterOf.get(q.id) ?? null, pack.year, type);
      }
    }
  }
  const rows = [...groups].map(([key, ids]) => {
    let start = ids[0];
    for (const id of ids) while (!id.startsWith(start)) start = start.slice(0, -1);
    // A single question keeps something after the shared beginning.
    if (ids.length === 1) start = start.slice(0, -1);
    return [...JSON.parse(key), start, ids.map((id) => id.slice(start.length)).join(" ")];
  });
  writeFileSync(path.join(DEST, "custom-index.json.gz"), gzipSync(Buffer.from(JSON.stringify(rows))));
}

export function copyCatalogAssets() {
  if (!existsSync(SRC)) {
    console.warn("catalog assets skipped: seed/catalog is missing");
    return;
  }
  ensureQuestionsLite();
  rmSync(DEST, { recursive: true, force: true });
  mkdirSync(path.dirname(DEST), { recursive: true });
  cpSync(SRC, DEST, { recursive: true });
  decodeTree(DEST);
  if (existsSync(ADVANCED_SRC)) {
    cpSync(ADVANCED_SRC, path.join(DEST, "advanced"), { recursive: true });
    buildAdvancedChapters();
  }
  if (existsSync(NEET_SRC)) {
    cpSync(NEET_SRC, path.join(DEST, "neet"), { recursive: true });
    buildExamChapters({ exam: "neet", src: NEET_SRC, index: NEET_INDEX, chapters: NEET_CHAPTERS });
  }
  for (const { exam, src, index, chapters } of PRACTICE) {
    if (!existsSync(src)) continue;
    cpSync(src, path.join(DEST, exam), { recursive: true });
    buildExamChapters({ exam, src, index, chapters, prefix: `${exam}-`, newestFirst: true });
  }
  if ([ADVANCED_SRC, NEET_SRC, ...PRACTICE.map((p) => p.src)].every((dir) => existsSync(dir))) {
    buildCustomIndex();
    const { questions, words } = buildSearchIndex({
      catalog: SRC,
      dest: path.join(DEST, "search"),
      exams: [
        { exam: "advanced", dir: ADVANCED_SRC, index: ADVANCED_INDEX, chapters: ADVANCED_CHAPTERS },
        { exam: "neet", dir: NEET_SRC, index: NEET_INDEX, chapters: NEET_CHAPTERS },
        ...PRACTICE.map(({ exam, src, index, chapters }) => ({ exam, dir: src, index, chapters })),
      ],
    });
    console.log(`search index: ${questions} questions, ${words} words`);
  }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  copyCatalogAssets();
  console.log("copied catalog packs to public/__catalog");
}
