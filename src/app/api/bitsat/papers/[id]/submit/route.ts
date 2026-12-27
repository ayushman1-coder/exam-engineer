import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { bitsatPack } from "@/lib/bitsat";
import { markCustom } from "@/lib/custom";

/** Test mode: mark the whole paper. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const body = (await readJson(req).catch(() => null)) as { responses?: Record<string, unknown> } | null;
  try {
    const pack = await bitsatPack(id);
    if (!pack) return jsonError("Paper not found", 404);
    return json({ result: markCustom(pack.questions, body?.responses) });
  } catch (err) {
    console.error("bitsat/submit", err);
    return jsonError("Could not mark this test", 500);
  }
}
