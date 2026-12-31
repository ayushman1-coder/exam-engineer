import type { AdvancedOutcome, AdvancedResponse } from "./advanced-types";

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
export type PaperSummary = { checked?: number; right?: number; lastTest?: { marks: number; total: number } };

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

export function savePractice(id: string, state: PracticeState | null) {
  write(key("practice", id), state);
  const outcomes = Object.values(state?.checked || {});
  write(key("summary", id), {
    ...loadSummary(id),
    checked: outcomes.length,
    right: outcomes.filter((o) => o === "correct").length,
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
