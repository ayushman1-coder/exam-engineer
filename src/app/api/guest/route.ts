import { forgetGuest } from "@/lib/guest";
import { json, requireSameOrigin } from "@/lib/http";

/** Delete the visitor's session, with everything the server keeps for it. */
export async function DELETE(req: Request) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  await forgetGuest();
  return json({ ok: true });
}
