import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const RECON_PATHS = [
  "/.env",
  "/.git",
  "/.svn",
  "/.hg",
  "/wp-admin",
  "/wp-login.php",
  "/wp-content",
  "/xmlrpc.php",
  "/phpinfo.php",
  "/phpmyadmin",
  "/server-status",
  "/actuator",
  "/swagger",
  "/api-docs",
  "/graphql",
  "/.ds_store",
  "/backup.sql",
  "/dump.sql",
  "/config.php",
  "/cgi-bin",
  "/metrics",
  "/debug",
];

const NON_PUBLIC_PREFIXES = [
  "/admin",
  "/desk",
  "/admin-cloaked",
  "/internal",
  "/private",
  "/panel",
  "/cms",
  "/dashboard",
  "/login",
];

const SCANNER_UAS = [
  "sqlmap",
  "nikto",
  "nessus",
  "masscan",
  "zgrab",
  "acunetix",
  "nuclei",
  "dirbuster",
  "gobuster",
  "ffuf",
  "wpscan",
  "hydra",
];

function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function scrubAndDecorate(res: NextResponse, requestId: string, isPublic = true): NextResponse {
  res.headers.delete("x-powered-by");
  res.headers.delete("x-nextjs-matched-path");
  if (isPublic) {
    res.headers.delete("x-bds-portal");
  }
  res.headers.set("x-request-id", requestId);
  return res;
}

function applyDevCacheBust(request: NextRequest, res: NextResponse, isDev: boolean): NextResponse {
  if (isDev && request.cookies.get("bds_dev_cb")?.value !== "v2") {
    res.headers.set("Clear-Site-Data", '"cache"');
    res.cookies.set("bds_dev_cb", "v2", { path: "/", sameSite: "lax" });
  }
  return res;
}

export function proxy(request: NextRequest) {
  const method = request.method.toUpperCase();
  if (method === "TRACE" || method === "TRACK") {
    return new NextResponse("Method Not Allowed", { status: 405 });
  }

  const host = request.headers.get("host") || "";
  const hostname = host.split(":")[0].toLowerCase();
  const ua = (request.headers.get("user-agent") || "").toLowerCase();
  const url = request.nextUrl.clone();
  const { pathname } = url;
  const pathLower = pathname.toLowerCase();
  const requestId = crypto.randomUUID();

  if (SCANNER_UAS.some((sig) => ua.includes(sig))) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  if (RECON_PATHS.some((p) => pathLower === p || pathLower.startsWith(`${p}/`))) {
    return new NextResponse("Not Found", { status: 404 });
  }

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/fonts") ||
    pathname.startsWith("/uploads") ||
    pathname === "/favicon.ico" ||
    pathname.includes(".")
  ) {
    return scrubAndDecorate(NextResponse.next(), requestId);
  }

  if (pathname.startsWith("/api")) {
    const reqHeaders = new Headers(request.headers);
    const internalKey = process.env.BDS_INTERNAL_PROXY_KEY;
    if (internalKey) {
      reqHeaders.set("x-bds-internal-proxy", internalKey);
    }
    const res = NextResponse.next({ request: { headers: reqHeaders } });
    return scrubAndDecorate(res, requestId);
  }

  const isDev = process.env.NODE_ENV !== "production";

  const prefixes = (process.env.ADMIN_SUBDOMAIN_PREFIXES || "desk.,admin.,executive.")
    .split(",")
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);

  const hasAdminHeader = request.headers.get("x-bds-subdomain") === "desk";
  const adminDomain = process.env.ADMIN_DOMAIN?.trim().toLowerCase();

  const isAdminSubdomain =
    prefixes.some((prefix) => hostname.startsWith(prefix)) ||
    (Boolean(adminDomain) && hostname === adminDomain) ||
    (isDev && hasAdminHeader);

  const nonce = generateNonce();
  let supabaseOrigin = "";
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
      supabaseOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin;
    }
  } catch {
    supabaseOrigin = "";
  }

  const cspHeader = [
    "default-src 'self'",
    isDev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com"
      : "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' https://challenges.cloudflare.com${supabaseOrigin ? ` ${supabaseOrigin}` : ""}${isDev ? " ws: wss:" : ""}`,
    "frame-src https://challenges.cloudflare.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  if (!isAdminSubdomain) {
    const allowDirectAdmin =
      process.env.ALLOW_ADMIN_PATH === "true" &&
      (pathLower === "/admin" || pathLower.startsWith("/admin/"));

    if (allowDirectAdmin) {
      const res = NextResponse.next({ request: { headers: requestHeaders } });
      res.headers.set("Content-Security-Policy", cspHeader);
      res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
      res.headers.set("x-bds-portal", "admin");
      return scrubAndDecorate(res, requestId, false);
    }

    const isNonPublic = NON_PUBLIC_PREFIXES.some(
      (prefix) => pathLower === prefix || pathLower.startsWith(`${prefix}/`)
    );

    if (isNonPublic) {
      url.pathname = "/not-found";
      const res = NextResponse.rewrite(url, { status: 404, request: { headers: requestHeaders } });
      res.headers.set("Content-Security-Policy", cspHeader);
      res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
      return scrubAndDecorate(res, requestId);
    }

    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set("Content-Security-Policy", cspHeader);
    return applyDevCacheBust(request, scrubAndDecorate(res, requestId), isDev);
  }

  if (pathname === "/" || pathname === "") {
    url.pathname = "/admin";
    const res = NextResponse.rewrite(url, { request: { headers: requestHeaders } });
    res.headers.set("Content-Security-Policy", cspHeader);
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.headers.set("x-bds-portal", "admin");
    return scrubAndDecorate(res, requestId, false);
  }

  if (pathname.startsWith("/admin")) {
    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set("Content-Security-Policy", cspHeader);
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.headers.set("x-bds-portal", "admin");
    return scrubAndDecorate(res, requestId, false);
  }

  const publicDomain =
    process.env.NEXT_PUBLIC_SITE_URL ||
    (isDev ? `http://localhost:${url.port || 3000}` : "https://bds.org.bd");

  const publicUrl = new URL(pathname, publicDomain);
  return scrubAndDecorate(NextResponse.redirect(publicUrl), requestId);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico).*)",
  ],
};
