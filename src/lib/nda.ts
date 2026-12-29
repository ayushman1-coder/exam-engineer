import chaptersJson from "./nda-chapters.json";
import indexJson from "./nda-index.json";
import { practiceExam, type PracticePaperInfo } from "./practice-papers";

/** Previous-year NDA papers, which have a `year`, and original practice papers, which have none. */
const nda = practiceExam("nda", indexJson.papers as unknown as PracticePaperInfo[], chaptersJson.chapters);

export const ndaPapers = nda.papers;
export const ndaPaperInfo = nda.info;
export const ndaChapters = nda.chapters;
export const ndaPack = nda.pack;
export const ndaChapterPages = nda.chapterPages;
export const ndaChapterPage = nda.chapterPage;
export const ndaChapterPapers = nda.chapterPapers;
export const ndaChapter = nda.chapter;

/** Papers whose official UPSC key could not be found: the answers were worked out for this site. */
export const ndaWithoutKey = (id: string) =>
  ["nda-2025-1-", "nda-2011-1-", "nda-2012-2-", "nda-2013-1-", "nda-2014-2-", "nda-2014-1-", "nda-2015-2-", "nda-2015-1-", "nda-2016-1-", "nda-2013-2-", "nda-2010-2-", "nda-2010-1-", "nda-2009-2-", "nda-2009-1-"].some((exam) => id.startsWith(exam)) ||
  ["nda-2012-1-mathematics", "nda-2011-2-mathematics"].includes(id);

export type NdaExam = {
  /** "I", "II", or "I and II" when one exam was held for both. */
  part: string;
  /** "12 April 2026" */
  date: string;
  month: string;
  papers: PracticePaperInfo[];
};

/** The exams of one year, first exam first. The session reads "UPSC NDA & NA Examination (I), 12 April 2026". */
export function ndaExams(year: number): NdaExam[] {
  const exams = new Map<string, NdaExam>();
  for (const p of nda.papers()) {
    if (p.year !== year) continue;
    const [, part = "", date = ""] = /\(([IV and]+)\), (.+)$/.exec(p.session) || [];
    const exam = exams.get(part) || { part, date, month: date.split(" ")[1] || "", papers: [] };
    exam.papers.push(p);
    exams.set(part, exam);
  }
  return [...exams.values()].sort((a, b) => a.part.length - b.part.length);
}

/** Years with a previous-year paper, newest first. */
export const ndaYears = () => [...new Set(nda.papers().flatMap((p) => p.year || []))].sort((a, b) => b - a);

/** "NDA & NA (I) 2026: Mathematics" → "Mathematics" */
export const ndaPaperName = (p: PracticePaperInfo) => p.title.split(": ").at(-1)!;
