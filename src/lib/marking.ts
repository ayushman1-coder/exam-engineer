import type { QuestionType } from "./types";

export function gradeAnswer(input: {
  type: QuestionType;
  selectedOption?: string | null;
  numericalValue?: number | null;
  correctOption?: string | null;
  correctValue?: number | null;
  tolerance?: number | null;
  marks?: number | null;
  negativeMarks?: number | null;
}): { isCorrect: boolean | null; marksAwarded: number; attempted: boolean } {
  const marks = Number(input.marks ?? 4);
  const neg = Number(input.negativeMarks ?? (input.type === "numerical" ? 0 : 1));

  if (input.type === "numerical") {
    if (input.numericalValue == null || Number.isNaN(Number(input.numericalValue))) {
      return { isCorrect: null, marksAwarded: 0, attempted: false };
    }
    if (input.correctValue == null) {
      return { isCorrect: null, marksAwarded: 0, attempted: true };
    }
    const tol = Number(input.tolerance ?? 0);
    const ok = Math.abs(Number(input.numericalValue) - Number(input.correctValue)) <= tol;
    return { isCorrect: ok, marksAwarded: ok ? marks : -neg, attempted: true };
  }

  const selected = (input.selectedOption || "").trim().toUpperCase();
  if (!selected) return { isCorrect: null, marksAwarded: 0, attempted: false };
  const correct = (input.correctOption || "").trim().toUpperCase();
  if (!correct) return { isCorrect: null, marksAwarded: 0, attempted: true };
  // A key such as "A,B" means that two printed options carry the same right answer.
  const ok = correct.split(",").some((label) => label.trim() === selected);
  return { isCorrect: ok, marksAwarded: ok ? marks : -neg, attempted: true };
}
