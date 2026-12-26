import { customIdsSchema, customQuestions, markCustom } from "@/lib/custom";
import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";

/** Test mode: mark the whole test. */
export async function POST(req: Request) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const body = (await readJson(req).catch(() => null)) as { ids?: unknown; responses?: Record<string, unknown> } | null;
  const ids = customIdsSchema.safeParse(body?.ids);
  if (!ids.success) return jsonError("Invalid request", 400);
  try {
    const { questions } = await customQuestions(ids.data);
    return json({ result: markCustom(questions, body?.responses) });
  } catch (err) {
    console.error("custom/submit", err);
    return jsonError("Could not mark this test", 500);
  }
}
