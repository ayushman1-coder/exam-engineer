import chaptersJson from "./bitsat-chapters.json";
import indexJson from "./bitsat-index.json";
import { practiceExam } from "./practice-papers";

/** Original practice papers on the BITSAT pattern. */
const bitsat = practiceExam("bitsat", indexJson.papers, chaptersJson.chapters);

export const bitsatPapers = bitsat.papers;
export const bitsatPaperInfo = bitsat.info;
export const bitsatChapters = bitsat.chapters;
export const bitsatPack = bitsat.pack;
export const bitsatChapterPages = bitsat.chapterPages;
export const bitsatChapterPage = bitsat.chapterPage;
export const bitsatChapterPapers = bitsat.chapterPapers;
export const bitsatChapter = bitsat.chapter;
