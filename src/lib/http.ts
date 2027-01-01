import { assertSameOrigin } from "./guest";

export function json(data: unknown, init: ResponseInit = {}) {
  const headers = new Headers(init.headers);
  if (!headers.has("content-type")) {
    headers.set("content-type", "application/json; charset=utf-8");
  }
  // Answers depend on the visitor's session, so no shared cache may keep them.
  if (!headers.has("cache-control")) headers.set("cache-control", "private, no-store");
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function jsonError(message: string, status: number, extra?: Record<string, unknown>) {
  return json({ error: message, ...extra }, { status });
}

/** Requests that carry a whole attempt: up to 500 questions kept by the browser. */
export const STATE_BYTES = 512 * 1024;

/** A whole test: up to 500 questions with their answers and times. */
export const TEST_BYTES = 256 * 1024;

/** Read a JSON body, but stop as soon as it is larger than the route needs. */
export async function readJson(req: Request, maxBytes = 64 * 1024): Promise<unknown> {
  const reader = req.body?.getReader();
  if (!reader) throw new Error("No body");
  const decoder = new TextDecoder();
  let text = "";
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      throw new Error("Body is too large");
    }
    text += decoder.decode(value, { stream: true });
  }
  return JSON.parse(text + decoder.decode());
}

export function requireSameOrigin(req: Request): Response | null {
  if (!assertSameOrigin(req)) {
    return jsonError("Forbidden", 403);
  }
  return null;
}
