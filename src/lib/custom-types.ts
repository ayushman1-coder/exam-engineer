/** Custom tests that can mix questions from every exam. */
export const EXAMS = ["main", "advanced", "neet", "bitsat", "nda", "cgl", "chsl"] as const;
export type ExamKey = (typeof EXAMS)[number];
export const EXAM_LABEL: Record<ExamKey, string> = {
  main: "JEE Main",
  advanced: "JEE Advanced",
  neet: "NEET",
  bitsat: "BITSAT",
  nda: "NDA",
  cgl: "SSC CGL",
  chsl: "SSC CHSL",
};

/** A record with one entry for each exam. */
export const perExam = <T>(value: (exam: ExamKey) => T) =>
  Object.fromEntries(EXAMS.map((e) => [e, value(e)])) as Record<ExamKey, T>;

export const CUSTOM_SUBJECTS = [
  "physics",
  "chemistry",
  "mathematics",
  "botany",
  "zoology",
  "english",
  "logical_reasoning",
  "general_science",
  "history_and_polity",
  "geography",
  "current_affairs",
  "reasoning",
  "quantitative_aptitude",
  "general_awareness",
  "computer",
  "finance",
] as const;

export const CUSTOM_TYPES = ["one", "many", "number", "matrix"] as const;
export type CustomType = (typeof CUSTOM_TYPES)[number];
export const CUSTOM_TYPE_LABEL: Record<CustomType, string> = {
  one: "One correct option",
  many: "One or more correct options",
  number: "Numerical or integer answer",
  matrix: "Matrix match",
};

export type CustomFilters = {
  subjects: string[];
  /** Chapter ids shared by all exams, such as "physics-capacitance". */
  chapters: string[];
  years: number[];
  types: CustomType[];
  /** Only these papers, for the chapter pages of BITSAT and NDA, whose practice papers have no year. */
  papers?: string[];
};
export type ExamCounts = Record<ExamKey, number>;

export const MAX_CUSTOM = 200;

/** Time per question in the real exams, in minutes. */
export const MINUTES_EACH: ExamCounts = { main: 2.4, advanced: 3.3, neet: 1, bitsat: 1.4, nda: 1.1, cgl: 0.6, chsl: 0.6 };
