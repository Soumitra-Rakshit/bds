const ALLOWED_STATIC_PREFIXES = [
  "/images/",
  "/uploads/",
  "/bds-logo",
  "/og-image",
  "/icon",
  "/favicon",
  "/apple-touch-icon",
];

function isAllowedRemoteHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    host === "lh3.googleusercontent.com" ||
    host === "bddebaterssociety.org" ||
    host.endsWith(".bddebaterssociety.org") ||
    host === "bds.org.bd" ||
    host.endsWith(".bds.org.bd") ||
    host.endsWith(".supabase.co") ||
    host.endsWith(".fbcdn.net") ||
    host.endsWith(".fbsbx.com") ||
    host.endsWith(".onrender.com")
  );
}

/**
 * Checks whether an image source can be safely served via Next.js `<Image>`
 * optimization (AVIF/WebP + responsive `sizes`) matching `next.config.ts`.
 */
export function canOptimizeWithNextImage(src?: string | null): boolean {
  const trimmed = (src || "").trim();
  if (!trimmed) return false;

  const lower = trimmed.toLowerCase();
  if (lower.startsWith("data:") || lower.startsWith("blob:")) {
    return false;
  }

  if (trimmed.startsWith("/")) {
    const pathname = lower.split(/[?#]/)[0];
    if (pathname.endsWith(".svg")) {
      return false;
    }
    return ALLOWED_STATIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  }

  if (lower.startsWith("https://")) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.pathname.toLowerCase().endsWith(".svg")) {
        return false;
      }
      return isAllowedRemoteHostname(parsed.hostname);
    } catch {
      return false;
    }
  }

  return false;
}
