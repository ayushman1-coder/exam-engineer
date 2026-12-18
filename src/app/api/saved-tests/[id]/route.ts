import { sql, sqlOne } from "@/lib/db";
import { getOptionalGuestId } from "@/lib/guest";
import { json, jsonError, requireSameOrigin } from "@/lib/http";

export async function DELETE(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const forbidden = requireSameOrigin(req);
  if (forbidden) return forbidden;

  const { id } = await ctx.params;
  const guestId = await getOptionalGuestId();
  if (!guestId) return jsonError("No guest session", 401);

  const existing = await sqlOne<{ id: string }>(
    `select id from saved_custom_tests where id=$1 and guest_id=$2`,
    [id, guestId],
  );
  if (!existing) return jsonError("Saved test not found", 404);

  await sql(`delete from saved_custom_tests where id=$1 and guest_id=$2`, [
    id,
    guestId,
  ]);
  return json({ ok: true, id });
}
