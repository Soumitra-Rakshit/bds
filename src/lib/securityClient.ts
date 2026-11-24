"use client";

function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : "";
}

export async function getCsrfToken(): Promise<string> {
  const existing = readCookie("bds_csrf");
  if (existing) return existing;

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
  const headers = new Headers(init.headers || {});

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = await getCsrfToken();
    if (csrf) {
      headers.set("X-CSRF-Token", csrf);
    }
  }

  return fetch(input, {
    ...init,
    credentials: "same-origin",
    headers,
  });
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
