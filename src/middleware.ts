import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse, type NextRequest } from "next/server";

type Limiter = { limit(options: { key: string }): Promise<{ success: boolean }> };

/** Requests allowed per minute are set in wrangler.jsonc. Elsewhere there is no limiter, and nothing is refused. */
async function tooMany(req: NextRequest) {
  try {
    const limiter = (getCloudflareContext().env as unknown as { API_LIMITER?: Limiter }).API_LIMITER;
    const ip = req.headers.get("cf-connecting-ip");
    return Boolean(limiter && ip && !(await limiter.limit({ key: ip })).success);
  } catch {
    return false;
  }
}

/** Keeps the question files private, and slows down scripts that flood the API. */
export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (!path.startsWith("/api/")) return new NextResponse("Not Found", { status: 404 });
  try {
    decodeURIComponent(path);
  } catch {
    return new NextResponse("Bad Request", { status: 400 });
  }
  if (!path.startsWith("/api/media/") && (await tooMany(req))) {
    return NextResponse.json(
      { error: "Too many requests. Wait a minute and try again." },
      { status: 429, headers: { "retry-after": "60" } },
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/seed", "/seed/:path*", "/__catalog", "/__catalog/:path*", "/api/:path*"],
};
