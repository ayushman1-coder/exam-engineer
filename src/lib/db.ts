import { readdir, readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const isProd = process.env.NODE_ENV === "production";
const isNextBuild = process.env.NEXT_PHASE === "phase-production-build";
let pool: pg.Pool | undefined;
let local: Promise<import("@electric-sql/pglite").PGlite> | undefined;
let migrated: Promise<void> | undefined;

function createPool() {
  const needsSsl =
    databaseUrl !== "" &&
    !/localhost|127\.0\.0\.1/i.test(databaseUrl) &&
    !/[?&]sslmode=disable/i.test(databaseUrl);
  const allowInsecureSsl = process.env.PGSSL_REJECT_UNAUTHORIZED === "false";
  return new pg.Pool({
    connectionString: databaseUrl,
    max: 5,
    ssl: needsSsl ? { rejectUnauthorized: !allowInsecureSsl } : undefined,
  });
}

async function ensureMigrated(pool: pg.Pool) {
  const client = await pool.connect();
  try {
    await client.query("select pg_advisory_lock(7272742)");
    await client.query(`
      create table if not exists schema_migrations (
        name text primary key,
        applied_at timestamptz not null default now()
      )
    `);
    const done = new Set(
      (await client.query("select name from schema_migrations")).rows.map(
        (r: { name: string }) => r.name,
      ),
    );
    const files = (await readdir("migrations").catch(() => []))
      .filter((f) => f.endsWith(".sql"))
      .sort();
    for (const file of files.filter((f) => !done.has(f))) {
      await client.query("begin");
      try {
        await client.query(await readFile(`migrations/${file}`, "utf8"));
        await client.query("insert into schema_migrations (name) values ($1)", [file]);
        await client.query("commit");
        console.log("runtime migrate:", file);
      } catch (err) {
        await client.query("rollback");
        throw err;
      }
    }
  } finally {
    try {
      await client.query("select pg_advisory_unlock(7272742)");
    } catch {}
    client.release();
  }
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    pool ??= createPool();
    migrated ??= ensureMigrated(pool).catch((err) => {
      migrated = undefined;
      throw err;
    });
    await migrated;
    return (await pool.query(text, params)).rows as T[];
  }

  // During `next build`, API routes may be collected without DATABASE_URL.
  if (isNextBuild) {
    return [];
  }

  if (isProd) {
    throw new Error(
      "DATABASE_URL is not set in production, so the question database cannot be opened.",
    );
  }

  local ??= startLocal().catch((error: unknown) => {
    local = undefined;
    throw error;
  });
  return (await (await local).query<T>(text, params)).rows;
}

/** True when the question database answered a trivial query. */
export async function databaseReady(): Promise<boolean> {
  if (isNextBuild) return false;
  if (isProd && databaseUrl === "") return false;
  try {
    const rows = await sql<{ ok: number }>("select 1 as ok");
    return Array.isArray(rows) && rows.length > 0;
  } catch {
    return false;
  }
}

export async function sqlOne<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await sql<T>(text, params);
  return rows[0] ?? null;
}

async function startLocal() {
  const { PGlite } = await import("@electric-sql/pglite");
  const dataDir = path.join(process.cwd(), ".data", "pglite");
  await mkdir(dataDir, { recursive: true });
  const db = new PGlite(dataDir);
  await db.waitReady;
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  await db.exec(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    );
  `);
  const done = new Set(
    (await db.query<{ name: string }>("select name from schema_migrations")).rows.map(
      (r) => r.name,
    ),
  );
  for (const file of files.filter((f) => !done.has(f))) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
    await db.query("insert into schema_migrations (name) values ($1)", [file]);
  }
  return db;
}
