/** "Restore my progress": what a progress file may change in a browser. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { EXAMS } from "../src/lib/custom-types.ts";
import { mergeProgress, readProgressFile } from "../src/lib/progress-file.ts";

const NOW = Date.parse("2026-12-31T10:00:00Z");
const merge = (file, here = {}) => mergeProgress(file, Object.keys(here), (key) => here[key] ?? null, NOW);
/** The browser after restoring. */
function after(file, here = {}) {
  const { entries, removed } = merge(file, here);
  const store = { ...here, ...Object.fromEntries(entries) };
  for (const key of removed) delete store[key];
  return JSON.parse(JSON.stringify(store));
}

const attempt = (id, savedAt, more = {}) => ({
  attempt: {
    id,
    mode: "test",
    source_type: "paper",
    title: "JEE Main 2024",
    paper_id: "2024-jan-27-1",
    filter_json: {},
    question_ids: ["main:1"],
    duration_seconds: 600,
    started_at: "2026-12-30T10:00:00Z",
    submitted_at: null,
    expires_at: null,
    status: "in_progress",
    total_marks: null,
    marks_obtained: null,
    correct_count: 0,
    incorrect_count: 0,
    unattempted_count: 1,
    accuracy: null,
    total_active_seconds: 0,
    created_at: "2026-12-30T10:00:00Z",
    ...more,
  },
  items: [],
  savedAt,
});
const key = (id) => `exam-engineer-attempt:${id}`;
const id = (n) => `attempt-${String(n).padStart(4, "0")}`;
const running = { startedAt: "2026-12-31T09:30:00Z", endsAt: "2026-12-31T12:30:00Z", responses: { q1: { options: ["A"] } }, marked: {}, visited: { q1: true } };
const finished = (at, marks) => ({
  startedAt: "2026-12-30T09:00:00Z",
  endsAt: "2026-12-30T12:00:00Z",
  responses: { q1: { options: ["B"] } },
  marked: {},
  visited: { q1: true },
  submitted: { at, marks, total: 180, wrong: ["q2"], right: ["q1"] },
});
const set = (n, createdAt = "2026-12-30T10:00:00Z") => ({ id: `custom-${n}`, title: "My test", mode: "test", exams: ["main"], ids: ["q1"], seconds: 600, createdAt });
const logged = (id, at) => ({ id, title: "My test", at, marks: 90, total: 180, by: { "main|physics": [1, 0, 1], "ssc|reasoning": [2, 0, 0] } });
const FILE = {
  [key(id(1))]: attempt(id(1), 5),
  "exam-engineer-subjects": { "main:1": "physics" },
  "exam-engineer-bookmarks": [{ id: "q1", year: 2024, stem_latex: "A block" }],
  "exam-engineer-days": { "2026-12-30": 12 },
  "exam-engineer-daily": "2026-12-30-2",
  "custom:v1:sets": [set("one")],
  "advanced:v1:practice:2024-paper-1": { responses: { q1: { options: ["A"] }, q2: { value: "4" } }, checked: { q1: "correct", q2: "incorrect" }, current: "q2" },
  "advanced:v1:summary:2024-paper-1": { checked: 2, right: 1, by: { "advanced|physics": [1, 0, 1] } },
  "advanced:v1:test:custom-one": finished("2026-12-30T11:00:00Z", 90),
  "advanced:v1:summary:custom-one": { checked: 0, right: 0, lastTest: { marks: 90, total: 180 } },
  "advanced:v1:tests": [logged("custom-one", "2026-12-30T11:00:00Z")],
  pyq_theme: "dark",
};

test("an empty browser gets all the progress, but keeps its own settings", () => {
  const { pyq_theme: _theme, ...progress } = FILE;
  const store = after(FILE);
  assert.deepEqual(store["advanced:v1:summary:custom-one"].lastTest, { marks: 90, total: 180 });
  delete store["advanced:v1:summary:custom-one"];
  delete progress["advanced:v1:summary:custom-one"];
  assert.deepEqual(store, progress);
  assert.deepEqual(merge(FILE).counts, { sets: 2, scores: 1, customTests: 1, bookmarks: 1, days: 1, unreadable: 0 });
});

