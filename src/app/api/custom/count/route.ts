import { countCustom, customFilterSchema } from "@/lib/custom";
import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";

/** How many questions of each exam match. */
export async function POST(req: Request) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const parsed = customFilterSchema.safeParse(await readJson(req).catch(() => null));
  if (!parsed.success) return jsonError("Invalid request", 400);
  try {
    return json({ available: await countCustom(parsed.data) });
  } catch (err) {
    console.error("custom/count", err);
    return jsonError("Could not count the questions", 500);
  }
}
