"use client";

function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : "";
}

export async function getCsrfToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh) {
    const existing = readCookie("bds_csrf");
    if (existing) return existing;
  }

  try {
    const res = await fetch("/api/auth/csrf", {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.csrfToken) return data.csrfToken;
    }
  } catch {
    // ignore
  }
  return readCookie("bds_csrf");
}

export async function secureFetch(
  input: RequestInfo | URL,
  init: RequestInit = {}
): Promise<Response> {
  const method = (init.method || "GET").toUpperCase();
  const isMutating = ["POST", "PUT", "PATCH", "DELETE"].includes(method);
  const headers = new Headers(init.headers || {});

  if (isMutating) {
    const csrf = await getCsrfToken();
    if (csrf) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  const res = await fetch(input, {
    ...init,
    credentials: "same-origin",
    headers,
  });

  if (res.status === 403 && isMutating) {
    const freshCsrf = await getCsrfToken(true);
    if (freshCsrf) {
      const retryHeaders = new Headers(init.headers || {});
      retryHeaders.set("X-CSRF-Token", freshCsrf);
      return fetch(input, {
        ...init,
        credentials: "same-origin",
        headers: retryHeaders,
      });
    }
  }

  return res;
}

function hasLeadingZeroBits(bytes: Uint8Array, bits: number): boolean {
  const fullBytes = Math.floor(bits / 8);
  const remBits = bits % 8;
  for (let i = 0; i < fullBytes; i++) {
    if (bytes[i] !== 0) return false;
  }
  if (remBits > 0) {
    const mask = (0xff << (8 - remBits)) & 0xff;
    if ((bytes[fullBytes] & mask) !== 0) return false;
  }
  return true;
}

export async function solveProofOfWork(
  challenge: string,
  difficulty: number = 16
): Promise<string> {
  const encoder = new TextEncoder();
  let nonce = 0;

  while (true) {
    for (let batch = 0; batch < 250; batch++) {
      const candidate = nonce.toString(36);
      const data = encoder.encode(`${challenge}:${candidate}`);
      const digest = await window.crypto.subtle.digest("SHA-256", data);
      if (hasLeadingZeroBits(new Uint8Array(digest), difficulty)) {
        return candidate;
      }
      nonce++;
    }
    // Yield to UI thread between batches
    await new Promise((r) => setTimeout(r, 0));
  }
}

export function safeHref(raw?: string | null, fallback = "#"): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return fallback;
  if (
    (trimmed.startsWith("/") && !trimmed.startsWith("//")) ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("?")
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol === "https:" ||
      parsed.protocol === "http:" ||
      parsed.protocol === "mailto:" ||
      parsed.protocol === "tel:"
    ) {
      return trimmed;
    }
  } catch {
    // fall through to fallback
  }
  return fallback;
}
