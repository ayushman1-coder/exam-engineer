import NAMES from "./chapter-drawings.json";

const known = new Set<string>(NAMES);

/**
 * The drawing that belongs to a chapter of any exam, or null.
 * "physics:gravitation", "physics-gravitation" and "neet-physics-gravitation" share one.
 */
export function chapterDrawing(id: string): string | null {
  const key = id.replace(":", "-").replace(/^(neet|bitsat|nda)-/, "").replace(/^bio-/, "biology-").replace(/^general-science-/, "biology-");
  if (known.has(key)) return key;
  return ["english", "logical-reasoning", "history-and-polity", "geography", "current-affairs"].find((s) => key.startsWith(s)) ?? null;
}
