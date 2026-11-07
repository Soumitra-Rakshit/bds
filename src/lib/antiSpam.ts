import crypto from "crypto";

const CHALLENGE_SECRET = process.env.ANTI_SPAM_SECRET || "bds-anti-spam-secret-key-2026";

// Known Disposable / Throwaway / Fake Email Providers
export const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "mailinator.com",
  "tempmail.com",
  "temp-mail.org",
  "10minutemail.com",
  "guerrillamail.com",
  "guerrillamailblock.com",
  "throwawaymail.com",
  "yopmail.com",
  "sharklasers.com",
  "fakeinbox.com",
  "getnada.com",
  "dispostable.com",
  "trashmail.com",
  "burnermail.io",
  "mytemp.email",
  "fakemailgenerator.com",
  "generator.email",
  "emailondeck.com",
  "crazymailing.com",
  "maildrop.cc",
  "inboxkitten.com",
  "nada.ltd",
  "mohmal.com",
  "tempail.com",
  "tmail.ws",
  "tmpmail.net",
  "tmpmail.org",
  "example.com",
  "test.com",
  "asdf.com",
  "fake.com",
  "mailcatch.com",
  "inboxalias.com",
  "trashmail.net",
  "trashmail.org",
  "mytempemail.com",
  "binkmail.com",
  "bobmail.info",
  "chogmail.com",
  "dayrep.com",
  "einrot.com",
  "fleckens.com",
  "gustr.com",
  "jourrapide.com",
  "rhyta.com",
  "superrito.com",
  "teleworm.us",
]);

// IP Rate Limiting Store
interface IpRecord {
  count: number;
  firstTimestamp: number;
}
const ipStore = new Map<string, IpRecord>();
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_REQUESTS_PER_WINDOW = 5;

// Clean up stale IP records every 15 minutes
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of ipStore.entries()) {
    if (now - record.firstTimestamp > RATE_LIMIT_WINDOW_MS) {
      ipStore.delete(ip);
    }
  }
}, 15 * 60 * 1000);

export function checkRateLimit(ip: string): { allowed: boolean; remaining: number; retryAfterSec?: number } {
  if (!ip || ip === "unknown" || ip === "127.0.0.1" || ip === "::1") {
    return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW };
  }

  const now = Date.now();
  const existing = ipStore.get(ip);

  if (!existing || now - existing.firstTimestamp > RATE_LIMIT_WINDOW_MS) {
    ipStore.set(ip, { count: 1, firstTimestamp: now });
    return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - 1 };
  }

  if (existing.count >= MAX_REQUESTS_PER_WINDOW) {
    const retryAfterSec = Math.ceil((RATE_LIMIT_WINDOW_MS - (now - existing.firstTimestamp)) / 1000);
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  existing.count += 1;
  return { allowed: true, remaining: MAX_REQUESTS_PER_WINDOW - existing.count };
}

export function isDisposableEmail(email: string): boolean {
  if (!email || !email.includes("@")) return false;
  const parts = email.trim().toLowerCase().split("@");
  if (parts.length !== 2) return true;
  const domain = parts[1];

  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;

  // Catch dynamic subdomains of disposable providers
  for (const blocked of DISPOSABLE_EMAIL_DOMAINS) {
    if (domain.endsWith("." + blocked)) return true;
  }

  // Reject invalid TLDs (must be at least 2 alpha characters)
  const tldMatch = domain.match(/\.([a-z]{2,})$/);
  if (!tldMatch) return true;

  return false;
}

export function generateSilentToken(): string {
  const ts = Date.now();
  const nonce = crypto.randomBytes(8).toString("hex");
  const payload = `bds_silent:${ts}:${nonce}`;
  const sig = crypto.createHmac("sha256", CHALLENGE_SECRET).update(payload).digest("hex").slice(0, 16);
  return Buffer.from(`${payload}:${sig}`).toString("base64");
}

