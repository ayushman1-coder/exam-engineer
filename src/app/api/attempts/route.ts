import { z } from "zod";
import {
  AttemptError,
  createAttempt,
  listAttemptsForGuest,
  publicAttempt,
  publicAttempts,
} from "@/lib/attempts";
import { MAX_CHAPTERS, browserState, catalogAttemptPayload, createCatalogAttempt } from "@/lib/catalog-attempts";
import { databaseReady } from "@/lib/db";
import { filterFromJson } from "@/lib/filters";
import {
  GuestQuotaError,
  assertGuestWriteAllowed,
  clientKeyFromRequest,
  getOptionalGuestId,
  requireGuestId,
} from "@/lib/guest";
import { json, jsonError, readJson, requireSameOrigin } from "@/lib/http";

const createSchema = z.object({
  mode: z.enum(["practice", "test"]),
  sourceType: z.enum(["paper", "chapter", "custom", "revision", "bookmark"]),
  title: z.string().min(1).max(200),
  paperId: z.string().min(1).optional().nullable(),
  filter: z.record(z.string(), z.unknown()).optional(),
  questionIds: z.array(z.string().min(1)).max(500).optional(),
  count: z.number().int().min(1).max(500).optional(),
  durationSeconds: z.number().int().min(0).max(60 * 60 * 12).optional().nullable(),
  order: z.enum(["original", "random", "q_no"]).optional(),
});

export async function GET(req: Request) {
  const guestId = await getOptionalGuestId();
  if (!guestId) return json({ attempts: [] });
  if (!(await databaseReady())) return json({ attempts: [] });
  const sp = new URL(req.url).searchParams;
  const limit = Number(sp.get("limit") ?? 50);
  const offset = Number(sp.get("offset") ?? 0);
  const mode = sp.get("mode");
  const status = sp.get("status");
  const attempts = await listAttemptsForGuest(guestId, {
    limit: Number.isFinite(limit) ? limit : 50,
    offset: Number.isFinite(offset) ? offset : 0,
    mode: mode === "practice" || mode === "test" ? mode : undefined,
    status:
      status === "in_progress" ||
      status === "submitted" ||
      status === "expired" ||
      status === "abandoned"
        ? status
        : undefined,
  });
  return json({ attempts: publicAttempts(attempts) });
}

export async function POST(req: Request) {
  const forbidden = requireSameOrigin(req);
  if (forbidden) return forbidden;

  const clientKey = clientKeyFromRequest(req);
  let guestId: string;
  try {
    guestId = await requireGuestId({ clientKey });
    await assertGuestWriteAllowed(guestId, "attempt");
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

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid request", 400, { details: parsed.error.flatten() });
  }

  const data = parsed.data;
  const filter = filterFromJson(data.filter, guestId);
  if ((filter.chapterIds?.length ?? 0) > MAX_CHAPTERS) return jsonError("Choose fewer chapters", 400);
  try {
    if (!(await databaseReady())) throw new Error("database unavailable");
    const attempt = await createAttempt({
      guestId,
      mode: data.mode,
      sourceType: data.sourceType,
      title: data.title,
      paperId: data.paperId,
      filter,
      questionIds: data.questionIds,
      count: data.count,
      durationSeconds: data.durationSeconds,
      order: data.order,
    });
    return json({ attempt: publicAttempt(attempt) }, { status: 201 });
  } catch (err) {
    if (err instanceof AttemptError) {
      return jsonError(err.message, err.status);
    }
    try {
      const raw = (data.filter || {}) as Record<string, unknown>;
      const state = await createCatalogAttempt({
        guestId,
        mode: data.mode,
        sourceType: data.sourceType,
        title: data.title,
        paperId: data.paperId,
        questionIds: data.questionIds,
        filter: {
          chapterIds: filter.chapterIds,
          years: filter.years,
          subjectIds: filter.subjectIds,
          types: filter.types,
          bookmarked: Boolean(raw.bookmarked),
          onlyIncorrect: Boolean(raw.onlyIncorrect),
          onlyUnattempted: Boolean(raw.onlyUnattempted),
        },
        count: data.count,
        durationSeconds: data.durationSeconds,
        order: data.order,
      });
      const payload = await catalogAttemptPayload(state);
      return json(
        { ...payload, attempt: publicAttempt(state.attempt), state: browserState(state) },
        { status: 201 },
      );
    } catch (catalogErr) {
      if (catalogErr instanceof AttemptError) {
        return jsonError(catalogErr.message, catalogErr.status);
      }
      console.error("attempts catalog", catalogErr);
      return jsonError("Could not start attempt", 500);
    }
  }
}
