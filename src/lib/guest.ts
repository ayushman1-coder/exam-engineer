import { cookies } from "next/headers";
import { nanoid } from "nanoid";
import { databaseReady, sql, sqlOne } from "./db";

export const GUEST_COOKIE = "pyq_guest_id";

/**
 * Unlimited practice is opt-in via App Secret PYQ_TESTING_MODE.
 * Unset / empty → caps stay ON (safe default for public deploy).
 * Only explicit enable values (1 / true / on / yes) skip caps.
 */
function testingModeOpen(): boolean {
  const raw = process.env.PYQ_TESTING_MODE;
  if (raw == null || !String(raw).trim()) return false;
  const v = String(raw).trim().toLowerCase();
  return v === "1" || v === "true" || v === "on" || v === "yes";
}

const guestCreateBuckets = new Map<string, { count: number; resetAt: number }>();
// High enough for a classroom behind one address.
const GUEST_CREATE_LIMIT = 100;
const GUEST_CREATE_WINDOW_MS = 60_000;

function guestCreateAllowed(key: string): boolean {
  if (testingModeOpen()) return true;
  const now = Date.now();
  const row = guestCreateBuckets.get(key);
  if (!row || row.resetAt <= now) {
    guestCreateBuckets.set(key, { count: 1, resetAt: now + GUEST_CREATE_WINDOW_MS });
    return true;
  }
  if (row.count >= GUEST_CREATE_LIMIT) return false;
  row.count += 1;
  return true;
}

function isGuestId(value: string | undefined | null): value is string {
  return Boolean(value && /^[A-Za-z0-9_-]{8,64}$/.test(value));
}

/** Read existing guest cookie without inserting a row. */
export async function getOptionalGuestId(): Promise<string | null> {
  const jar = await cookies();
  const existing = jar.get(GUEST_COOKIE)?.value?.trim();
  if (!isGuestId(existing)) return null;
  try {
    const row = await sqlOne<{ id: string }>(`select id from guest_users where id=$1`, [existing]);
    if (!row) return null;
    await sql(`update guest_users set last_seen_at=now() where id=$1`, [existing]).catch(() => undefined);
    return existing;
  } catch {
    // Catalog fallback: the cookie is the guest session when Postgres is unavailable.
    return existing;
  }
}

