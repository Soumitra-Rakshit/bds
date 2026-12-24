import { NextRequest, NextResponse } from "next/server";
import { fetchPublishedCmsSnapshotFresh, getPublishedCmsSnapshot } from "@/lib/seo";
import {
  buildDownloadFilename,
  extractFileExtension,
  inferMimeTypeFromExtension,
  isDownloadableNoticeFile,
  isLocalServerFile,
} from "@/lib/noticeFile";

export const dynamic = "force-dynamic";

const ALLOWED_EXTERNAL_HOST_SUFFIXES = [
  ".bddebaterssociety.org",
  ".bds.org.bd",
];

const ALLOWED_EXTERNAL_EXACT_HOSTS = new Set([
  "pkokdiecogabnrwjhjgk.supabase.co",
  "bddebaterssociety.org",
  "bds.org.bd",
  "drive.google.com",
  "docs.google.com",
]);

if (process.env.SUPABASE_URL) {
  try {
    const parsedSupabase = new URL(process.env.SUPABASE_URL);
    if (parsedSupabase.protocol === "https:" && parsedSupabase.hostname) {
      ALLOWED_EXTERNAL_EXACT_HOSTS.add(parsedSupabase.hostname.toLowerCase());
    }
  } catch {
    // ignore invalid SUPABASE_URL
  }
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "::1" ||
    host === "0.0.0.0"
  ) {
    return true;
  }
  if (/^(127\.|10\.|169\.254\.|192\.168\.)/.test(host)) {
    return true;
  }
  const m172 = /^172\.(\d+)\./.exec(host);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:")) {
    return true;
  }
  return false;
}

function isAllowedExternalTarget(url: URL): boolean {
  if (url.protocol !== "https:") return false;
  const host = url.hostname.toLowerCase();
  if (isPrivateOrBlockedHost(host)) return false;
  if (ALLOWED_EXTERNAL_EXACT_HOSTS.has(host)) return true;
  return ALLOWED_EXTERNAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

function toContentDispositionHeader(filename: string): string {
  const asciiFallback = filename
    .replace(/[^\x20-\x7E]/g, "_")
    .replace(/["\\]/g, "")
    .replace(/\s+/g, "_")
    .replace(/^_+|_+$/g, "") || "BDS_Notice";
  const encoded = encodeURIComponent(filename).replace(/['()*]/g, (c) =>
    `%${c.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export async function GET(request: NextRequest) {
  const noticeId = request.nextUrl.searchParams.get("id")?.trim();
  if (!noticeId) {
    return NextResponse.json({ error: "Missing notice id." }, { status: 400 });
  }

  let snapshot = await getPublishedCmsSnapshot();
  let notice = snapshot.notices.find((n) => n.id === noticeId);

  // If not found in the cached snapshot (e.g. just published), refresh once.
  if (!notice) {
    snapshot = await fetchPublishedCmsSnapshotFresh();
    notice = snapshot.notices.find((n) => n.id === noticeId);
  }

  if (!notice || !notice.fileUrl?.trim()) {
    return NextResponse.json({ error: "Notice file not found." }, { status: 404 });
  }

  const rawUrl = notice.fileUrl.trim();
  if (!isDownloadableNoticeFile(rawUrl)) {
    return NextResponse.json(
      { error: "This notice does not have a downloadable file." },
      { status: 400 }
    );
  }

  let targetUrl: URL;
  const isLocal = isLocalServerFile(rawUrl);
  try {
    if (isLocal) {
      if (rawUrl.includes("..") || rawUrl.includes("\\")) {
        return NextResponse.json({ error: "Invalid notice file path." }, { status: 400 });
      }
      targetUrl = new URL(rawUrl, request.nextUrl.origin);
      if (targetUrl.origin !== request.nextUrl.origin) {
        return NextResponse.json({ error: "Invalid notice file origin." }, { status: 400 });
      }
    } else {
      targetUrl = new URL(rawUrl);
      if (!isAllowedExternalTarget(targetUrl)) {
        return NextResponse.json(
          { error: "External notice file host is not allowed." },
          { status: 403 }
        );
      }
    }
  } catch {
    return NextResponse.json({ error: "Invalid notice file URL." }, { status: 400 });
  }

  if (targetUrl.protocol !== "https:" && targetUrl.protocol !== "http:") {
    return NextResponse.json({ error: "Unsupported file protocol." }, { status: 400 });
  }

  try {
    let currentUrl = targetUrl;
    let upstream: Response | null = null;
    for (let hop = 0; hop <= 2; hop++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(currentUrl.toString(), {
        signal: controller.signal,
        redirect: "manual",
        cache: "no-store",
      }).finally(() => clearTimeout(timer));

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hop === 2) {
          return NextResponse.json(
            { error: "Too many or invalid redirects while retrieving notice file." },
            { status: 502 }
          );
        }
        const nextUrl = new URL(location, currentUrl);
        if (!isAllowedExternalTarget(nextUrl)) {
          return NextResponse.json(
            { error: "Redirect target is not allowed." },
            { status: 403 }
          );
        }
        currentUrl = nextUrl;
        continue;
      }

      upstream = res;
      break;
    }

    if (!upstream || !upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: "Failed to retrieve notice file." },
        { status: upstream?.status === 404 ? 404 : 502 }
      );
    }

    const upstreamContentType = upstream.headers.get("content-type");
    const ext = extractFileExtension(rawUrl);
    const contentType =
      upstreamContentType && !upstreamContentType.includes("text/html")
        ? upstreamContentType
        : inferMimeTypeFromExtension(ext);

    const filename = buildDownloadFilename(notice.title, rawUrl, contentType);
    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set("Content-Disposition", toContentDispositionHeader(filename));
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Cache-Control", "public, max-age=3600, s-maxage=86400");

    const contentLength = upstream.headers.get("content-length");
    if (contentLength) {
      headers.set("Content-Length", contentLength);
    }

    return new NextResponse(upstream.body, {
      status: 200,
      headers,
    });
  } catch {
    return NextResponse.json(
      { error: "Timed out while downloading notice file." },
      { status: 504 }
    );
  }
}
