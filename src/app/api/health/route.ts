import { connection } from "next/server";
import { json } from "@/lib/http";
import { sql } from "@/lib/db";

export async function GET() {
  await connection();
  try {
    await sql(`select 1 as ok`);
    return json({ ok: true });
  } catch {
    return json({ ok: false }, { status: 503 });
  }
}