export async function getOrCreateGuestId(opts?: { clientKey?: string }): Promise<string> {
  const existing = await getOptionalGuestId();
  if (existing) return existing;

  const key = opts?.clientKey?.slice(0, 128) || "anon";
  if (!guestCreateAllowed(key)) {
    throw new GuestQuotaError();
  }

  const jar = await cookies();
  const id = nanoid(21);
  try {
    await sql(`insert into guest_users (id) values ($1) on conflict (id) do nothing`, [id]);
  } catch {
    /* cookie-only guest when the question database is unavailable */
  }
  jar.set(GUEST_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
  return id;
}

export class GuestQuotaError extends Error {
  status = 429;
  constructor(message = "Too many guest sessions from this client. Try again shortly.") {
    super(message);
    this.name = "GuestQuotaError";
  }
}

export async function requireGuestId(opts?: { clientKey?: string }): Promise<string> {
  return getOrCreateGuestId(opts);
}

/** Delete the session. The database removes attempts, bookmarks and reports with it. */
export async function forgetGuest(): Promise<void> {
  const jar = await cookies();
  const id = jar.get(GUEST_COOKIE)?.value;
  if (isGuestId(id) && (await databaseReady())) await sql(`delete from guest_users where id=$1`, [id]);
  jar.delete(GUEST_COOKIE);
}

/** Per-guest + per-client caps so anonymous write routes cannot fill the DB. */
export type GuestWriteKind = "report" | "attempt" | "saved_test";

// Finite caps always exist (for public safety). Bind PYQ_TESTING_MODE=1
// as an App Secret when unlimited practice is intentional.
const WRITE_CAPS: Record<
  GuestWriteKind,
  { perDay: number; total: number; perMinute: number }
> = {
  report: { perDay: 200, total: 1000, perMinute: 20 },
  attempt: { perDay: 500, total: 2000, perMinute: 30 },
  saved_test: { perDay: 100, total: 400, perMinute: 20 },
};

const writeMinuteBuckets = new Map<string, { count: number; resetAt: number }>();

function writeMinuteAllowed(key: string, limit: number): boolean {
  const now = Date.now();
  const row = writeMinuteBuckets.get(key);
  if (!row || row.resetAt <= now) {
    writeMinuteBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (row.count >= limit) return false;
  row.count += 1;
  return true;
}

export async function assertGuestWriteAllowed(
  guestId: string,
  kind: GuestWriteKind,
): Promise<void> {
  // Testing mode: no daily / total / per-minute caps on practice, tests, reports, or saves.
  if (testingModeOpen()) return;

  const caps = WRITE_CAPS[kind];
  const minuteKey = `${kind}:${guestId}`;
  if (!writeMinuteAllowed(minuteKey, caps.perMinute)) {
    throw new GuestQuotaError("Too many requests. Slow down and try again.");
  }

  try {
    await sqlOne(`select 1 as ok`);
  } catch {
    return;
  }

  if (kind === "report") {
    const day = await sqlOne<{ n: number }>(
      `select count(*)::int as n from question_reports
       where guest_id=$1 and created_at > now() - interval '1 day'`,
      [guestId],
    );
    if ((day?.n ?? 0) >= caps.perDay) {
      throw new GuestQuotaError("Daily report limit reached. Try again tomorrow.");
    }
    const total = await sqlOne<{ n: number }>(
      `select count(*)::int as n from question_reports where guest_id=$1`,
      [guestId],
    );
    if ((total?.n ?? 0) >= caps.total) {
      throw new GuestQuotaError("Report limit reached for this session.");
    }
    return;
  }

  if (kind === "attempt") {
    const day = await sqlOne<{ n: number }>(
      `select count(*)::int as n from test_attempts
       where guest_id=$1 and created_at > now() - interval '1 day'`,
      [guestId],
    );
    if ((day?.n ?? 0) >= caps.perDay) {
      throw new GuestQuotaError("Daily practice/test limit reached. Try again tomorrow.");
    }
    const total = await sqlOne<{ n: number }>(
      `select count(*)::int as n from test_attempts where guest_id=$1`,
      [guestId],
    );
    if ((total?.n ?? 0) >= caps.total) {
      throw new GuestQuotaError("Session limit reached for practice/tests.");
    }
    return;
  }

  const day = await sqlOne<{ n: number }>(
    `select count(*)::int as n from saved_custom_tests
     where guest_id=$1 and created_at > now() - interval '1 day'`,
    [guestId],
  );
  if ((day?.n ?? 0) >= caps.perDay) {
    throw new GuestQuotaError("Daily saved-test limit reached. Try again tomorrow.");
  }
  const total = await sqlOne<{ n: number }>(
    `select count(*)::int as n from saved_custom_tests where guest_id=$1`,
    [guestId],
  );
  if ((total?.n ?? 0) >= caps.total) {
    throw new GuestQuotaError("Saved-test limit reached for this session.");
  }
}

/** Known production hosts, plus extra origins from APP_ALLOWED_ORIGINS. */
const ALLOWED_PUBLIC_ORIGINS = new Set(
  [
    "https://exam-engineer.ayushmany845.workers.dev",
    ...(process.env.APP_ALLOWED_ORIGINS || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  ],
);

/** Browser-facing origin behind the publish proxy (not the internal req.url). */
export function publicRequestOrigin(req: Request): string | null {
  const configured =
    process.env.APP_URL ||
    process.env.PUBLIC_APP_ORIGIN ||
    process.env.NEXT_PUBLIC_APP_URL;
  if (configured) {
    try {
      return new URL(configured).origin;
    } catch {
      /* ignore bad env */
    }
  }

  const xfHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const xfProto =
    req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (xfHost) {
    try {
      return new URL(`${xfProto}://${xfHost}`).origin;
    } catch {
      /* ignore bad forwarded host */
    }
  }

  try {
    return new URL(req.url).origin;
  } catch {
    return null;
  }
}

/**
 * CSRF gate for cookie-backed mutations.
 * Prefer Sec-Fetch-Site same-origin / none. When that header is absent
 * (older clients), compare Origin to the public host via x-forwarded-* /
 * APP_URL / an explicit allowlist — never to the internal req.url alone,
 * which breaks after publish.
 */
export function assertSameOrigin(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "none") return true;
  if (site === "cross-site" || site === "same-site") return false;

  const origin = req.headers.get("origin");
  if (!origin || origin === "null") return false;

  try {
    const got = new URL(origin).origin;
    if (ALLOWED_PUBLIC_ORIGINS.has(got)) return true;
    const expected = publicRequestOrigin(req);
    return Boolean(expected && got === expected);
  } catch {
    return false;
  }
}

/**
 * Soft rate-limit key. cf-connecting-ip comes first: Cloudflare always sets it
 * itself, while a visitor can send their own x-real-ip. For x-forwarded-for, use the rightmost hop
 * (closest to our edge) — the leftmost value is client-spoofable.
 */
export function clientKeyFromRequest(req: Request): string {
  const real = req.headers.get("x-real-ip")?.trim();
  const cf = req.headers.get("cf-connecting-ip")?.trim();
  const fwdParts =
    req.headers
      .get("x-forwarded-for")
      ?.split(",")
      .map((s) => s.trim())
      .filter(Boolean) ?? [];
  const fwd = fwdParts.length ? fwdParts[fwdParts.length - 1] : undefined;
  return cf || real || fwd || "unknown";
}
