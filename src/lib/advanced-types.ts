export type AdvancedType =
  | "single_correct"
  | "multiple_correct"
  | "integer"
  | "numerical"
  | "match_following"
  | "matrix_match"
  | "assertion_reason"
  /** Written (descriptive) question: no options, compared with a model answer. */
  | "descriptive";

export const TYPE_LABEL: Record<AdvancedType, string> = {
  single_correct: "Single correct",
  multiple_correct: "One or more correct",
  integer: "Integer answer",
  numerical: "Numerical answer",
  match_following: "Match the lists",
  matrix_match: "Matrix match",
  assertion_reason: "Assertion and reason",
  descriptive: "Written answer",
};

export type AdvancedImage = { url: string; alt: string; w: number; h: number };
export type AdvancedOption = { key: string; text: string | null; image: AdvancedImage | null };
export type AdvancedPassage = { text: string; images: AdvancedImage[]; note?: string | null; textHi?: string };

export type AdvancedMarking = {
  full: number;
  negative: number;
  /** Partial marks for multiple-correct questions. */
  partial: Array<{ correct_chosen: number; min_correct_options: number; marks: number }>;
  /** Marks per row for matrix-match questions. */
  perRow?: { correct: number; wrong: number } | null;
  note?: string | null;
};

export type AdvancedAnswer = {
  /** Accepted sets of options. The first set is the main answer. */
  options: string[][] | null;
  /** Exact values that are accepted, when the key lists several. */
  values: number[] | null;
  /** Accepted [min, max] ranges. */
  ranges: number[][] | null;
  value: number | null;
  /** Accepted sets of columns for each row of a matrix. */
  matches: Record<string, string[][]> | null;
};

/** What the browser receives before an answer is checked. */
export type AdvancedPublicQuestion = {
  id: string;
  position: number;
  number: number;
  subject: string;
  /** A number in JEE Advanced. "A" or "B" in NEET papers that have two sections, else null. */
  section: number | string | null;
  type: AdvancedType;
  passageId: string | null;
  stem: string;
  images: AdvancedImage[];
  options: AdvancedOption[];
  match: Record<string, AdvancedOption[]> | null;
  marking: AdvancedMarking;
  /** Set in chapter packs, where questions come from many papers. */
  paperId?: string;
  /** Set in custom tests: where the question comes from, in words. */
  source?: string;
  /** JEE Main text needs the clean-up in MathText. The other exams are clean Markdown. */
  format?: "main";
  /** The same question in Hindi (SSC papers). Options follow the order of `options`. */
  hi?: { stem: string; options: (string | null)[]; passage?: string };
};

export type AdvancedQuestion = AdvancedPublicQuestion & {
  answer: AdvancedAnswer;
  /** "bonus": full marks to everyone, "zero": not evaluated. */
  cancelled: "bonus" | "zero" | null;
  note: string | null;
  solution: string;
};

export type AdvancedPack = {
  id: string;
  year: number;
  paper: number;
  durationSeconds: number;
  passages: Record<string, AdvancedPassage>;
  questions: AdvancedQuestion[];
};

export type AdvancedPublicPaper = Omit<AdvancedPack, "questions"> & {
  questions: AdvancedPublicQuestion[];
};

export type AdvancedPaperInfo = {
  id: string;
  year: number;
  paper: number;
  questions: number;
  marks: number;
  durationSeconds: number;
  subjects: Record<string, { questions: number; marks: number }>;
  types: Partial<Record<AdvancedType, number>>;
};

export type AdvancedChapterInfo = { id: string; subject: string; name: string; questions: number };

export type AdvancedPublicChapter = {
  id: string;
  subject: string;
  name: string;
  passages: Record<string, AdvancedPassage>;
  questions: AdvancedPublicQuestion[];
};

export type AdvancedResponse = {
  options?: string[];
  value?: string;
  matches?: Record<string, string[]>;
};

export type AdvancedOutcome = "correct" | "partial" | "incorrect" | "unattempted" | "cancelled";

export type AdvancedResult = {
  outcome: AdvancedOutcome;
  marks: number;
  answer: AdvancedAnswer;
  cancelled: "bonus" | "zero" | null;
  note: string | null;
  solution: string;
};

export type AdvancedSubjectScore = {
  subject: string;
  marks: number;
  total: number;
  correct: number;
  partial: number;
  incorrect: number;
  unattempted: number;
};

export type AdvancedSubmitResult = {
  marks: number;
  total: number;
  subjects: AdvancedSubjectScore[];
  results: Record<string, AdvancedResult>;
};
