import type { ExamKey } from "./custom-types";

/** A custom test kept in this browser. Its answers are saved like those of a JEE Advanced paper. */
export type CustomSet = {
  id: string;
  title: string;
  mode: "practice" | "test";
  exams: ExamKey[];
  ids: string[];
  seconds: number;
  createdAt: string;
};

const KEY = "custom:v1:sets";
const MAX = 40;

/** Newest first. */
export function loadCustomSets(): CustomSet[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export const loadCustomSet = (id: string) => loadCustomSets().find((s) => s.id === id) || null;
export const customSetHref = (s: CustomSet) => `/custom-test/${s.id}/${s.mode}`;

/** False when the browser is blocking storage: the test could not be opened then. */
export function saveCustomSet(set: CustomSet) {
  const all = [set, ...loadCustomSets()];
  try {
    localStorage.setItem(KEY, JSON.stringify(all.slice(0, MAX)));
    for (const old of all.slice(MAX)) {
      for (const kind of ["practice", "test", "summary"]) localStorage.removeItem(`advanced:v1:${kind}:${old.id}`);
      for (const kind of ["practice", "test"]) localStorage.removeItem(`exam-engineer-times:${kind}:${old.id}`);
    }
    return true;
  } catch {
    return false;
  }
}
