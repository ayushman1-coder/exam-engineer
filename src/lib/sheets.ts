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
export const SHEET_SUBJECTS = ["physics", "chemistry", "mathematics", "biology", "english", "history_and_polity", "geography", "current_affairs"];
/** The subjects whose sheets are short notes: they have facts to know, not formulas. */
const NOTES = new Set(["english", "history_and_polity", "geography", "current_affairs"]);
export const sheetWord = (subject: string, many = false) => (NOTES.has(subject) ? "Short notes" : many ? "Formula sheets" : "Formula sheet");

/** The formula sheet of a chapter of any exam, or null. The exams share one sheet for the same chapter. */
export function sheetKey(id: string): string | null {
  const key = id.replace(":", "-").replace(/^(neet|bitsat|nda)-/, "").replace(/^(bio|general-science)-/, "biology-");
  const real = SAME[key] ?? key;
  return Object.hasOwn(index, real) ? real : null;
}

export type SheetInfo = Entry & { key: string; subject: string; name: string; size: string; notes: boolean };

const small = new Set(["and", "of", "in", "the", "to", "its", "their"]);
export function sheetInfo(key: string): SheetInfo | null {
  if (!Object.hasOwn(index, key)) return null;
  // "history-and-polity-ancient-india" belongs to the subject "history_and_polity".
  const long = SHEET_SUBJECTS.find((s) => s.includes("_") && key.startsWith(`${s.replaceAll("_", "-")}-`));
  const cut = long ? long.length : key.indexOf("-");
  const words = key.slice(cut + 1).split("-").map((w) => (small.has(w) ? w : w[0]!.toUpperCase() + w.slice(1)));
  // chapterLabel knows the names that need punctuation, and writes them with a capital in each word.
  const titled = words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
  const name = chapterLabel(titled).replace(/^Basic of /, "Basic ").replace(/\bindia/g, "India");
  const subject = long ?? key.slice(0, cut);
  const notes = NOTES.has(subject);
  return { ...index[key]!, key, subject, name, notes, size: count(index[key]!.formulas, notes ? "point" : subject === "biology" ? "key fact" : "formula") };
}

/** Every sheet, subject by subject, A to Z. */
export const sheetList = (): SheetInfo[] =>
  Object.keys(index)
    .map((key) => sheetInfo(key)!)
    .sort((a, b) => SHEET_SUBJECTS.indexOf(a.subject) - SHEET_SUBJECTS.indexOf(b.subject) || a.name.localeCompare(b.name));
