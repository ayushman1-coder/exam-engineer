import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Block any HTTP reachability of internal seed/ build material.
 * next.config redirects help inside the Next router; middleware covers
 * hosts that may otherwise try to serve project files directly.
 */
export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (
    path === "/seed" ||
    path.startsWith("/seed/") ||
    path === "/__catalog" ||
    path.startsWith("/__catalog/")
  ) {
    return new NextResponse("Not Found", { status: 404 });
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/seed", "/seed/:path*", "/__catalog", "/__catalog/:path*"],
};
