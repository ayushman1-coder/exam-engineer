import {
  getOwnedAttempt,
  listAttemptQuestions,
  publicAttempt,
} from "@/lib/attempts";
import { getOptionalGuestId } from "@/lib/guest";
import { json, jsonError } from "@/lib/http";
import { getQuestionsByIds } from "@/lib/questions";

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const guestId = await getOptionalGuestId();
  if (!guestId) return jsonError("No guest session", 401);
  const attempt = await getOwnedAttempt(id, guestId);
  if (!attempt) return jsonError("Attempt not found", 404);

  const attemptFullyRevealed =
    attempt.status === "submitted" || attempt.status === "expired";

  const attemptQuestions = await listAttemptQuestions(attempt.id);
  const questions = await getQuestionsByIds(attempt.question_ids, {
    includeAnswers: true, // strip per-item below
    guestId,
  });

  const aqByQ = new Map(attemptQuestions.map((aq) => [aq.question_id, aq]));

  const items = questions.map((q) => {
    const aq = aqByQ.get(q.id);
    const answered =
      aq != null &&
      (aq.is_correct != null ||
        (aq.selected_option != null && aq.selected_option !== "") ||
        aq.numerical_value != null);
    const revealItem =
      attemptFullyRevealed || (attempt.mode === "practice" && answered);

    const question = revealItem
      ? q
      : {
          ...q,
          correct_option: null,
          correct_value: null,
          solution_latex: null,
        };

    return {
      question,
      response: aq
        ? {
            selectedOption: aq.selected_option,
            numericalValue: aq.numerical_value,
            status: aq.status,
            activeSeconds: aq.active_seconds,
            answeredAt: aq.answered_at,
            position: aq.position,
            isCorrect: revealItem ? aq.is_correct : null,
            marksAwarded: revealItem ? aq.marks_awarded : null,
          }
        : null,
    };
  });

  const revealSummary = attemptFullyRevealed;
  const pub = publicAttempt(attempt);

  return json({
    attempt: {
      ...pub,
      marks_obtained: revealSummary ? attempt.marks_obtained : null,
      accuracy: revealSummary ? attempt.accuracy : null,
      correct_count: revealSummary ? attempt.correct_count : null,
      incorrect_count: revealSummary ? attempt.incorrect_count : null,
    },
    items,
    answersRevealed: revealSummary,
  });
}
