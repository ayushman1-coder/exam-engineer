import { z } from "zod";
import { databaseReady, sql, sqlOne } from "@/lib/db";
import {
  GuestQuotaError,
  clientKeyFromRequest,
  getOptionalGuestId,
  getOrCreateGuestId,
} from "@/lib/guest";
import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";
import { getQuestionsByIds } from "@/lib/questions";

export async function GET() {
  const guestId = await getOptionalGuestId();
  // Without a database, bookmarks live only in the browser.
  if (!guestId || !(await databaseReady())) return json({ bookmarks: [] });
  const rows = await sql<{ question_id: string; created_at: string }>(
    `select question_id, created_at::text from bookmarks where guest_id=$1 order by created_at desc`,
    [guestId],
  );
  const questions = await getQuestionsByIds(
    rows.map((r) => r.question_id),
    { guestId, includeAnswers: false },
  );
  return json({ bookmarks: questions });
}

export async function POST(req: Request) {
  const bad = requireSameOrigin(req);
  if (bad) return bad;
  if (!(await databaseReady())) return json({ ok: true, savedOnServer: false });
  let guestId: string;
  try {
    guestId = await getOrCreateGuestId({ clientKey: clientKeyFromRequest(req) });
  } catch (err) {
    if (err instanceof GuestQuotaError) return jsonError(err.message, err.status);
    return jsonError("Could not start guest session", 500);
  }
  let body: unknown;
  try {
    body = await readJson(req);
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  const parsed = z.object({ questionId: z.string().min(1).max(160) }).safeParse(body);
  if (!parsed.success) return jsonError("Invalid body", 400);
  const exists = await sqlOne<{ id: string }>(
    `select id from questions where id=$1`,
    [parsed.data.questionId],
  );
  if (!exists) return jsonError("Question not found", 404);
  await sql(
    `insert into bookmarks (guest_id, question_id) values ($1,$2) on conflict do nothing`,
    [guestId, parsed.data.questionId],
  );
  return json({ ok: true, bookmarked: true, questionId: parsed.data.questionId });
}

export async function DELETE(req: Request) {
  const bad = requireSameOrigin(req);
  if (bad) return bad;
  if (!(await databaseReady())) return json({ ok: true, savedOnServer: false });
  const guestId = await getOptionalGuestId();
  if (!guestId) return jsonError("No guest session", 401);
  let body: unknown;
  try {
    body = await readJson(req);
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  const parsed = z.object({ questionId: z.string().min(1).max(160) }).safeParse(body);
  if (!parsed.success) return jsonError("Invalid body", 400);
  await sql(`delete from bookmarks where guest_id=$1 and question_id=$2`, [
    guestId,
    parsed.data.questionId,
  ]);
  return json({ ok: true, bookmarked: false, questionId: parsed.data.questionId });
}
