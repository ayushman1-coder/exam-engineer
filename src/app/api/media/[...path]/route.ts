import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { sqlOne } from "@/lib/db";

const ROOT = path.join(process.cwd(), "public");
const ALLOWED = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".svg"]);

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
};

// Images only: an SVG opened directly must not be able to run scripts.
const SAFE_HEADERS = {
  "x-content-type-options": "nosniff",
  "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
};

function normalizeAssetPath(parts: string[]): string | null {
  let joined: string;
  try {
    joined = parts.map((p) => decodeURIComponent(p)).join("/");
  } catch {
    return null; // malformed percent-encoding
  }
  const normalized = joined.replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.includes("\0")) return null;
  const withPrefix = normalized.startsWith("assets/") ? normalized : `assets/${normalized}`;
  const ext = path.extname(withPrefix).toLowerCase();
  if (!ALLOWED.has(ext)) return null;
  return withPrefix;
}

function asBody(data: Buffer): Blob {
  return new Blob([new Uint8Array(data)]);
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ path: string[] }> },
) {
  const { path: parts } = await ctx.params;
  const publicPath = normalizeAssetPath(parts || []);
  if (!publicPath) return new Response("Not found", { status: 404 });

  const disk = path.join(ROOT, publicPath);
  if (existsSync(disk)) {
    const ext = path.extname(disk).toLowerCase();
    const raw = readFileSync(disk);
    return new Response(asBody(raw), {
      status: 200,
      headers: {
        ...SAFE_HEADERS,
        "content-type": MIME[ext] || "application/octet-stream",
        "cache-control": "public, max-age=86400, stale-while-revalidate=604800",
        "content-length": String(raw.byteLength),
      },
    });
  }

  const row = await sqlOne<{ content: Buffer | null; path: string }>(
    `select content, path from assets where path=$1 or path=$2 limit 1`,
    [publicPath, publicPath.replace(/^assets\//, "")],
  ).catch(() => null); // no database: treat as missing
  if (!row?.content) return new Response("Not found", { status: 404 });

  const ext = path.extname(row.path || publicPath).toLowerCase();
  const raw = Buffer.isBuffer(row.content)
    ? row.content
    : Buffer.from(row.content as ArrayBuffer);
  return new Response(asBody(raw), {
    status: 200,
    headers: {
      ...SAFE_HEADERS,
      "content-type": MIME[ext] || "application/octet-stream",
      "cache-control": "public, max-age=86400, stale-while-revalidate=604800",
      "content-length": String(raw.byteLength),
    },
  });
}
