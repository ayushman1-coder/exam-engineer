import { connection } from "next/server";
import { catalogIndex } from "@/lib/catalog";
import { json } from "@/lib/http";
import { databaseReady } from "@/lib/db";

export async function GET() {
  await connection();
  const database = await databaseReady();
  if (database) return json({ ok: true, database: true });
  const catalog = catalogIndex();
  if (catalog.papers.length && catalog.chapters.length) {
    return json({ ok: true, database: false, catalog: true });
  }
  return json({ ok: false }, { status: 503 });
}