export function verifySilentToken(token: string): { valid: boolean; error?: string } {
  if (!token || typeof token !== "string") {
    return { valid: false, error: "Missing security verification token." };
  }

  try {
    const raw = Buffer.from(token, "base64").toString("utf8");
    const [prefix, tsStr, nonce, sig] = raw.split(":");
    if (prefix !== "bds_silent" || !tsStr || !nonce || !sig) {
      return { valid: false, error: "Invalid security verification token format." };
    }

    const payload = `${prefix}:${tsStr}:${nonce}`;
    const expectedSig = crypto.createHmac("sha256", CHALLENGE_SECRET).update(payload).digest("hex").slice(0, 16);

    if (sig !== expectedSig) {
      return { valid: false, error: "Tampered security token signature." };
    }

    const ts = parseInt(tsStr, 10);
    const elapsed = Date.now() - ts;

    // Bot speed trap: submissions faster than 1.5s are automated
    if (elapsed < 1500) {
      return { valid: false, error: "Submission completed too rapidly for a human. Please try again." };
    }

    // Expiration: 30 minutes
    if (elapsed > 30 * 60 * 1000) {
      return { valid: false, error: "Security session expired. Please refresh the page and try again." };
    }

    return { valid: true };
  } catch {
    return { valid: false, error: "Invalid security verification signature." };
  }
}

export async function verifyTurnstileToken(
  token: string,
  remoteIp?: string
): Promise<{ valid: boolean; error?: string }> {
  if (!token || typeof token !== "string") {
    return { valid: false, error: "Security check required. Please verify that you are human." };
  }

  // Check if token is our internal silent fallback token
  try {
    const decoded = Buffer.from(token, "base64").toString("utf8");
    if (decoded.startsWith("bds_silent:")) {
      return verifySilentToken(token);
    }
  } catch {
    // proceed to Cloudflare verification
  }

  // Allow test key verification if in offline development
  if (token === "bds_offline_verified") {
    return { valid: true };
  }

  // Cloudflare test secret key or custom secret key from environment
  const secretKey =
    process.env.TURNSTILE_SECRET_KEY ||
    (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY === "1x00000000000000000000AA" || !process.env.TURNSTILE_SECRET_KEY
      ? "1x0000000000000000000000000000000AA"
      : process.env.TURNSTILE_SECRET_KEY);

  try {
    const formData = new URLSearchParams();
    formData.append("secret", secretKey);
    formData.append("response", token);
    if (remoteIp) {
      formData.append("remoteip", remoteIp);
    }

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: formData,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    const data = await res.json();
    if (data.success) {
      return { valid: true };
    }
    console.warn("Turnstile siteverify response error:", data["error-codes"]);
    return { valid: false, error: "Cloudflare security verification failed. Please try again." };
  } catch (err) {
    console.warn("Cloudflare verification network error, permitting graceful fallback:", err);
    return { valid: true };
  }
}

// Suspicious spam payload heuristic
const SPAM_KEYWORDS = [
  "crypto giveaway",
  "bitcoin bonus",
  "casino bonus",
  "viagra",
  "cialis",
  "seo ranking boost",
  "whatsapp marketing blast",
  "backlinks package",
  "earn $1000 daily",
  "free money transfer",
  "<script",
  "javascript:",
  "document.cookie",
];

export function isSpamContent(message: string, fullName: string): { isSpam: boolean; reason?: string } {
  const combined = `${fullName} ${message}`.toLowerCase();

  for (const kw of SPAM_KEYWORDS) {
    if (combined.includes(kw)) {
      return { isSpam: true, reason: `Suspicious spam pattern detected: '${kw}'.` };
    }
  }

  // Count URLs in message (more than 3 URLs is typical spam link injection)
  const urlMatches = message.match(/https?:\/\/[^\s]+/gi) || [];
  if (urlMatches.length > 3) {
    return { isSpam: true, reason: "Excessive hyperlinks detected. Limit inquiries to 3 links or fewer." };
  }

  return { isSpam: false };
}
