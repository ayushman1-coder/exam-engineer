import { z } from "zod";
import {
  AttemptError,
  getOwnedAttempt,
  saveAttemptAnswer,
} from "@/lib/attempts";
import { getOptionalGuestId } from "@/lib/guest";
import { json, jsonError, requireSameOrigin } from "@/lib/http";

const schema = z.object({
  questionId: z.string().min(1),
  selectedOption: z.string().nullable().optional(),
  numericalValue: z.number().nullable().optional(),
  markedForReview: z.boolean().optional(),
  activeSecondsDelta: z.number().min(0).max(3600).optional(),
});

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const forbidden = requireSameOrigin(req);
  if (forbidden) return forbidden;

  const { id } = await ctx.params;
  const guestId = await getOptionalGuestId();
  if (!guestId) return jsonError("No guest session", 401);
  const attempt = await getOwnedAttempt(id, guestId);
  if (!attempt) return jsonError("Attempt not found", 404);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid request", 400, { details: parsed.error.flatten() });
  }

  try {
    const result = await saveAttemptAnswer(attempt, parsed.data);
    const aq = result.attemptQuestion;
    const answered =
      result.graded ||
      (aq.selected_option != null && aq.selected_option !== "") ||
      aq.numerical_value != null;
    // Practice: show key/solution only after the visitor actually answers.
    const reveal = attempt.mode === "practice" && answered;
    let correctOption: string | null = null;
    let correctValue: number | null = null;
    let solutionLatex: string | null = null;
    if (reveal) {
      const { sqlOne } = await import("@/lib/db");
      const q = await sqlOne<{
        correct_option: string | null;
        correct_value: number | null;
        solution_latex: string | null;
      }>(
        `select correct_option, correct_value, solution_latex from questions where id=$1`,
        [parsed.data.questionId],
      );
      correctOption = q?.correct_option ?? null;
      correctValue = q?.correct_value ?? null;
      solutionLatex = q?.solution_latex ?? null;
    }
    return json({
      ok: true,
      response: {
        questionId: parsed.data.questionId,
        selectedOption: aq.selected_option,
        numericalValue: aq.numerical_value,
        status: aq.status,
        activeSeconds: aq.active_seconds,
        isCorrect: reveal ? result.isCorrect : null,
        marksAwarded: reveal ? result.marksAwarded : null,
        graded: reveal ? result.graded : false,
        correctOption: reveal ? correctOption : null,
        correctValue: reveal ? correctValue : null,
        solutionLatex: reveal ? solutionLatex : null,
      },
    });
  } catch (err) {
    if (err instanceof AttemptError) {
      return jsonError(err.message, err.status);
    }
    throw err;
  }
}
