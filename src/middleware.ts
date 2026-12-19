import { NextRequest, NextResponse } from "next/server";

const PROTECTED_PAGES = ["/", "/hints", "/weekly", "/history", "/pool", "/settings", "/admin"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const hasCookie = Boolean(req.cookies.get("blinddeck_session")?.value);

  const isProtected = PROTECTED_PAGES.some((route) =>
    route === "/" ? pathname === "/" : pathname.startsWith(route)
  );

  // Fast presence check for page navigation; full HMAC + DB verification runs on the server.
  if (isProtected && !hasCookie) {
    const loginUrl = req.nextUrl.clone();
    loginUrl.pathname = "/login";
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/hints/:path*",
    "/weekly/:path*",
    "/history/:path*",
    "/pool/:path*",
    "/settings/:path*",
    "/admin/:path*",
  ],
};
