const DOWNLOADABLE_EXTENSIONS = new Set([
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "txt",
  "csv",
  "zip",
  "jpg",
  "jpeg",
  "png",
  "webp",
  "gif",
  "avif",
  "bmp",
  "heic",
  "heif",
  "tif",
  "tiff",
  "svg",
]);

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain; charset=utf-8",
  csv: "text/csv; charset=utf-8",
  zip: "application/zip",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  bmp: "image/bmp",
  heic: "image/heic",
  heif: "image/heif",
  tif: "image/tiff",
  tiff: "image/tiff",
  svg: "image/svg+xml",
};

const FALLBACK_FACEBOOK_URL = "https://facebook.com/BangladeshDebatersSociety";

function getUrlPathname(fileUrl: string): string {
  const trimmed = fileUrl.trim();
  if (!trimmed) return "";
  try {
    return new URL(trimmed).pathname;
  } catch {
    return trimmed.split(/[?#]/)[0] || "";
  }
}

export function extractFileExtension(fileUrl?: string): string {
  if (!fileUrl) return "";
  const pathname = getUrlPathname(fileUrl);
  const lastSegment = pathname.split("/").pop() || "";
  const dotIdx = lastSegment.lastIndexOf(".");
  if (dotIdx === -1 || dotIdx === lastSegment.length - 1) return "";
  return lastSegment.slice(dotIdx + 1).toLowerCase();
}

export function isSupabaseStorageUrl(fileUrl?: string): boolean {
  if (!fileUrl) return false;
  try {
    const parsed = new URL(fileUrl.trim());
    return (
      parsed.hostname.toLowerCase().endsWith(".supabase.co") &&
      parsed.pathname.includes("/storage/")
    );
  } catch {
    return fileUrl.toLowerCase().includes(".supabase.co/storage/");
  }
}

export function isLocalServerFile(fileUrl?: string): boolean {
  if (!fileUrl) return false;
  const trimmed = fileUrl.trim();
  return trimmed.startsWith("/docs/") || trimmed.startsWith("/uploads/") || trimmed.startsWith("/media/");
}

/**
 * Returns true when the notice points to an uploaded/hosted file
 * (PDF, DOC/DOCX, JPG/PNG/WebP/etc., Supabase storage object, or /docs/ /uploads/ path)
 * that should be offered as a direct same-origin download instead of exposing the storage URL.
 */
export function isDownloadableNoticeFile(fileUrl?: string): boolean {
  if (!fileUrl || !fileUrl.trim()) return false;
  if (isSupabaseStorageUrl(fileUrl) || isLocalServerFile(fileUrl)) return true;
  const ext = extractFileExtension(fileUrl);
  return DOWNLOADABLE_EXTENSIONS.has(ext);
}

export function inferMimeTypeFromExtension(ext: string): string {
  return MIME_BY_EXT[ext.toLowerCase()] || "application/octet-stream";
}

export function extensionFromMimeType(mimeType?: string | null): string {
  if (!mimeType) return "";
  const normalized = mimeType.split(";")[0]?.trim().toLowerCase() || "";
  for (const [ext, mime] of Object.entries(MIME_BY_EXT)) {
    if (mime.split(";")[0].toLowerCase() === normalized) return ext;
  }
  return "";
}

export function buildDownloadFilename(
  title?: string,
  fileUrl?: string,
  contentType?: string | null
): string {
  const urlExt = extractFileExtension(fileUrl);
  const mimeExt = extensionFromMimeType(contentType);
  const ext =
    (DOWNLOADABLE_EXTENSIONS.has(urlExt) ? urlExt : "") ||
    (DOWNLOADABLE_EXTENSIONS.has(mimeExt) ? mimeExt : "");

  const pathname = fileUrl ? getUrlPathname(fileUrl) : "";
  const rawBase = pathname.split("/").pop() || "";
  const decodedBase = (() => {
    try {
      return decodeURIComponent(rawBase);
    } catch {
      return rawBase;
    }
  })();

  const baseFromTitle = (title || "")
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, "")
    .replace(/\s+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);

  const baseFromUrl = decodedBase
    .replace(/\.[^.]+$/, "")
    .replace(/[<>:"/\\|?*\x00-\x1F]+/g, "")
    .replace(/\s+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 80);

  const stem = baseFromTitle || baseFromUrl || "BDS_Notice";
  return ext ? `${stem}.${ext}` : stem;
}

export interface NoticeAction {
  kind: "download" | "external";
  href: string;
  label: string;
  openInNewTab: boolean;
  downloadFilename?: string;
}

export function getNoticeAction(notice: {
  id?: string;
  title?: string;
  fileUrl?: string;
}): NoticeAction {
  const fileUrl = notice.fileUrl?.trim() || "";

  if (isDownloadableNoticeFile(fileUrl)) {
    const hasId = Boolean(notice.id && notice.id.trim());
    const isLocal = isLocalServerFile(fileUrl);
    const href = isLocal
      ? fileUrl
      : hasId
        ? `/api/notices/download?id=${encodeURIComponent(notice.id!.trim())}`
        : fileUrl;

    return {
      kind: "download",
      href,
      label: "Download Notice",
      openInNewTab: false,
      downloadFilename: buildDownloadFilename(notice.title, fileUrl),
    };
  }

  const externalHref = fileUrl || FALLBACK_FACEBOOK_URL;
  return {
    kind: "external",
    href: externalHref,
    label: "Open Circular",
    openInNewTab: externalHref.startsWith("http"),
  };
}
