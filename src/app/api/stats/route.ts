import { z } from "zod";
import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { readStats } from "@/lib/question-stats";

const schema = z.object({ ids: z.array(z.string().min(1).max(160)).min(1).max(500) });

/** How other visitors did on these questions. It tells nothing about the answers themselves. */
export async function POST(req: Request) {
  const denied = requireSameOrigin(req);
  if (denied) return denied;
  const body = schema.safeParse(await readJson(req, 128 * 1024).catch(() => null));
  if (!body.success) return jsonError("Invalid request", 400);
  try {
    return json(await readStats(body.data.ids));
  } catch (err) {
    console.error("stats", err);
    return jsonError("Could not load the statistics", 500);
  }
}
