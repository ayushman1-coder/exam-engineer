import { z } from "zod";
import {
  AttemptError,
  getOwnedAttempt,
  recordNavigation,
} from "@/lib/attempts";
import { getOptionalGuestId } from "@/lib/guest";
import { json, jsonError, requireSameOrigin } from "@/lib/http";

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
    await recordNavigation(attempt, parsed.data);
    return json({ ok: true });
  } catch (err) {
    if (err instanceof AttemptError) {
      return jsonError(err.message, err.status);
    }
    throw err;
  }
}
