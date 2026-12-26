import { z } from "zod";
import { customCountsSchema, customFilterSchema, pickCustom } from "@/lib/custom";
import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";

const schema = z.object({ filters: customFilterSchema, counts: customCountsSchema });

/** Pick the questions of a new custom test. The browser keeps the list. */
export async function POST(req: Request) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const parsed = schema.safeParse(await readJson(req).catch(() => null));
  if (!parsed.success) return jsonError("Invalid request", 400);
  try {
    const ids = await pickCustom(parsed.data.filters, parsed.data.counts);
    if (!ids) return jsonError("Not enough questions match. Ask for fewer, or choose more years or chapters.", 400);
    return json({ ids }, { status: 201 });
  } catch (err) {
    console.error("custom", err);
    return jsonError("Could not make this test. Please try again.", 500);
  }
}
