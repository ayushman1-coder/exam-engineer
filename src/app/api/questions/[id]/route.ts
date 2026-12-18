import {
  getOwnedAttempt,
  mayRevealQuestionAnswer,
} from "@/lib/attempts";
import { getOptionalGuestId } from "@/lib/guest";
import { boolParam, json, jsonError } from "@/lib/http";
import { getQuestionsByIds } from "@/lib/questions";
import { sqlOne } from "@/lib/db";

export async function GET(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const guestId = await getOptionalGuestId();
  const sp = new URL(req.url).searchParams;
  const wantReveal = boolParam(sp.get("reveal"));
  const attemptId = sp.get("attemptId")?.trim();

  let includeAnswers = false;
  if (wantReveal && guestId) {
    if (attemptId) {
      const attempt = await getOwnedAttempt(attemptId, guestId);
      if (attempt && (await mayRevealQuestionAnswer(attempt, id))) {
        includeAnswers = true;
      }
    } else {
      // Only after a submitted/expired owned attempt that includes this question.
      const owned = await sqlOne<{ id: string }>(
        `select ta.id
         from test_attempts ta
         where ta.guest_id = $1
           and ta.status in ('submitted','expired')
           and $2 = any(ta.question_ids)
         order by ta.submitted_at desc nulls last
         limit 1`,
        [guestId, id],
      );
      if (owned) includeAnswers = true;
    }
  }

  const questions = await getQuestionsByIds([id], {
    includeAnswers,
    guestId: guestId ?? undefined,
  });
  const question = questions[0];
  if (!question) return jsonError("Question not found", 404);

  return json({ question, answersRevealed: includeAnswers });
}
