import type { AdvancedOutcome, AdvancedResponse } from "./advanced-types";
import { examOfQuestion } from "./question-id";

// Solutions are not stored: 40 papers would fill the browser's storage. They are
// loaded again from the saved responses.
export type PracticeState = {
  responses: Record<string, AdvancedResponse>;
  checked: Record<string, AdvancedOutcome>;
  current?: string;
};

export type TestState = {
  startedAt: string;
  endsAt: string;
  responses: Record<string, AdvancedResponse>;
  marked: Record<string, true>;
  visited: Record<string, true>;
  current?: string;
  submitted?: { at: string; marks: number; total: number; wrong?: string[]; right?: string[] };
};

/** Small record used by the paper list. */
export type PaperSummary = {
  checked?: number;
  right?: number;
  lastTest?: { marks: number; total: number };
  /** The checked answers by exam and subject. Missing in sets last opened before it was kept. */
  by?: Tally;
};

/** Correct, partly correct and incorrect answers for each "exam|subject". */
export type Tally = Record<string, [right: number, partial: number, wrong: number]>;

type Marked = Array<{ id: string; subject: string }>;

export function tallyOf(questions: Marked, outcomes: Record<string, AdvancedOutcome | undefined>): Tally {
  const out: Tally = {};
  for (const q of questions) {
    const at = ["correct", "partial", "incorrect"].indexOf(outcomes[q.id] || "");
    if (at === -1) continue;
    const row = (out[`${examOfQuestion(q.id)}|${q.subject}`] ??= [0, 0, 0]);
    row[at] = row[at]! + 1;
  }
  return out;
}

/** One finished test. A paper taken again has an entry for each time. */
export type LoggedTest = { id: string; title: string; at: string; marks: number; total: number; by: Tally };
const TEST_LOG = "advanced:v1:tests";
const MAX_TESTS = 200;

export const loadTestLog = (): LoggedTest[] => {
  const list = read<LoggedTest[]>(TEST_LOG);
  return Array.isArray(list) ? list : [];
};
export function logTest(test: LoggedTest) {
  write(TEST_LOG, [...loadTestLog(), test].slice(-MAX_TESTS));
}

/** The sets that have a practice record. */
export function practiceIds(): string[] {
  const start = key("practice", "");
  const ids: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const name = localStorage.key(i);
      if (name?.startsWith(start)) ids.push(name.slice(start.length));
    }
  } catch {
    /* storage is blocked */
  }
  return ids;
}

const key = (kind: string, id: string) => `advanced:v1:${kind}:${id}`;

// Storage can be blocked or full (private windows). Practice must still work without it.
function read<T>(name: string): T | null {
  try {
    const raw = localStorage.getItem(name);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(name: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(name);
    else localStorage.setItem(name, JSON.stringify(value));
  } catch {
    /* progress is not kept */
  }
}

export const loadPractice = (id: string) => read<PracticeState>(key("practice", id));
export const loadTest = (id: string) => read<TestState>(key("test", id));
export const loadSummary = (id: string) => read<PaperSummary>(key("summary", id)) || {};

export function savePractice(id: string, state: PracticeState | null, questions: Marked = []) {
  write(key("practice", id), state);
  const outcomes = Object.values(state?.checked || {});
  write(key("summary", id), {
    ...loadSummary(id),
    checked: outcomes.length,
    right: outcomes.filter((o) => o === "correct").length,
    by: tallyOf(questions, state?.checked || {}),
  });
}

export function saveTest(id: string, state: TestState | null) {
  write(key("test", id), state);
  if (state?.submitted) {
    const { marks, total } = state.submitted;
    write(key("summary", id), { ...loadSummary(id), lastTest: { marks, total } });
  }
}

/** Every question answered wrongly or correctly in the shared question screen, in practice and in finished tests. */
export function playerOutcomes() {
  const wrong = new Set<string>();
  const right = new Set<string>();
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const name = localStorage.key(i) || "";
      if (name.startsWith(key("practice", ""))) {
        for (const [id, outcome] of Object.entries(read<PracticeState>(name)?.checked || {})) {
          if (outcome === "correct") right.add(id);
          if (outcome === "incorrect" || outcome === "partial") wrong.add(id);
        }
      } else if (name.startsWith(key("test", ""))) {
        const done = read<TestState>(name)?.submitted;
        done?.wrong?.forEach((id) => wrong.add(id));
        done?.right?.forEach((id) => right.add(id));
      }
    }
  } catch {
    /* storage is blocked */
  }
  return { wrong, right };
}
