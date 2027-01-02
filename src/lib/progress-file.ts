/**
 * Reads a file made with "Download my progress" and adds it to the progress of
 * this browser. The file may have been changed by hand, so every entry is
 * checked first, and entries that do not fit are left out.
 */
import { z } from "zod";
import { attemptStateSchema } from "./attempt-schema.ts";
import { EXAMS } from "./custom-types.ts";

type Store = Record<string, unknown>;

/** What restoring would do. It adds to what is here: when both have the same item, the newer or more complete one stays. */
export type Restored = {
  /** The entries to save. */
  entries: Map<string, unknown>;
  /** Entries the site no longer keeps, because it only holds the newest sets. */
  removed: string[];
  counts: { sets: number; scores: number; customTests: number; bookmarks: number; days: number; unreadable: number };
};

const ATTEMPT = "exam-engineer-attempt:";
const TIMES = "exam-engineer-times:";
const SUBJECTS = "exam-engineer-subjects";
const BOOKMARKS = "exam-engineer-bookmarks";
const DAYS = "exam-engineer-days";
const DAILY = "exam-engineer-daily";
const CUSTOM = "custom:v1:sets";
const PRACTICE = "advanced:v1:practice:";
const TEST = "advanced:v1:test:";
const SUMMARY = "advanced:v1:summary:";
const TEST_LOG = "advanced:v1:tests";
const PREFIXES = ["exam-engineer", "advanced:v1:", "custom:v1:", "pyq_"];
const MAX_ATTEMPTS = 60;
const MAX_CUSTOM = 40;
const MAX_TESTS = 200;

const text = (max: number) => z.string().max(max);
const id = text(160).min(1);
const setId = z.string().regex(/^[\w-]{1,100}$/);
const date = text(40).refine((s) => !Number.isNaN(Date.parse(s)));
const n = z.number().finite();
const flags = z.record(id, z.literal(true));

const attempt = attemptStateSchema.extend({ savedAt: z.number().min(0).catch(0) }).refine(
  ({ attempt: a }) =>
    !Number.isNaN(Date.parse(a.started_at)) && (a.submitted_at == null || !Number.isNaN(Date.parse(a.submitted_at))),
);
const response = z.object({
  options: z.array(text(16)).max(20).optional(),
  // Written answers are kept here too.
  value: text(20_000).optional(),
  matches: z.record(text(16), z.array(text(16)).max(20)).optional(),
});
const responses = z.record(id, response);
const practice = z.object({
  responses,
  checked: z.record(id, z.enum(["correct", "partial", "incorrect", "unattempted", "cancelled"])),
  current: id.optional(),
});
const test = z.object({
  startedAt: date,
  endsAt: date,
  responses,
  marked: flags,
  visited: flags,
  current: id.optional(),
  submitted: z
    .object({
      at: date,
      marks: n,
      total: n,
      wrong: z.array(id).max(1000).optional(),
      right: z.array(id).max(1000).optional(),
    })
    .optional(),
});
const answers = z.number().int().min(0).max(10_000);
const tally = z.record(
  z.string().regex(/^(main|advanced|neet|bitsat|nda|ssc)\|\w{0,60}$/),
  z.tuple([answers, answers, answers]),
);
const summary = z.object({
  checked: n.optional(),
  right: n.optional(),
  lastTest: z.object({ marks: n, total: n }).optional(),
  by: tally.optional(),
});
const loggedTest = z.object({ id: setId, title: text(200), at: date, marks: n, total: n.positive(), by: tally });
const bookmark = z.object({
  id,
  subject_id: text(60).nullish(),
  chapter_name: text(200).nullish(),
  year: n.nullish(),
  stem_latex: text(20_000).nullish(),
  source: text(200).nullish(),
});
const customSet = z.object({
  id: setId,
  title: text(200),
  mode: z.enum(["practice", "test"]),
  exams: z.array(z.enum(EXAMS)).max(EXAMS.length),
  ids: z.array(id).min(1).max(500),
  seconds: n.min(0),
  createdAt: date,
});
const times = z.record(id, n.min(0).max(1_000_000));
const days = z.record(z.string().regex(/^\d{4}-\d\d-\d\d$/), z.number().int().min(1).max(100_000));

