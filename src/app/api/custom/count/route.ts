import { countCustom, customFilterSchema } from "@/lib/custom";
import { json, jsonError } from "@/lib/http";

/** How many questions of each exam match. */
export async function POST(req: Request) {
  const parsed = customFilterSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return jsonError("Invalid request", 400);
  try {
    return json({ available: await countCustom(parsed.data) });
  } catch (err) {
    console.error("custom/count", err);
    return jsonError("Could not count the questions", 500);
  }
}
