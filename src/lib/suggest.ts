/** What the search box offers while a visitor types: words, chapters and papers. It runs in the browser. */
import type { SearchExam } from "./search-types";

/** `topic` is the same for one chapter in every exam, also where an exam gives it another name. */
export type SuggestChapter = { exam: SearchExam; subject: string; name: string; topic: string; href: string };
export type SuggestPaper = { exam: SearchExam; name: string; href: string };
/** `words` has the best first. Chapters and papers are in the order of the exams. */
export type SuggestData = { words: string[]; chapters: SuggestChapter[]; papers: SuggestPaper[] };
/** One chapter, with its page in each exam that has it. */
export type ChapterMatch = { name: string; subject: string; exact: boolean; places: SuggestChapter[] };
export type Suggestions = {
  words: string[];
  chapters: ChapterMatch[];
  papers: SuggestPaper[];
  /** Where Enter goes. Null: it searches the questions. */
  enter: string | null;
};

const EXAM_WORDS: Record<SearchExam, string> = {
  main: "jee main mains aieee",
  advanced: "jee advanced",
  neet: "neet aipmt",
  bitsat: "bitsat",
  nda: "nda",
  ssc: "ssc cgl chsl",
};
const SMALL = new Set(["and", "of", "the", "in", "to", "its", "their", "a", "chapter", "chapters", "pyq", "pyqs", "question", "questions", "paper", "papers"]);

/** "Work, power and energy" → ["work", "power", "energy"] */
function tokens(text: string) {
  return (text.toLowerCase().replace(/['’]/g, "").match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*/gu) || []).filter((w) => !SMALL.has(w));
}
/** "Electrostatics" and "electrostatic" are the same word. */
const single = (w: string) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
const begins = (list: string[], typed: string) => list.some((w) => w.startsWith(typed) || single(w) === single(typed));

export function suggest(data: SuggestData, text: string, exam: SearchExam | null = null): Suggestions {
  const none: Suggestions = { words: [], chapters: [], papers: [], enter: null };
  const typed = text.toLowerCase().replace(/\s+/g, " ").trim();
  if (typed.length < 2) return none;
  const asked = tokens(typed);
  if (!asked.length) return none;
  const keys = Object.keys(EXAM_WORDS) as SearchExam[];
  const examWords = new Map(keys.map((k) => [k, EXAM_WORDS[k].split(" ")]));

  const named = asked.some((w) => keys.some((k) => examWords.get(k)!.includes(w))) || /\bchapters?\b/.test(typed);

  const groups = new Map<string, ChapterMatch & { rank: number }>();
  for (const c of data.chapters) {
    if (exam && c.exam !== exam) continue;
    const name = tokens(c.name);
    const about = [...examWords.get(c.exam)!, ...tokens(c.subject.replaceAll("_", " "))];
    const topic = tokens(c.topic);
    const inName = asked.filter((w) => begins(name, w) || begins(topic, w));
    if (!inName.length) continue;
    const rest = asked.filter((w) => !inName.includes(w));
    // "neet electrostatics": a word that is not in the name must be the exam or the subject in full.
    if (!rest.every((w) => about.includes(w))) continue;
    const same = (list: string[]) => list.length === inName.length && list.every((w, i) => single(w) === single(inName[i]!));
    const exact = same(name) || same(topic);
    const rank = exact ? 0 : name[0]!.startsWith(inName[0]!) ? 1 : 2;
    const key = `${c.topic}|${c.subject === "botany" || c.subject === "zoology" ? "biology" : c.subject}`;
    const had = groups.get(key);
    if (had) had.places.push(c);
    else groups.set(key, { name: c.name, subject: c.subject, exact, rank, places: [c] });
  }
  const chapters = [...groups.values()]
    .sort((a, b) => a.rank - b.rank || b.places.length - a.places.length || a.name.localeCompare(b.name))
    .slice(0, 4)
    .map(({ name, subject, exact, places }) => ({ name, subject, exact, places }));

  const papers = data.papers
    .filter((p) => {
      const name = [...tokens(p.name), ...examWords.get(p.exam)!];
      return (!exam || p.exam === exam) && asked.every((w) => name.some((x) => x.startsWith(w)));
    })
    .slice(0, chapters.length ? 3 : 5);

  // The full name of a chapter opens it. "neet photosynthesis" and "neet 2024" ask for a page as well: no question has those words.
  const chapter = chapters.find((c) => c.exact) ?? (named ? chapters[0] : undefined);
  const beyondExam = asked.some((w) => !keys.some((k) => examWords.get(k)!.includes(w)));
  const enter = chapter?.places[0]?.href ?? (named && beyondExam ? (papers[0]?.href ?? null) : null);

  const chapterNames = new Set(chapters.map((c) => c.name.toLowerCase()));
  const first: string[] = [];
  const later: string[] = [];
  for (const w of data.words) {
    if (chapterNames.has(w)) continue;
    if (w.startsWith(typed)) first.push(w);
    else if (later.length < 6 && w.includes(` ${typed}`)) later.push(w);
    if (first.length === 6) break;
  }
  return { words: [...first, ...later].slice(0, 6), chapters, papers, enter };
}
