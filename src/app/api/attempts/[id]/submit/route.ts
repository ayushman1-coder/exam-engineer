import {
  AttemptError,
  getOwnedAttempt,
  publicAttempt,
  submitAttempt,
} from "@/lib/attempts";
import {
  readCatalogAttempt,
  submitCatalogAttempt,
  type CatalogAttemptState,
} from "@/lib/catalog-attempts";
import { databaseReady } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { STATE_BYTES, json, jsonError, readJson, requireSameOrigin } from "@/lib/http";

export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const forbidden = requireSameOrigin(req);
  if (forbidden) return forbidden;

  const { id } = await ctx.params;
  const guestId = await getOptionalGuestId();
  if (!guestId) return jsonError("No guest session", 401);
  let incoming: CatalogAttemptState | null = null;
  try {
    const body = (await readJson(req, STATE_BYTES)) as { state?: CatalogAttemptState };
    incoming = body?.state ?? null;
  } catch {
    incoming = null;
  }

  const dbUp = await databaseReady();
  const attempt = dbUp ? await getOwnedAttempt(id, guestId).catch(() => null) : null;
  if (!attempt) {
    const state = readCatalogAttempt(id, guestId, incoming);
    if (!state) return jsonError("Attempt not found", 404);
    try {
      return json(await submitCatalogAttempt(state));
    } catch (err) {
      if (err instanceof AttemptError) return jsonError(err.message, err.status);
      throw err;
    }
  }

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
