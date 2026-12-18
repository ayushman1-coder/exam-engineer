import {
  AttemptError,
  getOwnedAttempt,
  publicAttempt,
  submitAttempt,
} from "@/lib/attempts";
import { getOptionalGuestId } from "@/lib/guest";
import { json, jsonError, requireSameOrigin } from "@/lib/http";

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

  try {
    const result = await submitAttempt(attempt);
    return json({
      ok: true,
      attempt: publicAttempt(result.attempt),
      summary: {
        correctCount: result.correctCount,
        incorrectCount: result.incorrectCount,
        unattemptedCount: result.unattemptedCount,
        marksObtained: result.marksObtained,
        totalMarks: result.totalMarks,
        accuracy: result.accuracy,
      },
    });
  } catch (err) {
    if (err instanceof AttemptError) {
      return jsonError(err.message, err.status);
    }
    throw err;
  }
}
