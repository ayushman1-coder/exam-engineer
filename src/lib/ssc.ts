import chaptersJson from "./ssc-chapters.json";
import indexJson from "./ssc-index.json";
import { practiceExam, type PracticePaperInfo } from "./practice-papers";

export type SscExam = "cgl" | "chsl";

/** One shift of an SSC CGL or CHSL exam. */
export type SscPaperInfo = PracticePaperInfo & {
  sscExam: SscExam;
  tier: number;
  /** The day the shift was held, as YYYY-MM-DD. Old subject papers have none. */
  date: string | null;
  shift: number | null;
  /** True when the questions can also be read in Hindi. */
  hindi: boolean;
  /** Set once the paper was checked again: how many of its questions are held back as faulty. */
  leftOut?: number;
  /** Set when every question of the paper has a worked solution. */
  solutions?: boolean;
};

const ssc = practiceExam("ssc", indexJson.papers as unknown as PracticePaperInfo[], chaptersJson.chapters);

export const sscPapers = () => ssc.papers() as SscPaperInfo[];
export const sscPaperInfo = (id: string) => ssc.info(id) as SscPaperInfo | null;
export const sscPack = ssc.pack;

export const SSC_NAME: Record<SscExam, string> = {
  cgl: "Combined Graduate Level",
  chsl: "Combined Higher Secondary (10+2) Level",
};
