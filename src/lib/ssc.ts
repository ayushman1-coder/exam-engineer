import chaptersJson from "./ssc-chapters.json";
import indexJson from "./ssc-index.json";
import movedJson from "./ssc-moved.json";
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
  /** What the paper's link says: "Shift 2", or the subject of an old subject paper. */
  label: string;
  /** The official pattern of the paper as it was sat, when known. Some questions may be left out here. */
  pattern: { questions: number; marks: number; durationSeconds: number; full: number; negative: number } | null;
};

const ssc = practiceExam("ssc", indexJson.papers as unknown as PracticePaperInfo[], chaptersJson.chapters);

export const sscPapers = () => ssc.papers() as SscPaperInfo[];
export const sscPaperInfo = (id: string) => ssc.info(id) as SscPaperInfo | null;
export const sscPack = ssc.pack;

/** The new id of a paper whose id changed when its exam year was corrected. */
export const sscMovedTo = (id: string): string | null => (movedJson as Record<string, string>)[id] ?? null;

export const SSC_NAME: Record<SscExam, string> = {
  cgl: "Combined Graduate Level",
  chsl: "Combined Higher Secondary (10+2) Level",
};
