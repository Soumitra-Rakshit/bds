import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const host = request.headers.get("host") || "";
  const url = request.nextUrl.clone();
  const { pathname } = url;

  // 1. Pass through static files, next.js internals, API routes, and media
  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/api") ||
    pathname.startsWith("/fonts") ||
    pathname.startsWith("/uploads") ||
    pathname === "/favicon.ico" ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const isDev = process.env.NODE_ENV !== "production";

  // 2. Identify if request is targeting the Dedicated Administrative Subdomain
  // Supported subdomains: desk.bds.org.bd, admin.bds.org.bd, executive.bds.org.bd, or custom env ADMIN_DOMAIN
  // In local dev: desk.localhost:3000, admin.localhost:3000, or dev query param '?subdomain=desk'
  const adminSubdomainParam = url.searchParams.get("subdomain") === "desk";
  const hasAdminHeader = request.headers.get("x-bds-subdomain") === "desk";

  const isAdminSubdomain =
    host.startsWith("desk.") ||
    host.startsWith("admin.") ||
    host.startsWith("executive.") ||
    (process.env.ADMIN_DOMAIN && host.toLowerCase() === process.env.ADMIN_DOMAIN.toLowerCase()) ||
    (isDev && (adminSubdomainParam || hasAdminHeader));

  // -------------------------------------------------------------------------
  // CASE A: PUBLIC WEBSITE DOMAIN (e.g. bds.org.bd, www.bds.org.bd, localhost:3000)
  // -------------------------------------------------------------------------
  if (!isAdminSubdomain) {
    // If any scanner, bot, or public visitor tries to access /admin or /desk:
    if (pathname.startsWith("/admin") || pathname.startsWith("/desk")) {
      // In development mode: show the security explanation cloak screen
      if (isDev && !adminSubdomainParam) {
        url.pathname = "/admin-cloaked";
        return NextResponse.rewrite(url);
      }

      // In production: strictly return 404 Not Found (Zero public footprint)
      url.pathname = "/not-found";
      return NextResponse.rewrite(url, { status: 404 });
    }

    // Allow normal public website browsing
    return NextResponse.next();
  }

  // -------------------------------------------------------------------------
  // CASE B: DEDICATED ADMIN SUBDOMAIN (e.g. desk.bds.org.bd, desk.localhost:3000)
  // -------------------------------------------------------------------------
  // If accessing the root '/' on the administrative subdomain, serve the Executive CMS directly
  if (pathname === "/" || pathname === "") {
    url.pathname = "/admin";
    const res = NextResponse.rewrite(url);
    res.headers.set("x-bds-portal", "admin");
    return res;
  }

  // If already on /admin route or cloaked guide, allow internal execution
  if (pathname.startsWith("/admin") || pathname === "/admin-cloaked") {
    const res = NextResponse.next();
    res.headers.set("x-bds-portal", "admin");
    return res;
  }

  // If on admin subdomain and trying to access public pages (e.g. /tournaments, /events):
  // Redirect back to the public website domain for strict boundary isolation
  const publicDomain =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (isDev ? `http://localhost:${url.port || 3000}` : "https://bds.org.bd");

  const publicUrl = new URL(pathname, publicDomain);
  return NextResponse.redirect(publicUrl);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for static files:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
