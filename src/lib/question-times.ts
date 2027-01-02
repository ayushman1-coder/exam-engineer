/** Seconds spent on each question of one set. */
export type Times = Record<string, number>;

/** "test:neet-2016", "practice:…" or "attempt:…" (JEE Main) after the prefix. */
export const TIMES = "exam-engineer-times:";

export function loadTimes(set: string): Times {
  try {
    const times = JSON.parse(localStorage.getItem(TIMES + set) || "{}");
    return times && typeof times === "object" ? times : {};
  } catch {
    return {};
  }
}

export function saveTimes(set: string, times: Times | null) {
  try {
    if (times) localStorage.setItem(TIMES + set, JSON.stringify(times));
    else localStorage.removeItem(TIMES + set);
  } catch {
    /* storage is blocked or full: the times are not kept */
  }
}

export const sumTimes = (times: Times) => Object.values(times).reduce((n, s) => n + s, 0);
