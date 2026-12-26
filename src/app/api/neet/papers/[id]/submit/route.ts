import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { markNeetTest, neetPack } from "@/lib/neet";

/** Test mode: mark the whole paper. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const body = (await readJson(req).catch(() => null)) as { responses?: Record<string, unknown> } | null;
  try {
    const pack = await neetPack(id);
    if (!pack) return jsonError("Paper not found", 404);
    return json({ result: markNeetTest(pack, body?.responses) });
  } catch (err) {
    console.error("neet/submit", err);
    return jsonError("Could not mark this test", 500);
  }
}
