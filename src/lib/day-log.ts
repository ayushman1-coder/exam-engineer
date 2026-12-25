import { useSyncExternalStore } from "react";

/** How many questions the visitor checked or submitted on each day, in this browser. */
const KEY = "exam-engineer-days";
export type DayLog = Record<string, number>;

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function raw() {
  try {
    return localStorage.getItem(KEY) || "{}";
  } catch {
    return "{}";
  }
}

export function parseDays(text: string): DayLog {
  try {
    const log = JSON.parse(text);
    return log && typeof log === "object" ? log : {};
  } catch {
    return {};
  }
}

export function logAnswers(n: number) {
  if (n < 1) return;
  const log = parseDays(raw());
  log[dayKey()] = (log[dayKey()] || 0) + n;
  try {
    localStorage.setItem(KEY, JSON.stringify(log));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(KEY));
}

const daysBefore = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dayKey(d);
};

/** Days in a row up to today. Today may still be empty. */
export function streakOf(log: DayLog) {
  let n = log[daysBefore(0)] ? 0 : 1;
  const from = n;
  while (log[daysBefore(n)]) n += 1;
  return n - from;
}

/** The log as text, so that React can compare it. */
export const useDayLog = () =>
  useSyncExternalStore(
    (changed) => {
      window.addEventListener(KEY, changed);
      window.addEventListener("storage", changed);
      return () => {
        window.removeEventListener(KEY, changed);
        window.removeEventListener("storage", changed);
      };
    },
    raw,
    () => null,
  );
