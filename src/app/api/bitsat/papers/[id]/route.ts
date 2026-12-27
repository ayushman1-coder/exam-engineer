import { connection } from "next/server";
import { bitsatPack } from "@/lib/bitsat";
import { json, jsonError } from "@/lib/http";
import { publicPracticePaper } from "@/lib/practice-papers";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  try {
    const pack = await bitsatPack(id);
    if (!pack) return jsonError("Paper not found", 404);
    return json({ paper: publicPracticePaper(pack) });
  } catch (err) {
    console.error("bitsat/papers/id", err);
    return jsonError("Could not load this paper", 500);
  }
}
