import type { AdvancedOutcome, AdvancedQuestion, AdvancedResponse, AdvancedResult } from "./advanced-types";

const EPS = 1e-9;

function sameSet(a: string[], b: string[]) {
  return a.length === b.length && a.every((x) => b.includes(x));
}

/** Reads "3.14", "-7,1" or "−2" as a number. Returns null when it is not a number. */
export function parseAdvancedNumber(raw: string | undefined | null): number | null {
  const text = String(raw ?? "").trim().replace(/[−–]/g, "-").replace(",", ".");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

/** Keep only well-formed input: the response comes from the browser. */
export function cleanAdvancedResponse(raw: unknown): AdvancedResponse {
  if (!raw || typeof raw !== "object") return {};
  const o = raw as Record<string, unknown>;
  const keys = (v: unknown) =>
    Array.isArray(v)
      ? [...new Set(v.filter((x): x is string => typeof x === "string" && /^[A-Z]$/.test(x)))].sort()
      : [];
  const out: AdvancedResponse = {};
  if (keys(o.options).length) out.options = keys(o.options);
  if (typeof o.value === "string" && o.value.trim()) out.value = o.value.trim().slice(0, 32);
  if (o.matches && typeof o.matches === "object") {
    const matches: Record<string, string[]> = {};
    for (const row of ["A", "B", "C", "D"]) {
      const picked = keys((o.matches as Record<string, unknown>)[row]);
      if (picked.length) matches[row] = picked;
    }
    if (Object.keys(matches).length) out.matches = matches;
  }
  return out;
}

function score(q: AdvancedQuestion, r: AdvancedResponse): { outcome: AdvancedOutcome; marks: number } {
  const { full, negative, partial, perRow } = q.marking;
  if (q.cancelled) return { outcome: "cancelled", marks: q.cancelled === "bonus" ? full : 0 };
  // Written answers are not marked: the model answer is shown for self-checking.
  if (q.type === "descriptive") return { outcome: "unattempted", marks: 0 };

  if (q.answer.matches) {
    const rows = Object.entries(q.answer.matches);
    const chosen = r.matches || {};
    if (!rows.some(([row]) => chosen[row]?.length)) return { outcome: "unattempted", marks: 0 };
    let right = 0;
    let marks = 0;
    for (const [row, accepted] of rows) {
      const picked = chosen[row] || [];
      if (!picked.length) continue;
      const ok = accepted.some((set) => sameSet(set, picked));
      if (ok) right += 1;
      marks += ok ? (perRow?.correct ?? 0) : (perRow?.wrong ?? 0);
    }
    if (right === rows.length) return { outcome: "correct", marks: full };
    if (!perRow) return { outcome: "incorrect", marks: negative };
    return { outcome: right ? "partial" : "incorrect", marks };
  }

  if (q.answer.options) {
    const picked = r.options || [];
    if (!picked.length) return { outcome: "unattempted", marks: 0 };
    if (q.answer.options.some((set) => sameSet(set, picked))) return { outcome: "correct", marks: full };
    let best = 0;
    for (const set of q.answer.options) {
      if (!picked.every((x) => set.includes(x))) continue;
      for (const rule of partial) {
        if (rule.correct_chosen === picked.length && set.length >= rule.min_correct_options) {
          best = Math.max(best, rule.marks);
        }
      }
    }
    return best ? { outcome: "partial", marks: best } : { outcome: "incorrect", marks: negative };
  }

  if (!r.value) return { outcome: "unattempted", marks: 0 };
  const n = parseAdvancedNumber(r.value);
  const ok =
    n != null &&
    ((q.answer.values || []).some((v) => Math.abs(v - n) <= EPS) ||
      (q.answer.ranges || []).some(([min, max]) => n >= min! - EPS && n <= max! + EPS));
  return ok ? { outcome: "correct", marks: full } : { outcome: "incorrect", marks: negative };
}

export function gradeAdvanced(q: AdvancedQuestion, r: AdvancedResponse): AdvancedResult {
  return {
    ...score(q, r),
    answer: q.answer,
    cancelled: q.cancelled,
    note: q.note,
    solution: q.solution,
  };
}
