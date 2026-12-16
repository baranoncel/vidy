import { getSessionCookie } from "better-auth/cookies";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/** Must match `advanced.cookiePrefix` in src/lib/auth.ts. */
const AUTH_COOKIE_PREFIX = "vidy";

/**
 * Public pages are open to everyone; /app needs an account. The cookie is only
 * a hint (the app layout checks the real session): over HTTPS better-auth names
 * it "__Secure-vidy.session_token", so read it with better-auth's own helper.
 */
export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const hasSession = getSessionCookie(request, { cookiePrefix: AUTH_COOKIE_PREFIX }) !== null;

  // To the home page, not /app: an expired cookie would otherwise bounce
  // between /app (layout: no session) and /login forever.
  if ((pathname === "/login" || pathname === "/register") && hasSession) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Keep the full path and query (a prompt typed on a public page travels in
  // it) so the visitor lands back in the same tool after signing up. Someone
  // arriving with a prompt is most likely new, so they get the sign-up form;
  // the form links to sign-in with the same next.
  if ((pathname === "/app" || pathname.startsWith("/app/")) && !hasSession) {
    const url = new URL(request.nextUrl.searchParams.has("prompt") ? "/register" : "/login", request.url);
    url.search = "";
    url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*|public).*)"],
};
