import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Soft auth: most pages are public for browsing; only account-management pages
// hard-redirect to /login. Feature pages show the UI to everyone and pop a
// login modal on action via the AuthGate provider.
const HARD_PROTECTED_PREFIXES = ["/profile", "/settings", "/analytics"];

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const sessionCookie = request.cookies.get("vidy.session_token");

  if ((pathname === "/login" || pathname === "/register") && sessionCookie) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // The app needs an account. Keep the full path and query (a prompt typed on a
  // public page travels in it) so the visitor lands back in the same tool after
  // signing up. Someone arriving with a prompt is most likely new, so they get
  // the sign-up form; the form links to sign-in with the same next.
  if ((pathname === "/app" || pathname.startsWith("/app/")) && !sessionCookie) {
    const url = new URL(request.nextUrl.searchParams.has("prompt") ? "/register" : "/login", request.url);
    url.search = "";
    url.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(url);
  }

  if (HARD_PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))) {
    if (!sessionCookie) {
      const url = new URL("/login", request.url);
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*|public).*)"],
};
