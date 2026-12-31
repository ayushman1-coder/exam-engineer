/**
 * What the visitor has done in every exam, from the records kept in this browser. JEE Main keeps its
 * sets in attempt-state.ts; every other exam, and mixed tests, in advanced-progress.ts.
 */
import { loadSummary, loadTest, practiceIds, loadPractice, loadTestLog, type Tally } from "./advanced-progress";
import { deviceMainResults } from "./attempt-state";
import { loadCustomSets } from "./custom-sets";
import { examOfQuestion, type ExamOfQuestion } from "./question-id";
import type { SavedSet } from "./saved-sets";

export type ResultExam = ExamOfQuestion;
export type Counts = { right: number; partial: number; wrong: number };
export type TestScore = {
  id: string;
  title: string;
  /** Null for a test that mixes exams. */
  exam: ResultExam | null;
  at: string;
  marks: number;
  total: number;
  href: string;
};
export type ChapterScore = Counts & { key: string; name: string; exam: ResultExam; href: string };
export type Results = {
  exams: Partial<Record<ResultExam, Counts>>;
  /** By exam, then by subject. */
  subjects: Partial<Record<ResultExam, Record<string, Counts>>>;
  chapters: ChapterScore[];
  /** Oldest first. */
  tests: TestScore[];
};

export const zero = (): Counts => ({ right: 0, partial: 0, wrong: 0 });
export const answered = (c: Counts) => c.right + c.partial + c.wrong;
export const percent = (c: Counts) => (answered(c) ? Math.round((c.right / answered(c)) * 100) : 0);
export function sum(list: Counts[]): Counts {
  const out = zero();
  for (const c of list) {
    out.right += c.right;
    out.partial += c.partial;
    out.wrong += c.wrong;
  }
  return out;
}

/** The three letters in a question's id, for sets that were practised before subjects were kept. */
const CODES: Record<string, string> = {
  PHY: "physics",
  CHE: "chemistry",
  MAT: "mathematics",
  BIO: "biology",
  BOT: "botany",
  ZOO: "zoology",
  ENG: "english",
  LR: "logical_reasoning",
  GEO: "geography",
  CUR: "current_affairs",
  HIS: "history_and_polity",
  GSC: "general_science",
  SCI: "general_science",
};

/** Set ids say their exam, except JEE Advanced chapters, which have none in front. */
const examOfSet = (id: string): ResultExam =>
  /^neet|^aipmt/.test(id) ? "neet" : /^bitsat/.test(id) ? "bitsat" : /^nda/.test(id) ? "nda" : /^ssc/.test(id) ? "ssc" : "advanced";

export function loadResults(sets: SavedSet[]): Results {
  const exams: Results["exams"] = {};
  const subjects: Results["subjects"] = {};
  const add = (exam: ResultExam, subject: string | null, c: Counts) => {
    exams[exam] = sum([exams[exam] || zero(), c]);
    if (!subject) return;
    const row = (subjects[exam] ??= {});
    row[subject] = sum([row[subject] || zero(), c]);
  };
  const addTally = (tally: Tally) => {
    for (const [key, [right, partial, wrong]] of Object.entries(tally)) {
      const [exam, subject] = key.split("|") as [ResultExam, string];
      add(exam, subject || null, { right, partial, wrong });
    }
  };

  const main = deviceMainResults();
  for (const [subject, c] of Object.entries(main.subjects)) add("main", subject || null, c);

  // Practice, in papers, chapters and custom sets.
  for (const id of practiceIds()) {
    const tally = loadSummary(id).by;
    if (tally) {
      addTally(tally);
      continue;
    }
    for (const [question, outcome] of Object.entries(loadPractice(id)?.checked || {})) {
      if (outcome !== "correct" && outcome !== "partial" && outcome !== "incorrect") continue;
      add(examOfQuestion(question), CODES[question.split("_").at(-2) || ""] ?? null, {
        right: outcome === "correct" ? 1 : 0,
        partial: outcome === "partial" ? 1 : 0,
        wrong: outcome === "incorrect" ? 1 : 0,
      });
    }
  }

  // Finished tests: the log has each one, and the last test of a paper taken before the log began.
  const log = loadTestLog();
  const names = new Map(sets.map((s) => [s.id, s]));
  const custom = new Map(loadCustomSets().map((s) => [s.id, s]));
  const hrefOf = (id: string) => (custom.has(id) ? `/custom-test/${id}/test` : names.has(id) ? `${names.get(id)!.href}/test` : null);
  const tests: TestScore[] = [...main.tests];
  for (const t of log) {
    addTally(t.by);
    const seen = [...new Set(Object.keys(t.by).map((k) => k.split("|")[0] as ResultExam))];
    const exam = names.has(t.id) ? examOfSet(t.id) : seen.length === 1 ? seen[0]! : null;
    tests.push({ id: t.id, title: t.title, at: t.at, marks: t.marks, total: t.total, exam, href: hrefOf(t.id) ?? "/history" });
  }
  const logged = new Set(log.map((t) => t.id));
  for (const s of [...names.keys(), ...custom.keys()]) {
    if (logged.has(s) || !loadSummary(s).lastTest) continue;
    const old = loadTest(s)?.submitted;
    if (!old) continue;
    tests.push({
      id: s,
      title: names.get(s)?.name ?? custom.get(s)!.title,
      exam: names.has(s) ? examOfSet(s) : null,
      at: old.at,
      marks: old.marks,
      total: old.total,
      href: hrefOf(s)!,
    });
  }
  tests.sort((a, b) => a.at.localeCompare(b.at));

  const chapters: ChapterScore[] = [...main.chapters];
  for (const s of sets) {
    if (!s.href.includes("/chapters/")) continue;
    const { checked = 0, right = 0, by } = loadSummary(s.id);
    if (!checked) continue;
    const c = by ? sum(Object.values(by).map(([r, p, w]) => ({ right: r, partial: p, wrong: w }))) : { right, partial: 0, wrong: checked - right };
    chapters.push({ ...c, key: s.id, name: s.name.replace(/, [^,]*$/, ""), exam: examOfSet(s.id), href: s.href });
  }

  return { exams, subjects, chapters, tests };
}