/** The saved entries inside the text of a progress file. Throws a message for the visitor when it is another file. */
export function readProgressFile(content: string): Store {
  let file: unknown;
  try {
    file = JSON.parse(content);
  } catch {
    file = null;
  }
  const data = file && typeof file === "object" ? (file as { data?: unknown }).data : null;
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("This is not a progress file from Every PYQ. Choose the file you got from “Download my progress”.");
  }
  const own = Object.entries(data).filter(([key]) => PREFIXES.some((p) => key.startsWith(p)));
  if (!own.length) throw new Error("This file holds no progress.");
  return Object.fromEntries(own);
}

type Test = z.infer<typeof test>;
const testTime = (t: Test) => Date.parse(t.submitted?.at ?? t.startedAt);

/** A test that is still running here always stays. Otherwise the last one worked on counts. */
function pickTest(mine: Test | undefined, theirs: Test, now: number) {
  if (!mine) return theirs;
  if (!mine.submitted && Date.parse(mine.endsAt) > now) return mine;
  return testTime(theirs) > testTime(mine) ? theirs : mine;
}

/** Question by question: a checked answer counts more than an unchecked one, and this browser comes first. */
function mergePractice(mine: z.infer<typeof practice>, theirs: z.infer<typeof practice>) {
  const from = (q: string) => (mine.checked[q] ? mine : theirs.checked[q] ? theirs : mine.responses[q] ? mine : theirs);
  const ids = (key: "responses" | "checked") => [...new Set([...Object.keys(mine[key]), ...Object.keys(theirs[key])])];
  const pick = <T>(key: "responses" | "checked") =>
    Object.fromEntries(ids(key).flatMap((q) => (from(q)[key][q] === undefined ? [] : [[q, from(q)[key][q] as T]])));
  return {
    responses: pick<z.infer<typeof response>>("responses"),
    checked: pick<(typeof theirs.checked)[string]>("checked"),
    current: mine.current ?? theirs.current,
  };
}

type Checked = z.infer<typeof practice>["checked"];
const sameAnswers = (a: Checked, b: Checked | undefined) =>
  b !== undefined && Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((q) => a[q] === b[q]);

