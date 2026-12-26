import { customIdsSchema, customQuestions, publicQuestion } from "@/lib/custom";
import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";

/** The questions of a custom test, without answers. */
export async function POST(req: Request) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const body = (await readJson(req).catch(() => null)) as { ids?: unknown } | null;
  const ids = customIdsSchema.safeParse(body?.ids);
  if (!ids.success) return jsonError("Invalid request", 400);
  try {
    const { passages, questions } = await customQuestions(ids.data);
    if (!questions.length) return jsonError("These questions were not found", 404);
    return json({ passages, questions: questions.map(publicQuestion) });
  } catch (err) {
    console.error("custom/questions", err);
    return jsonError("Could not load the questions", 500);
  }
}
