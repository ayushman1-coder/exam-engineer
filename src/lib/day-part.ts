import { useSyncExternalStore } from "react";
import { dayKey } from "./day-log";

export const DAY_PARTS = ["morning", "afternoon", "evening", "night"] as const;
export type DayPart = (typeof DAY_PARTS)[number];

/** Morning from 4, afternoon from 12, evening from 17, night from 21 until 4. By the visitor's own clock. */
export function dayPart(d = new Date()): DayPart {
  const h = d.getHours();
  if (h < 4 || h >= 21) return "night";
  return h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
}

/** The question changes three times a day. The evening one stays until 4 in the morning. */
export function questionSlot(now = new Date()) {
  const d = new Date(now);
  d.setHours(d.getHours() - 4);
  const part = dayPart(now);
  const slot = part === "morning" ? 0 : part === "afternoon" ? 1 : 2;
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
  return { key: `${dayKey(d)}-${slot}`, day, slot };
}

/** Looks at the clock again when the visitor comes back to the page, never while they read it. */
function onReturn(changed: () => void) {
  document.addEventListener("visibilitychange", changed);
  window.addEventListener("pageshow", changed);
  return () => {
    document.removeEventListener("visibilitychange", changed);
    window.removeEventListener("pageshow", changed);
  };
}

export const useDayPart = () => useSyncExternalStore<DayPart | null>(onReturn, () => dayPart(), () => null);
export const useQuestionSlot = () => useSyncExternalStore<string | null>(onReturn, () => questionSlot().key, () => null);
