import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/token";

// Optimistic auth check: bounce unauthenticated requests to /login before rendering.
// The authoritative check is requireSession() in each page/action/route handler.
export async function proxy(request: NextRequest) {
  const secret = process.env.SESSION_SECRET ?? "";
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const ok = secret.length >= 32 && (await verifySessionToken(token, secret));
  const { pathname } = request.nextUrl;

  // /login is always reachable: a correctly signed cookie may belong to a revoked session, which only
  // the DAL can see. The login page itself sends a live session on to "/".
  if (pathname === "/login") return NextResponse.next();
  if (ok) return NextResponse.next();
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = new URL("/login", request.url);
  if (pathname !== "/") url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    // Everything except: health check, Next internals, PWA files, static assets, offline page.
    "/((?!api/health|api/version|_next/static|_next/image|favicon\\.ico|icon\\.png|manifest\\.webmanifest|sw\\.js|icons/|robots\\.txt|offline).*)",
  ],
};
