import { connection } from "next/server";
import { bitsatChapter } from "@/lib/bitsat";
import { json, jsonError } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await ctx.params;
  try {
    const chapter = await bitsatChapter(id);
    if (!chapter) return jsonError("Chapter not found", 404);
    return json({ chapter });
  } catch (err) {
    console.error("bitsat/chapters/id", err);
    return jsonError("Could not load this chapter", 500);
  }
}
