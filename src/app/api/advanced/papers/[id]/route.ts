import { connection } from "next/server";
import { advancedPack, publicAdvancedPaper } from "@/lib/advanced";
import { json, jsonError } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  try {
    const pack = await advancedPack(id);
    if (!pack) return jsonError("Paper not found", 404);
    return json({ paper: publicAdvancedPaper(pack) });
  } catch (err) {
    console.error("advanced/papers/id", err);
    return jsonError("Could not load this paper", 500);
  }
}
