import {
  GuestQuotaError,
  assertSameOrigin,
  clientKeyFromRequest,
  getOptionalGuestId,
  getOrCreateGuestId,
} from "@/lib/guest";
import { json, jsonError } from "@/lib/http";

/** Peek at existing guest cookie — never inserts. Cookie is enough; do not echo the id. */
export async function GET() {
  const id = await getOptionalGuestId();
  return json({ hasGuest: Boolean(id) });
}

/** Create a guest session (same-origin only, rate-limited). Cookie only — never echo the id. */
export async function POST(req: Request) {
  if (!assertSameOrigin(req)) {
    return jsonError("Forbidden", 403);
  }
  try {
    await getOrCreateGuestId({ clientKey: clientKeyFromRequest(req) });
    return json({ ok: true, hasGuest: true });
  } catch (err) {
    if (err instanceof GuestQuotaError) {
      return jsonError(err.message, err.status);
    }
    return jsonError("Could not start guest session", 500);
  }
}
