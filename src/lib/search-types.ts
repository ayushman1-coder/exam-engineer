export type SearchExam = "main" | "advanced" | "neet" | "bitsat" | "nda" | "ssc";

export type SearchHit = {
  id: string;
  exam: SearchExam;
  subject: string;
  chapter: string | null;
  /** The paper it comes from, in words. */
  source: string;
  /** The beginning of the question. */
  stem: string;
};

export type SearchResult = {
  q: string;
  total: number;
  offset: number;
  /** How many questions of each exam have the words, whatever exam is chosen. */
  exams: Partial<Record<SearchExam, number>>;
  /** How many of each subject, in the chosen exam. */
  subjects: Record<string, number>;
  questions: SearchHit[];
};
