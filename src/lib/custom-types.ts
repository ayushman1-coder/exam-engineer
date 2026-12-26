/** Custom tests that can mix questions from every exam. */
export const EXAMS = ["main", "advanced", "neet"] as const;
export type ExamKey = (typeof EXAMS)[number];
export const EXAM_LABEL: Record<ExamKey, string> = { main: "JEE Main", advanced: "JEE Advanced", neet: "NEET" };

export const CUSTOM_SUBJECTS = ["physics", "chemistry", "mathematics", "botany", "zoology"] as const;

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
  /** Chapter ids shared by JEE Main, JEE Advanced and NEET, such as "physics-capacitance". */
  chapters: string[];
  years: number[];
  types: CustomType[];
};
export type ExamCounts = Record<ExamKey, number>;

export const MAX_CUSTOM = 200;

/** Time per question in the real exams, in minutes. */
export const MINUTES_EACH: ExamCounts = { main: 2.4, advanced: 3.3, neet: 1 };
