import INDEX from "./sheet-index.json";
import { chapterLabel, count } from "./labels";

type Entry = { formulas: number; tricks: number; figure: string };
const index = INDEX as Record<string, Entry>;

/** Chapters that carry a second name in one of the exams. */
const SAME: Record<string, string> = {
  "physics-semiconductor-electronics": "physics-semiconductors",
  "physics-communication-systems": "physics-communication-system",
  "physics-magnetism-and-matter": "physics-magnetic-properties-of-matter",
  "chemistry-thermodynamics-c": "chemistry-thermodynamics",
};
export const SHEET_SUBJECTS = ["physics", "chemistry", "mathematics", "biology"];

/** The formula sheet of a chapter of any exam, or null. The exams share one sheet for the same chapter. */
export function sheetKey(id: string): string | null {
  const key = id.replace(":", "-").replace(/^(neet|bitsat|nda)-/, "").replace(/^(bio|general-science)-/, "biology-");
  const real = SAME[key] ?? key;
  return Object.hasOwn(index, real) ? real : null;
}

export type SheetInfo = Entry & { key: string; subject: string; name: string; size: string };

const small = new Set(["and", "of", "in", "the", "to", "its", "their"]);
export function sheetInfo(key: string): SheetInfo | null {
  if (!Object.hasOwn(index, key)) return null;
  const cut = key.indexOf("-");
  const words = key.slice(cut + 1).split("-").map((w) => (small.has(w) ? w : w[0]!.toUpperCase() + w.slice(1)));
  // chapterLabel knows the names that need punctuation, and writes them with a capital in each word.
  const titled = words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
  const name = chapterLabel(titled).replace(/^Basic of /, "Basic ");
  const subject = key.slice(0, cut);
  return { ...index[key]!, key, subject, name, size: count(index[key]!.formulas, subject === "biology" ? "key fact" : "formula") };
}

/** Every sheet, subject by subject, A to Z. */
export const sheetList = (): SheetInfo[] =>
  Object.keys(index)
    .map((key) => sheetInfo(key)!)
    .sort((a, b) => SHEET_SUBJECTS.indexOf(a.subject) - SHEET_SUBJECTS.indexOf(b.subject) || a.name.localeCompare(b.name));
