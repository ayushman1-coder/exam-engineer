export type QuestionType = "mcq_single" | "mcq_multi" | "numerical" | "assert_reason" | "other";
export type AttemptMode = "practice" | "test";
export type AttemptStatus = "in_progress" | "submitted" | "expired" | "abandoned";
export type PaletteStatus =
  | "not_visited"
  | "not_answered"
  | "answered"
  | "marked_for_review"
  | "answered_marked_for_review";

export type QuestionRow = {
  id: string;
  subject_id: string;
  chapter_id: string | null;
  topic_id: string | null;
  paper_id: string | null;
  q_no: number | null;
  section: string | null;
  type: QuestionType;
  stem_latex: string;
  marks: number | null;
  negative_marks: number | null;
  difficulty: "easy" | "medium" | "hard" | null;
  correct_option: string | null;
  correct_value: number | null;
  value_tolerance: number | null;
  solution_latex: string | null;
  solution_status: string;
  year: number | null;
  shift: number | null;
  exam_date: string | null;
  session_label: string | null;
};

export type QuestionOption = {
  label: string;
  latex: string | null;
  image_url: string | null;
};

export type QuestionAsset = {
  role: string;
  url: string;
  alt: string | null;
  position: number;
};

export type QuestionDetail = QuestionRow & {
  options: QuestionOption[];
  assets: QuestionAsset[];
  chapter_name?: string | null;
  bookmarked?: boolean;
};
