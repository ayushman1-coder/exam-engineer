import chaptersJson from "./nda-chapters.json";
import indexJson from "./nda-index.json";
import { practiceExam, type PracticePaperInfo } from "./practice-papers";

/** Original practice papers on the NDA pattern. */
const nda = practiceExam("nda", indexJson.papers as unknown as PracticePaperInfo[], chaptersJson.chapters);

export const ndaPapers = nda.papers;
export const ndaPaperInfo = nda.info;
export const ndaChapters = nda.chapters;
export const ndaPack = nda.pack;
