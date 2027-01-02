import { cleanAdvancedResponse, gradeAdvanced } from "@/lib/advanced-marking";
import { customIdsSchema, customQuestions } from "@/lib/custom";
import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { countAnswers } from "@/lib/question-stats";

/** Practice mode: check one answer and return its solution. */
export async function POST(req: Request) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const body = (await readJson(req).catch(() => null)) as { questionId?: unknown; response?: unknown } | null;
  const ids = customIdsSchema.safeParse([body?.questionId]);
  if (!ids.success) return jsonError("Invalid request", 400);
  try {
    const question = (await customQuestions(ids.data)).questions[0];
    if (!question) return jsonError("Question not found", 404);
    const result = gradeAdvanced(question, cleanAdvancedResponse(body?.response));
    countAnswers([{ id: question.id, outcome: result.outcome }], body);
    return json({ result });
  } catch (err) {
    console.error("custom/check", err);
    return jsonError("Could not check this answer", 500);
  }
}
