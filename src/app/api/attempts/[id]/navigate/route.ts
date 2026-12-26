import { z } from "zod";
import {
  AttemptError,
  getOwnedAttempt,
  recordNavigation,
} from "@/lib/attempts";
import {
  browserState,
  navigateCatalogAttempt,
  readCatalogAttempt,
  type CatalogAttemptState,
} from "@/lib/catalog-attempts";
import { databaseReady } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { STATE_BYTES, json, jsonError, readJson, requireSameOrigin } from "@/lib/http";

const schema = z.object({
  previousQuestionId: z.string().min(1).nullable().optional(),
  nextQuestionId: z.string().min(1).nullable().optional(),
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
  let body: unknown;
  try {
    body = await readJson(req, STATE_BYTES);
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid request", 400, { details: parsed.error.flatten() });
  }

  const dbUp = await databaseReady();
  const attempt = dbUp ? await getOwnedAttempt(id, guestId).catch(() => null) : null;
  if (!attempt) {
    const incoming = (body as { state?: CatalogAttemptState }).state ?? null;
    const state = readCatalogAttempt(id, guestId, incoming);
    if (!state) return jsonError("Attempt not found", 404);
    navigateCatalogAttempt(state, parsed.data);
    return json({ ok: true, state: browserState(state) });
  }

  try {
    await recordNavigation(attempt, parsed.data);
    return json({ ok: true });
  } catch (err) {
    if (err instanceof AttemptError) {
      return jsonError(err.message, err.status);
    }
    throw err;
  }
}
