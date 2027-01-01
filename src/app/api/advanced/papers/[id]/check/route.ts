import { advancedPack } from "@/lib/advanced";
import { cleanAdvancedResponse, gradeAdvanced } from "@/lib/advanced-marking";
import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { countAnswers } from "@/lib/question-stats";

/** Practice mode: check one answer and return its solution. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  const body = (await readJson(req).catch(() => null)) as { questionId?: unknown; response?: unknown } | null;
  try {
    const pack = await advancedPack(id);
    if (!pack) return jsonError("Paper not found", 404);
    const question = pack.questions.find((q) => q.id === body?.questionId);
    if (!question) return jsonError("Question not found", 404);
    const result = gradeAdvanced(question, cleanAdvancedResponse(body?.response));
    countAnswers([{ id: question.id, outcome: result.outcome }], body);
    return json({ result });
  } catch (err) {
    console.error("advanced/check", err);
    return jsonError("Could not check this answer", 500);
  }
}
