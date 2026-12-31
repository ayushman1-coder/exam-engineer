import { nanoid } from "nanoid";
import { customSetHref, saveCustomSet, type CustomSet } from "./custom-sets";
import { startAttempt } from "./start-attempt";

export const MAX_REVISION = 30;

/** Opens the questions as a practice set and returns where. They can come from any exam. */
export async function openQuestions(ids: string[], title: string, order: "random" | "q_no" = "q_no"): Promise<string> {
  // Only JEE Main ids have a colon. Those sets keep their own screen and history.
  if (ids.every((id) => id.includes(":"))) {
    return startAttempt({ mode: "practice", sourceType: "revision", title, questionIds: ids, count: ids.length, order });
  }
  const set: CustomSet = {
    id: `custom-${nanoid(12)}`,
    title,
    mode: "practice",
    exams: [],
    ids,
    seconds: 0,
    createdAt: new Date().toISOString(),
  };
  if (!saveCustomSet(set)) throw new Error("Your browser is blocking storage for this site, so the questions cannot open.");
  return customSetHref(set);
}
