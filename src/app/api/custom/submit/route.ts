import { customIdsSchema, customQuestions, markCustom } from "@/lib/custom";
import { TEST_BYTES, json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { countAnswers } from "@/lib/question-stats";

/** Test mode: mark the whole test. */
export async function POST(req: Request) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const body = (await readJson(req, TEST_BYTES).catch(() => null)) as { ids?: unknown; responses?: Record<string, unknown> } | null;
  const ids = customIdsSchema.safeParse(body?.ids);
  if (!ids.success) return jsonError("Invalid request", 400);
  try {
    const { questions } = await customQuestions(ids.data);
    const result = markCustom(questions, body?.responses);
    countAnswers(Object.entries(result.results).map(([q, r]) => ({ id: q, outcome: r.outcome })), body);
    return json({ result });
  } catch (err) {
    console.error("custom/submit", err);
    return jsonError("Could not mark this test", 500);
  }
}