test("restoring the same file twice changes nothing", () => {
  const once = after(FILE);
  const { counts } = merge(FILE, once);
  assert.deepEqual(counts, { sets: 0, scores: 0, customTests: 0, bookmarks: 0, days: 0, unreadable: 0 });
  assert.deepEqual(after(FILE, once), once);
});

test("nothing that is only in this browser is lost", () => {
  const here = {
    [key(id(2))]: attempt(id(2), 9),
    "exam-engineer-bookmarks": [{ id: "q9" }],
    "exam-engineer-days": { "2026-12-30": 20, "2026-12-31": 3 },
    "custom:v1:sets": [set("two", "2026-12-31T08:00:00Z")],
    "advanced:v1:practice:2024-paper-1": { responses: { q2: { value: "5" }, q3: { value: "1" } }, checked: { q2: "correct" }, current: "q3" },
    "advanced:v1:test:neet-2024": running,
  };
  const store = after(FILE, here);
  assert.deepEqual(store[key(id(2))], here[key(id(2))]);
  assert.deepEqual(store["advanced:v1:test:neet-2024"], running);
  assert.deepEqual(store["exam-engineer-bookmarks"].map((b) => b.id), ["q9", "q1"]);
  assert.deepEqual(store["exam-engineer-days"], { "2026-12-30": 20, "2026-12-31": 3 });
  assert.deepEqual(store["custom:v1:sets"].map((s) => s.id), ["custom-two", "custom-one"]);
  // The answer and its result always come from the same device.
  assert.deepEqual(store["advanced:v1:practice:2024-paper-1"], {
    responses: { q2: { value: "5" }, q3: { value: "1" }, q1: { options: ["A"] } },
    checked: { q2: "correct", q1: "correct" },
    current: "q3",
  });
  assert.deepEqual(store["advanced:v1:summary:2024-paper-1"], { checked: 2, right: 2 });
});

test("the test log and the counts by subject stay right", () => {
  const here = {
    "advanced:v1:tests": [logged("neet-2024", "2026-12-29T11:00:00Z"), logged("custom-one", "2026-12-31T08:00:00Z")],
    "advanced:v1:practice:2024-paper-1": FILE["advanced:v1:practice:2024-paper-1"],
  };
  const store = after(FILE, here);
  assert.deepEqual(store["advanced:v1:tests"].map((t) => t.at.slice(8, 10)), ["29", "30", "31"]);
  assert.deepEqual(store["advanced:v1:summary:2024-paper-1"].by, { "advanced|physics": [1, 0, 1] });
  // Answers from two devices: the old counts fit neither, so they are left out and counted again.
  here["advanced:v1:practice:2024-paper-1"] = { responses: { q3: { value: "1" } }, checked: { q3: "correct" } };
  here["advanced:v1:summary:2024-paper-1"] = { checked: 1, right: 1, by: { "advanced|chemistry": [1, 0, 0] } };
  assert.deepEqual(after(FILE, here)["advanced:v1:summary:2024-paper-1"], { checked: 3, right: 2 });
  const many = Array.from({ length: 250 }, (_, i) => logged("neet-2024", new Date(NOW - i * 1000).toISOString()));
  assert.equal(after({ "advanced:v1:tests": many })["advanced:v1:tests"].length, 200);
  assert.deepEqual(after({ "advanced:v1:tests": [{ ...many[0], by: { "x|<b>": [1, 0, 0] } }, { ...many[0], total: 0 }] }), {});
});

test("custom tests of every exam are accepted", () => {
  const sets = EXAMS.map((exam, i) => ({ ...set(i), exams: [exam] }));
  assert.equal(merge({ "custom:v1:sets": sets }).counts.customTests, EXAMS.length);
});

test("a running test stays, and otherwise the later result counts", () => {
  const name = "advanced:v1:test:neet-2024";
  const old = finished("2026-12-30T11:00:00Z", 90);
  const late = finished("2026-12-31T09:00:00Z", 120);
  assert.deepEqual(after({ [name]: late }, { [name]: running })[name], running);
  assert.equal(after({ [name]: late }, { [name]: old })[name].submitted.marks, 120);
  assert.equal(after({ [name]: old }, { [name]: late })[name].submitted.marks, 120);
  const submitted = { status: "submitted", submitted_at: "2026-12-30T10:05:00Z" };
  assert.equal(after({ [key(id(1))]: attempt(id(1), 1, submitted) }, { [key(id(1))]: attempt(id(1), 9) })[key(id(1))].attempt.status, "submitted");
  assert.equal(after({ [key(id(1))]: attempt(id(1), 9) }, { [key(id(1))]: attempt(id(1), 1, submitted) })[key(id(1))].attempt.status, "submitted");
});

