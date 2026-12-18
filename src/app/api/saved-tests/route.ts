import { nanoid } from "nanoid";
import { z } from "zod";
import { sql } from "@/lib/db";
import {
  GuestQuotaError,
  assertGuestWriteAllowed,
  clientKeyFromRequest,
  getOptionalGuestId,
  requireGuestId,
} from "@/lib/guest";
import { json, jsonError, requireSameOrigin } from "@/lib/http";

const createSchema = z.object({
  name: z.string().min(1).max(200),
  filter: z.record(z.string(), z.unknown()).optional(),
  questionCount: z.number().int().min(1).max(500).optional().nullable(),
  durationSeconds: z.number().int().min(0).max(60 * 60 * 12).optional().nullable(),
  mode: z.enum(["practice", "test"]).optional(),
  orderMode: z.enum(["original", "random"]).optional(),
});

export async function GET() {
  const guestId = await getOptionalGuestId();
  if (!guestId) return json({ savedTests: [] });
  const rows = await sql<{
    id: string;
    name: string;
    filter_json: unknown;
    question_count: number | null;
    duration_seconds: number | null;
    mode: string;
    order_mode: string;
    created_at: string;
    updated_at: string;
  }>(
    `select id, name, filter_json, question_count, duration_seconds, mode, order_mode,
            created_at::text as created_at, updated_at::text as updated_at
     from saved_custom_tests
     where guest_id = $1
     order by updated_at desc`,
    [guestId],
  );
  return json({ savedTests: rows });
}

export async function POST(req: Request) {
  const forbidden = requireSameOrigin(req);
  if (forbidden) return forbidden;

  const clientKey = clientKeyFromRequest(req);
  let guestId: string;
  try {
    guestId = await requireGuestId({ clientKey });
    await assertGuestWriteAllowed(guestId, "saved_test", clientKey);
  } catch (err) {
    if (err instanceof GuestQuotaError) return jsonError(err.message, err.status);
    throw err;
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON body", 400);
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid request", 400, { details: parsed.error.flatten() });
  }

  const id = nanoid(21);
  const data = parsed.data;
  await sql(
    `insert into saved_custom_tests (
       id, guest_id, name, filter_json, question_count, duration_seconds, mode, order_mode
     ) values ($1,$2,$3,$4::jsonb,$5,$6,$7,$8)`,
    [
      id,
      guestId,
      data.name,
      JSON.stringify(data.filter ?? {}),
      data.questionCount ?? null,
      data.durationSeconds ?? null,
      data.mode ?? "test",
      data.orderMode ?? "random",
    ],
  );

  return json({ ok: true, id }, { status: 201 });
}
