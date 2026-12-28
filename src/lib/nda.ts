import chaptersJson from "./nda-chapters.json";
import indexJson from "./nda-index.json";
import { practiceExam, type PracticePaperInfo } from "./practice-papers";

/** Previous-year NDA papers, which have a `year`, and original practice papers, which have none. */
const nda = practiceExam("nda", indexJson.papers as unknown as PracticePaperInfo[], chaptersJson.chapters);

export const ndaPapers = nda.papers;
export const ndaPaperInfo = nda.info;
export const ndaChapters = nda.chapters;
export const ndaPack = nda.pack;

/** Papers whose official UPSC key could not be found: the answers were worked out for this site. */
export const ndaWithoutKey = (id: string) =>
  ["nda-2025-1-", "nda-2011-1-", "nda-2012-2-", "nda-2013-1-", "nda-2014-2-", "nda-2014-1-", "nda-2015-2-", "nda-2015-1-", "nda-2016-1-", "nda-2013-2-", "nda-2010-2-", "nda-2010-1-", "nda-2009-2-", "nda-2009-1-"].some((exam) => id.startsWith(exam)) ||
  ["nda-2012-1-mathematics", "nda-2011-2-mathematics"].includes(id);
