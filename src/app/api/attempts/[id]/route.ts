import {
  getOwnedAttempt,
  listAttemptQuestions,
  publicAttempt,
} from "@/lib/attempts";
import {
  catalogAttemptPayload,
  readCatalogAttempt,
  type CatalogAttemptState,
} from "@/lib/catalog-attempts";
import { databaseReady } from "@/lib/db";
import { GuestQuotaError, clientKeyFromRequest, getOptionalGuestId, getOrCreateGuestId } from "@/lib/guest";
import { STATE_BYTES, json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { getQuestionsByIds } from "@/lib/questions";

async function dbPayload(id: string, guestId: string) {
  const attempt = await getOwnedAttempt(id, guestId);
  if (!attempt) return null;

  const attemptFullyRevealed =
    attempt.status === "submitted" || attempt.status === "expired";

  const attemptQuestions = await listAttemptQuestions(attempt.id);
  const questions = await getQuestionsByIds(attempt.question_ids, {
    includeAnswers: true,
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

  return {
    attempt: {
      ...pub,
      marks_obtained: revealSummary ? attempt.marks_obtained : null,
      accuracy: revealSummary ? attempt.accuracy : null,
      correct_count: revealSummary ? attempt.correct_count : null,
      incorrect_count: revealSummary ? attempt.incorrect_count : null,
    },
    items,
    answersRevealed: revealSummary,
  };
}

async function catalogResponse(id: string, guestId: string, state: CatalogAttemptState | null) {
  const found = readCatalogAttempt(id, guestId, state);
  if (!found) return jsonError("Attempt not found", 404);
  return json(await catalogAttemptPayload(found));
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const guestId = await getOptionalGuestId();
  if (!guestId) return jsonError("No guest session", 401);
  if (await databaseReady()) {
    try {
      const payload = await dbPayload(id, guestId);
      if (payload) return json(payload);
    } catch (err) {
      console.error("attempts/id", err);
    }
  }
  return catalogResponse(id, guestId, null);
}

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const forbidden = requireSameOrigin(req);
  if (forbidden) return forbidden;
  const { id } = await ctx.params;
  let state: CatalogAttemptState | null = null;
  try {
    const body = (await readJson(req, STATE_BYTES)) as { state?: CatalogAttemptState };
    state = body?.state ?? null;
  } catch {
    state = null;
  }
  let guestId: string | null;
  try {
    // An attempt restored on a new device arrives before that device has a session.
    guestId = state ? await getOrCreateGuestId({ clientKey: clientKeyFromRequest(req) }) : await getOptionalGuestId();
  } catch (err) {
    if (err instanceof GuestQuotaError) return jsonError(err.message, err.status);
    throw err;
  }
  if (!guestId) return jsonError("No guest session", 401);
  if (await databaseReady()) {
    try {
      const payload = await dbPayload(id, guestId);
      if (payload) return json(payload);
    } catch (err) {
      console.error("attempts/id", err);
    }
  }
  return catalogResponse(id, guestId, state);
}
