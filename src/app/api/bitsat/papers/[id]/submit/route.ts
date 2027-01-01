import { TEST_BYTES, json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { bitsatPack } from "@/lib/bitsat";
import { markCustom } from "@/lib/custom";
import { countAnswers } from "@/lib/question-stats";

/** Test mode: mark the whole paper. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const body = (await readJson(req, TEST_BYTES).catch(() => null)) as { responses?: Record<string, unknown> } | null;
  try {
    const pack = await bitsatPack(id);
    if (!pack) return jsonError("Paper not found", 404);
    const result = markCustom(pack.questions, body?.responses);
    countAnswers(Object.entries(result.results).map(([q, r]) => ({ id: q, outcome: r.outcome })), body);
    return json({ result });
  } catch (err) {
    console.error("bitsat/submit", err);
    return jsonError("Could not mark this test", 500);
  }
}
