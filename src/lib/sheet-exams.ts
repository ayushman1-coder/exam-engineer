import { sheetKey } from "./sheets";
import { wallExams } from "./wall";

/** The sheets that belong to each exam, by its key: "main", "advanced", "neet", "bitsat", "nda". */
export const sheetExams = (): Record<string, { label: string; keys: string[] }> =>
  Object.fromEntries(wallExams().map((e) => [e.key, { label: e.label, keys: [...new Set(e.chapters.flatMap((c) => sheetKey(c.id) ?? []))] }]));
