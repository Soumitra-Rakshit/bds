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
  try {
    if (isLocalServerFile(rawUrl)) {
      targetUrl = new URL(rawUrl, request.nextUrl.origin);
    } else {
      targetUrl = new URL(rawUrl);
    }
  } catch {
    return NextResponse.json({ error: "Invalid notice file URL." }, { status: 400 });
  }

  if (targetUrl.protocol !== "https:" && targetUrl.protocol !== "http:") {
    return NextResponse.json({ error: "Unsupported file protocol." }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    const upstream = await fetch(targetUrl.toString(), {
      signal: controller.signal,
      redirect: "follow",
      cache: "no-store",
    });
    clearTimeout(timer);

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        { error: "Failed to retrieve notice file." },
        { status: upstream.status === 404 ? 404 : 502 }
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
