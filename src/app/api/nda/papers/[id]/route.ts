import { connection } from "next/server";
import { ndaPack } from "@/lib/nda";
import { json, jsonError } from "@/lib/http";
import { publicPracticePaper } from "@/lib/practice-papers";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  try {
    const pack = await ndaPack(id);
    if (!pack) return jsonError("Paper not found", 404);
    return json({ paper: publicPracticePaper(pack) });
  } catch (err) {
    console.error("nda/papers/id", err);
    return jsonError("Could not load this paper", 500);
  }
}
