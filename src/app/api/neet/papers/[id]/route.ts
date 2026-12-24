import { connection } from "next/server";
import { json, jsonError } from "@/lib/http";
import { neetPack, publicNeetPaper } from "@/lib/neet";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  try {
    const pack = await neetPack(id);
    if (!pack) return jsonError("Paper not found", 404);
    return json({ paper: publicNeetPaper(pack) });
  } catch (err) {
    console.error("neet/papers/id", err);
    return jsonError("Could not load this paper", 500);
  }
}
