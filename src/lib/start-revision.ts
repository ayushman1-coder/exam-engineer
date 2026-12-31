import { nanoid } from "nanoid";
import { customSetHref, saveCustomSet } from "./custom-sets";
import { startAttempt } from "./start-attempt";

export const MAX_REVISION = 30;

/** Opens saved questions as a practice set and returns where. The questions can come from any exam. */
export async function startRevision(all: string[], title: string): Promise<string> {
  const ids = all.slice(0, MAX_REVISION);
  // Only JEE Main ids have a colon. Those sets keep their own screen and history.
  if (ids.every((id) => id.includes(":"))) {
    return startAttempt({ mode: "practice", sourceType: "revision", title, questionIds: ids, count: ids.length, order: "random" });
  }
  const set = {
    id: `custom-${nanoid(12)}`,
    title,
    mode: "practice" as const,
    exams: [],
    ids,
    seconds: 0,
    createdAt: new Date().toISOString(),
  };
  if (!saveCustomSet(set)) throw new Error("Your browser is blocking storage for this site, so the questions cannot open.");
  return customSetHref(set);
}
