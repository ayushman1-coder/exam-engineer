import { assertSameOrigin } from "./guest";

export function json(data: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has("content-type")) {
    headers.set("content-type", "application/json; charset=utf-8");
  }
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function jsonError(message: string, status: number, extra?: Record<string, unknown>) {
  return json({ error: message, ...extra }, { status });
}

export function requireSameOrigin(req: Request): Response | null {
  if (!assertSameOrigin(req)) {
    return jsonError("Forbidden", 403);
  }
  return null;
}

export function csvParam(value: string | null): string[] | undefined {
  if (!value?.trim()) return undefined;
  const parts = value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.length ? parts : undefined;
}

export function intCsvParam(value: string | null): number[] | undefined {
  const parts = csvParam(value);
  if (!parts) return undefined;
  const nums = parts.map(Number).filter((n) => Number.isFinite(n));
  return nums.length ? nums : undefined;
}

export function boolParam(value: string | null): boolean {
  if (!value) return false;
  return value === "1" || value.toLowerCase() === "true" || value.toLowerCase() === "yes";
}
