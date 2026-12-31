const SMALL = new Set(["a", "and", "in", "of", "the", "to", "for", "with"]);

export function subjectLabel(subject: string | null | undefined) {
  if (!subject) return "";
  return subject.charAt(0).toUpperCase() + subject.slice(1).replaceAll("_", " ");
}

// Names the import left without punctuation.
const CHAPTER_NAMES: Record<string, string> = {
  "Basic Of Mathematics": "Basic mathematics",
  "Center Of Mass Momentum And Collision": "Centre of mass, momentum and collision",
  "D And F Block Elements": "d- and f-block elements",
  "P Block Elements Group 13 14": "p-block elements (groups 13 and 14)",
  "P Block Elements Group 15 16 17 18": "p-block elements (groups 15 to 18)",
  "Permutation Combination": "Permutations and combinations",
  "S Block Elements": "s-block elements",
  "Thermodynamics C": "Thermodynamics",
  "Trigonometric Ratios Identities": "Trigonometric ratios and identities",
  "Work Power Energy": "Work, power and energy",
};

/** "Laws Of Motion" → "Laws of motion" */
export function chapterLabel(name: string | null | undefined) {
  if (name && CHAPTER_NAMES[name]) return CHAPTER_NAMES[name];
  return (name || "")
    .split(" ")
    .map((word, i) => {
      if (i === 0 || /[A-Z].*[A-Z]|\d/.test(word)) return word;
      return SMALL.has(word.toLowerCase()) || /^[A-Z][a-z'-]+$/.test(word) ? word.toLowerCase() : word;
    })
    .join(" ");
}

function shiftLabel(shift: number | null | undefined) {
  if (shift == null) return "Full paper";
  if (shift === 1) return "Morning shift";
  if (shift === 2) return "Afternoon shift";
  return `Shift ${shift}`;
}

/** "2026-04-08" → "8 April 2026" */
export function dateLabel(date: string | null | undefined, withYear = true) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(date || "");
  if (!m) return date || "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  }).format(new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!)));
}

export function questionTypeLabel(type: string | null | undefined) {
  if (!type) return "";
  if (type === "numerical") return "Numerical answer";
  if (type === "mcq_single") return "One correct option";
  if (type === "mcq_multiple") return "One or more correct options";
  const text = type.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Marks with a real minus sign. */
export const marks = (n: number | string | null | undefined) => String(n ?? 0).replace("-", "−");

export const count = (n: number, one: string, many = `${one}s`) =>
  `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

/** Which sitting of a JEE Main paper: 2012 to 2018 had one pen-and-paper exam and several online ones. */
export function sittingLabel(paper: { id: string; year: number; shift: number | null }) {
  if (paper.year >= 2019) return shiftLabel(paper.shift);
  if (paper.year < 2012) return "Full paper";
  if (!paper.id.endsWith("-online")) return "Pen and paper";
  return /-shift-\d/.test(paper.id) ? `Online, ${shiftLabel(paper.shift).toLowerCase()}` : "Online";
}

/** The papers just before and after one in a list, for the foot of a paper page. */
export function neighbours<T extends { id: string }>(list: T[], id: string, link: (p: T) => { href: string; label: string }, reach = 2) {
  const at = list.findIndex((p) => p.id === id);
  return list.filter((p, i) => i !== at && Math.abs(i - at) <= reach).map(link);
}
