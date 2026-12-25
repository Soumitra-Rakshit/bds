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

function scrubAndDecorate(res: NextResponse, requestId: string, isPublic = true): NextResponse {
  res.headers.delete("x-powered-by");
  res.headers.delete("x-nextjs-matched-path");
  if (isPublic) {
    res.headers.delete("x-bds-portal");
  }
  res.headers.set("x-request-id", requestId);
  return res;
}

function redirectTo404(request: NextRequest, requestId: string, cspHeader?: string): NextResponse {
  const redirectUrl = request.nextUrl.clone();
  redirectUrl.pathname = "/404";
  redirectUrl.search = "";
  const res = NextResponse.redirect(redirectUrl, 307);
  if (cspHeader) {
    res.headers.set("Content-Security-Policy", cspHeader);
  }
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  return scrubAndDecorate(res, requestId);
}

function applyDevCacheBust(request: NextRequest, res: NextResponse, isDev: boolean): NextResponse {
  if (isDev && request.cookies.get("bds_dev_cb")?.value !== "v2") {
    res.headers.set("Clear-Site-Data", '"cache"');
    res.cookies.set("bds_dev_cb", "v2", { path: "/", sameSite: "lax" });
  }
  return res;
}

function normalizeEdgeIp(raw: string): string | null {
  let s = raw.trim().replace(/^"+|"+$/g, "");
  if (!s) return null;
  if (s.startsWith("[")) {
    const end = s.indexOf("]");
    if (end !== -1) s = s.slice(1, end);
  } else if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(s)) {
    s = s.slice(0, s.lastIndexOf(":"));
  }
  if (s.toLowerCase().startsWith("::ffff:")) {
    s = s.slice(7);
  }
  if (s === "::1") return "127.0.0.1";
  const isV4 = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/.test(s);
  const isV6 = s.includes(":") && /^[0-9a-fA-F:]+$/.test(s);
  return isV4 || isV6 ? s : null;
}

function isPrivateEdgeIp(ip: string): boolean {
  if (ip === "127.0.0.1" || ip === "::1" || ip === "0.0.0.0") return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.") || ip.startsWith("169.254.")) return true;
  const m = /^172\.(\d+)\./.exec(ip);
  if (m) {
    const second = Number(m[1]);
    if (second >= 16 && second <= 31) return true;
  }
  const lower = ip.toLowerCase();
  return lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80:");
}