/** `read` gives the entry that this browser keeps under a key, `keys` all its keys. */
export function mergeProgress(file: Store, keys: string[], read: (key: string) => unknown, now = Date.now()): Restored {
  const entries = new Map<string, unknown>();
  const removed: string[] = [];
  const counts = { sets: 0, scores: 0, customTests: 0, bookmarks: 0, days: 0, unreadable: 0 };
  const parse = <T>(schema: z.ZodType<T>, value: unknown): T | undefined => {
    if (value == null) return undefined;
    const result = schema.safeParse(value);
    if (!result.success) counts.unreadable += 1;
    return result.data;
  };
  /** What is already here. It is not counted as unreadable, because it is not part of the file. */
  const mine = <T>(schema: z.ZodType<T>, key: string): T | undefined => schema.safeParse(read(key)).data;
  /** Something is here that cannot be read, so it must not be overwritten. */
  const locked = (key: string, value: unknown) => value === undefined && read(key) != null;
  const list = <T>(schema: z.ZodType<T>, value: unknown): T[] =>
    value == null ? [] : (parse(z.array(z.unknown()).max(5000), value) || []).flatMap((v) => parse(schema, v) ?? []);

  // JEE Main sets
  const ages = new Map(
    keys.filter((k) => k.startsWith(ATTEMPT)).map((k) => [k, (read(k) as { savedAt?: number } | null)?.savedAt || 0]),
  );
  const added: Array<[string, z.infer<typeof attempt>]> = [];
  for (const [key, value] of Object.entries(file)) {
    if (!key.startsWith(ATTEMPT)) continue;
    const theirs = parse(attempt, value);
    if (!theirs) continue;
    if (key !== ATTEMPT + theirs.attempt.id) {
      counts.unreadable += 1;
      continue;
    }
    theirs.savedAt = Math.min(theirs.savedAt, now);
    const here = mine(attempt, key);
    const done = (s: typeof theirs) => (s.attempt.status === "in_progress" ? 0 : 1);
    if (here && (done(here) - done(theirs) || here.savedAt - theirs.savedAt) >= 0) continue;
    ages.set(key, theirs.savedAt);
    added.push([key, theirs]);
  }
  const kept = new Set([...ages].sort((a, b) => b[1] - a[1]).slice(0, MAX_ATTEMPTS).map(([key]) => key));
  for (const [key, value] of added) {
    if (!kept.has(key)) continue;
    entries.set(key, value);
    counts.sets += 1;
  }
  for (const key of ages.keys()) if (!kept.has(key) && keys.includes(key)) removed.push(key);
  const names = z.record(id, text(60));
  const theirNames = parse(names, file[SUBJECTS]);
  const ownNames = mine(names, SUBJECTS);
  if (theirNames && counts.sets) entries.set(SUBJECTS, { ...theirNames, ...ownNames });

  // Custom tests come before their answers: answers of a test that is not kept are of no use.
  const ownSets = mine(z.array(z.object({ id: z.string(), createdAt: date }).loose()), CUSTOM);
  const known = new Set(ownSets?.map((s) => s.id));
  const newSets = locked(CUSTOM, ownSets) ? [] : list(customSet, file[CUSTOM]).filter((s) => !known.has(s.id) && known.add(s.id));
  const allSets = [...(ownSets || []), ...newSets].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const dropped = new Set(allSets.slice(MAX_CUSTOM).map((s) => s.id));
  if (newSets.length) entries.set(CUSTOM, allSets.slice(0, MAX_CUSTOM));
  counts.customTests = newSets.filter((s) => !dropped.has(s.id)).length;
  for (const set of dropped) for (const p of [PRACTICE, TEST, SUMMARY]) if (keys.includes(p + set)) removed.push(p + set);

  // Papers and chapters of every other exam, and the answers of custom tests
  const papers = new Set<string>();
  for (const key of Object.keys(file)) {
    for (const p of [PRACTICE, TEST, SUMMARY]) if (key.startsWith(p)) papers.add(key.slice(p.length));
  }
  for (const paper of papers) {
    const custom = paper.startsWith("custom-");
    if (!setId.safeParse(paper).success || (custom && (dropped.has(paper) || !known.has(paper)))) continue;
    const mineP = mine(practice, PRACTICE + paper);
    const theirP = parse(practice, file[PRACTICE + paper]);
    const mineT = mine(test, TEST + paper);
    const theirT = parse(test, file[TEST + paper]);
    if (locked(PRACTICE + paper, mineP) || locked(TEST + paper, mineT)) continue;
    const mineS = mine(summary, SUMMARY + paper) || {};
    const theirS = parse(summary, file[SUMMARY + paper]) || {};
    const bothP = theirP && (mineP ? mergePractice(mineP, theirP) : theirP);
    const bothT = theirT && pickTest(mineT, theirT, now);
    const right = bothP ? Object.values(bothP.checked).filter((o) => o === "correct").length : mineS.right;
    const checked = bothP ? Object.keys(bothP.checked).length : mineS.checked;
    const last = bothT?.submitted ?? mineS.lastTest ?? theirS.lastTest;
    // The counts by subject belong to one list of answers. The site counts a joined list again when the set is opened.
    const by = !bothP
      ? mineS.by
      : ((sameAnswers(bothP.checked, mineP?.checked) ? mineS.by : undefined) ??
        (sameAnswers(bothP.checked, theirP.checked) ? theirS.by : undefined));
    const bothS = {
      ...(checked === undefined ? {} : { checked, right: right ?? 0 }),
      ...(last ? { lastTest: { marks: last.marks, total: last.total } } : {}),
      ...(by ? { by } : {}),
    };
    let changed = false;
    const save = (key: string, before: unknown, after: unknown) => {
      if (after === undefined || JSON.stringify(before) === JSON.stringify(after)) return;
      entries.set(key, after);
      changed = true;
    };
    save(PRACTICE + paper, mineP, bothP);
    save(TEST + paper, mineT, bothT);
    const answersChanged = changed;
    const score = JSON.stringify(mineS.lastTest) !== JSON.stringify(bothS.lastTest);
    if (answersChanged || theirP || theirT || score) save(SUMMARY + paper, mineS, bothS);
    if ((answersChanged || score) && !custom) counts.sets += 1;
  }

  // The seconds on each question go with the answers that are kept.
  const sets: Array<[key: string, set: string]> = [...entries.keys()].flatMap((key): Array<[string, string]> =>
    key.startsWith(ATTEMPT)
      ? [[key, `attempt:${key.slice(ATTEMPT.length)}`]]
      : key.startsWith(TEST)
        ? [[key, `test:${key.slice(TEST.length)}`]]
        : key.startsWith(PRACTICE)
          ? [[key, `practice:${key.slice(PRACTICE.length)}`]]
          : [],
  );
  for (const [key, set] of sets) {
    const theirs = parse(times, file[TIMES + set]);
    if (key.startsWith(PRACTICE)) {
      if (theirs) entries.set(TIMES + set, { ...theirs, ...mine(times, TIMES + set) });
    } else if (theirs) entries.set(TIMES + set, theirs);
    // Times of an older try would be wrong for these answers.
    else if (keys.includes(TIMES + set)) removed.push(TIMES + set);
  }
  for (const key of [...removed]) {
    const set = key.startsWith(ATTEMPT)
      ? `attempt:${key.slice(ATTEMPT.length)}`
      : key.startsWith(TEST)
        ? `test:${key.slice(TEST.length)}`
        : key.startsWith(PRACTICE)
          ? `practice:${key.slice(PRACTICE.length)}`
          : null;
    if (set && keys.includes(TIMES + set)) removed.push(TIMES + set);
  }

  // The log of finished tests: the same test has the same time on both devices.
  const ownLog = mine(z.array(z.object({ id: z.string(), at: date }).loose()), TEST_LOG);
  const logged = new Set(ownLog?.map((t) => `${t.id} ${t.at}`));
  const newTests = locked(TEST_LOG, ownLog)
    ? []
    : list(loggedTest, file[TEST_LOG]).filter((t) => !logged.has(`${t.id} ${t.at}`) && logged.add(`${t.id} ${t.at}`));
  if (newTests.length) {
    const all = [...(ownLog || []), ...newTests].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-MAX_TESTS);
    entries.set(TEST_LOG, all);
    counts.scores = newTests.filter((t) => all.includes(t)).length;
  }

  // Bookmarks and practice days
  const ownMarks = mine(z.array(z.object({ id: z.string() }).loose()), BOOKMARKS);
  const marked = new Set(ownMarks?.map((b) => b.id));
  const newMarks = locked(BOOKMARKS, ownMarks)
    ? []
    : list(bookmark, file[BOOKMARKS]).filter((b) => !marked.has(b.id) && marked.add(b.id));
  if (newMarks.length) entries.set(BOOKMARKS, [...(ownMarks || []), ...newMarks]);
  counts.bookmarks = newMarks.length;

  // The larger number of a day, not the sum: restoring the same file twice must change nothing.
  const theirDays = parse(days, file[DAYS]);
  const ownDays = mine(days, DAYS);
  if (theirDays && !locked(DAYS, ownDays)) {
    const log = { ...ownDays };
    for (const [day, count] of Object.entries(theirDays)) {
      if ((log[day] || 0) >= count) continue;
      log[day] = count;
      counts.days += 1;
    }
    if (counts.days) entries.set(DAYS, log);
  }
  const daily = parse(z.string().regex(/^\d{4}-\d\d-\d\d-\d$/), file[DAILY]);
  if (daily && daily > String(read(DAILY) ?? "")) entries.set(DAILY, daily);

  return { entries, removed, counts };
}
