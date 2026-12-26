import { nanoid } from "nanoid";
import { z } from "zod";
import { databaseReady, sql, sqlOne } from "@/lib/db";
import {
  GuestQuotaError,
  assertGuestWriteAllowed,
  clientKeyFromRequest,
  getOptionalGuestId,
  requireGuestId,
} from "@/lib/guest";
import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";

const schema = z.object({
  questionId: z.string().min(1).max(160),
  category: z.string().min(1).max(80),
  details: z.string().max(4000).optional().nullable(),
});

/** List reports filed by the current guest only — never other guests' data. */
export async function GET(req: Request) {
  const guestId = await getOptionalGuestId();
  if (!guestId || !(await databaseReady())) return json({ reports: [] });

  const sp = new URL(req.url).searchParams;
  const status = sp.get("status")?.trim() || "open";
  const limit = Math.min(Math.max(Number(sp.get("limit") ?? 100) || 100, 1), 100);
  const offset = Math.max(Number(sp.get("offset") ?? 0) || 0, 0);

  const params: unknown[] = [guestId];
  let statusClause = "where qr.guest_id = $1";
  if (status !== "all") {
    params.push(status);
    statusClause += ` and qr.status = $${params.length}`;
  }
  params.push(limit);
  const limIdx = params.length;
  params.push(offset);
  const offIdx = params.length;

  const rows = await sql<{
    id: string;
    question_id: string;
    category: string;
    details: string | null;
    status: string;
    created_at: string;
    subject_id: string | null;
    chapter_name: string | null;
    year: number | null;
  }>(
    `select qr.id, qr.question_id, qr.category, qr.details, qr.status,
            qr.created_at::text as created_at,
            q.subject_id, c.name as chapter_name, q.year
     from question_reports qr
     left join questions q on q.id = qr.question_id
     left join chapters c on c.id = q.chapter_id
     ${statusClause}
     order by qr.created_at desc
     limit $${limIdx} offset $${offIdx}`,
    params,
  );

  return json({
    reports: rows.map((r) => ({
      id: r.id,
      questionId: r.question_id,
      category: r.category,
      details: r.details,
      status: r.status,
      createdAt: r.created_at,
      subjectId: r.subject_id,
      chapterName: r.chapter_name,
      year: r.year,
    })),
  });
}

export async function POST(req: Request) {
  const forbidden = requireSameOrigin(req);
  if (forbidden) return forbidden;

  if (!(await databaseReady())) return jsonError("Reports are not available right now", 503);
  const clientKey = clientKeyFromRequest(req);
  let guestId: string;
  try {
    guestId = await requireGuestId({ clientKey });
    await assertGuestWriteAllowed(guestId, "report");
  } catch (err) {
    if (err instanceof GuestQuotaError) return jsonError(err.message, err.status);
    throw err;
  }
  let body: unknown;
  try {
    body = await readJson(req);
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid request", 400, { details: parsed.error.flatten() });
  }

  const q = await sqlOne<{ id: string }>(
    `select id from questions where id=$1`,
    [parsed.data.questionId],
  );
  if (!q) return jsonError("Question not found", 404);

  const id = nanoid(21);
  await sql(
    `insert into question_reports (id, guest_id, question_id, category, details, status)
     values ($1,$2,$3,$4,$5,'open')`,
    [
      id,
      guestId,
      parsed.data.questionId,
      parsed.data.category,
      parsed.data.details ?? null,
    ],
  );

  return json({ ok: true, id }, { status: 201 });
}