function extractEdgeClientIp(headers: Headers): string | null {
  for (const [name, rightToLeft] of [
    ["cf-connecting-ip", false],
    ["true-client-ip", false],
    ["x-vercel-forwarded-for", true],
    ["x-real-ip", false],
    ["x-forwarded-for", true],
  ] as const) {
    const val = headers.get(name);
    if (!val) continue;
    const parsed = val
      .split(",")
      .map((part) => normalizeEdgeIp(part))
      .filter((ip): ip is string => Boolean(ip));
    if (parsed.length === 0) continue;
    const ordered = rightToLeft ? [...parsed].reverse() : parsed;
    const publicIp = ordered.find((ip) => !isPrivateEdgeIp(ip));
    return publicIp || ordered[0];
  }
  return null;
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
    return redirectTo404(request, requestId);
  }

  const sanitizedHeaders = new Headers(request.headers);
  sanitizedHeaders.delete("x-bds-internal-proxy");
  sanitizedHeaders.delete("x-bds-is-admin-host");
  sanitizedHeaders.delete("x-bds-public-origin");
  sanitizedHeaders.delete("x-bds-client-ip");

  const isApiOrNonPublic =
    pathLower === "/api" ||
    pathLower.startsWith("/api/") ||
    NON_PUBLIC_PREFIXES.some((prefix) => pathLower === prefix || pathLower.startsWith(`${prefix}/`));

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/fonts") ||
    pathname.startsWith("/uploads") ||
    pathname.startsWith("/media/") ||
    pathname === "/favicon.ico" ||
    (!isApiOrNonPublic && pathname.includes("."))
  ) {
    return scrubAndDecorate(NextResponse.next({ request: { headers: sanitizedHeaders } }), requestId);
  }

  if (pathname.startsWith("/api")) {
    const isHealth = pathLower === "/api/health";
    const isGoogleOAuthRedirect =
      pathLower === "/api/auth/google/start" || pathLower === "/api/auth/google/callback";
    if (process.env.NODE_ENV === "production" && !isHealth && !isGoogleOAuthRedirect) {
      const isHtmlNav =
        (request.headers.get("sec-fetch-mode") || "").toLowerCase() === "navigate" ||
        (request.headers.get("accept") || "").includes("text/html");
      const secFetchSite = (request.headers.get("sec-fetch-site") || "").toLowerCase();
      if (secFetchSite && secFetchSite !== "same-origin") {
        return isHtmlNav ? redirectTo404(request, requestId) : new NextResponse("Not Found", { status: 404 });
      }
      if (!secFetchSite) {
        const origin = request.headers.get("origin");
        const referer = request.headers.get("referer");
        let originMatch = false;
        try {
          if (origin && new URL(origin).host.toLowerCase() === host.toLowerCase()) {
            originMatch = true;
          } else if (referer && new URL(referer).host.toLowerCase() === host.toLowerCase()) {
            originMatch = true;
          }
        } catch {
          originMatch = false;
        }
        if (!originMatch) {
          return isHtmlNav ? redirectTo404(request, requestId) : new NextResponse("Not Found", { status: 404 });
        }
      }
    }

    const reqHeaders = new Headers(request.headers);
    reqHeaders.delete("x-bds-internal-proxy");
    reqHeaders.delete("x-bds-is-admin-host");
    reqHeaders.delete("x-bds-public-origin");
    reqHeaders.delete("x-bds-client-ip");
    const internalKey = process.env.BDS_INTERNAL_PROXY_KEY;
    if (internalKey) {
      reqHeaders.set("x-bds-internal-proxy", internalKey);
    }
    if (pathLower.startsWith("/api/auth/google/")) {
      const proto = request.headers.get("x-forwarded-proto") || (process.env.NODE_ENV === "production" ? "https" : "http");
      if (host) {
        reqHeaders.set("x-bds-public-origin", `${proto}://${host}`);
      } else {
        reqHeaders.set("x-bds-public-origin", request.nextUrl.origin);
      }
    }
    const edgeIp = extractEdgeClientIp(request.headers);
    if (edgeIp) {
      reqHeaders.set("x-bds-client-ip", edgeIp);
    }
    const res = NextResponse.next({ request: { headers: reqHeaders } });
    res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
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

  const cspHeader = [
    "default-src 'self'",
    isDev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com"
      : "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' https://challenges.cloudflare.com${isDev ? " ws: wss:" : ""}`,
    "frame-src https://challenges.cloudflare.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.delete("x-bds-internal-proxy");
  requestHeaders.delete("x-bds-is-admin-host");
  if (isAdminSubdomain) {
    requestHeaders.set("x-bds-is-admin-host", "1");
  }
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
      return redirectTo404(request, requestId, cspHeader);
    }

    const res = NextResponse.next({ request: { headers: requestHeaders } });
    res.headers.set("Content-Security-Policy", cspHeader);
    if (process.env.VERCEL_ENV === "preview") {
      res.headers.set("X-Robots-Tag", "noindex, nofollow");
    }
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
    (isDev ? `http://localhost:${url.port || 3000}` : "https://bddebaterssociety.org");

  const publicUrl = new URL(pathname, publicDomain);
  return scrubAndDecorate(NextResponse.redirect(publicUrl), requestId);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|fonts/|images/|data/|favicon|apple-touch-icon\\.png|bds-logo|og-image\\.jpg|manifest\\.json|sw\\.js|icon(?:-\\d+)?\\.png).*)",
  ],
};
