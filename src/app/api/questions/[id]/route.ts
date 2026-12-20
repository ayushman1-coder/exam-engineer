import {
  getOwnedAttempt,
  mayRevealQuestionAnswer,
} from "@/lib/attempts";
import { catalogQuestionById, stripCatalogAnswers } from "@/lib/catalog";
import { databaseReady, sqlOne } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { boolParam, json, jsonError } from "@/lib/http";
import { getQuestionsByIds } from "@/lib/questions";

async function catalogQuestionResponse(id: string, includeAnswers: boolean) {
  const question = await catalogQuestionById(id);
  if (!question) return jsonError("Question not found", 404);
  return json({
    question: stripCatalogAnswers(question, includeAnswers),
    answersRevealed: includeAnswers,
  });
}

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
  if (wantReveal && guestId && (await databaseReady())) {
    if (attemptId) {
      const attempt = await getOwnedAttempt(attemptId, guestId).catch(() => null);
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
      ).catch(() => null);
      if (owned) includeAnswers = true;
    }
  }

  if (!(await databaseReady())) {
    try {
      return await catalogQuestionResponse(id, false);
    } catch (err) {
      console.error("questions/id catalog", err);
      return jsonError("Question is unavailable", 503);
    }
  }

  try {
    const questions = await getQuestionsByIds([id], {
      includeAnswers,
      guestId: guestId ?? undefined,
    });
    const question = questions[0];
    if (!question) return jsonError("Question not found", 404);

    return json({ question, answersRevealed: includeAnswers });
  } catch (err) {
    console.error("questions/id", err);
    return catalogQuestionResponse(id, false);
  }
}