test("the newest 60 JEE Main sets and 40 custom tests are kept", () => {
  const here = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [key(id(i)), attempt(id(i), 100 + i)]));
  const file = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [key(id(100 + i)), attempt(id(100 + i), 200 + i)]));
  const store = after(file, here);
  assert.equal(Object.keys(store).length, 60);
  assert.ok(store[key(id(149))] && store[key(id(49))] && !store[key(id(0))]);
  const sets = Array.from({ length: 60 }, (_, i) => set(i, new Date(NOW - i * 1000).toISOString()));
  const kept = after({ "custom:v1:sets": sets, "advanced:v1:practice:custom-59": { responses: {}, checked: { q1: "correct" } } });
  assert.equal(kept["custom:v1:sets"].length, 40);
  assert.ok(!kept["advanced:v1:practice:custom-59"]);
});

test("damaged and forged entries are left out", () => {
  const here = { "advanced:v1:practice:x": "damaged", "exam-engineer-bookmarks": "damaged", "custom:v1:sets": [set("two")] };
  const file = {
    [key(id(1))]: { attempt: { id: id(1), title: { html: 1 } }, items: "nope" },
    [key(id(2))]: attempt(id(3), 5),
    [key(id(4))]: attempt(id(4), 5, { started_at: "not a date" }),
    "exam-engineer-bookmarks": [{ id: 7 }, { id: "q1" }],
    "exam-engineer-days": { "__proto__x": 5 },
    "custom:v1:sets": [{ ...set("bad"), id: "../../search?q=" }, { ...set("late"), createdAt: "never" }],
    "advanced:v1:practice:x": { responses: {}, checked: { q1: "correct" } },
    "advanced:v1:practice:../y": { responses: {}, checked: { q1: "correct" } },
    "advanced:v1:practice:z": { responses: {}, checked: { q1: "<img src=x>" } },
    "advanced:v1:test:z": { ...running, submitted: { at: "2026-12-31T10:00:00Z", marks: "300", total: 300 } },
    "exam-engineer-unknown": "x",
  };
  assert.deepEqual(after(file, here), here);
  assert.ok(merge(file, here).counts.unreadable >= 7);
  after(JSON.parse('{"advanced:v1:practice:p":{"responses":{"__proto__":{"options":["A"]}},"checked":{"__proto__":"correct"}}}'));
  assert.equal({}.options, undefined);
});

test("another file is refused with a clear message", () => {
  for (const text of ["", "hello", "[]", "null", '{"a":1}', '{"data":[]}', '{"data":"x"}']) {
    assert.throws(() => readProgressFile(text), /not a progress file/);
  }
  assert.throws(() => readProgressFile('{"savedAt":"x","data":{"token":"1"}}'), /holds no progress/);
  assert.deepEqual(readProgressFile('{"data":{"pyq_theme":"dark","token":"1"}}'), { pyq_theme: "dark" });
});

test("the time on each question goes with the answers that are kept", () => {
  const T = "exam-engineer-times:test:custom-one";
  const file = { ...FILE, [T]: { q1: 42.5, q2: 10 } };
  assert.deepEqual(after(file)[T], { q1: 42.5, q2: 10 });
  // A newer test here keeps its own times.
  const here = { "custom:v1:sets": [set("one")], "advanced:v1:test:custom-one": finished("2026-12-31T09:00:00Z", 100), [T]: { q1: 7 } };
  assert.deepEqual(after(file, here)[T], { q1: 7 });
  // An older test here is replaced, and its times with it.
  const old = { ...here, "advanced:v1:test:custom-one": finished("2026-12-29T09:00:00Z", 100) };
  assert.deepEqual(after(file, old)[T], { q1: 42.5, q2: 10 });
  assert.equal(after(FILE, old)[T], undefined);
  assert.equal(after({ ...FILE, [T]: { q1: "long" } })[T], undefined);
});
