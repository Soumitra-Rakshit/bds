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

export function generateChallenge(): { question: string; token: string } {
  const a = Math.floor(Math.random() * 8) + 2;
  const b = Math.floor(Math.random() * 8) + 1;
  const ans = a + b;
  const ts = Date.now();
  const payload = `${a}:${b}:${ans}:${ts}`;
  const sig = crypto.createHmac("sha256", CHALLENGE_SECRET).update(payload).digest("hex").slice(0, 16);
  const token = Buffer.from(`${payload}:${sig}`).toString("base64");

  return {
    question: `${a} + ${b}`,
    token,
  };
}

export function verifyChallenge(token: string, userAnswer: string): { valid: boolean; error?: string } {
  if (!token || typeof token !== "string") {
    return { valid: false, error: "Missing security verification challenge." };
  }

  try {
    const raw = Buffer.from(token, "base64").toString("utf8");
    const [a, b, ans, tsStr, sig] = raw.split(":");
    if (!a || !b || !ans || !tsStr || !sig) {
      return { valid: false, error: "Invalid challenge token format." };
    }

    const payload = `${a}:${b}:${ans}:${tsStr}`;
    const expectedSig = crypto.createHmac("sha256", CHALLENGE_SECRET).update(payload).digest("hex").slice(0, 16);

    if (sig !== expectedSig) {
      return { valid: false, error: "Tampered or forged challenge token." };
    }

    const ts = parseInt(tsStr, 10);
    const elapsed = Date.now() - ts;

    // Bot speed trap: submissions faster than 2.0s are automated
    if (elapsed < 2000) {
      return { valid: false, error: "Form submitted too rapidly (automated bot speed trap triggered)." };
    }

    // Expiration: tokens expire after 15 minutes
    if (elapsed > 15 * 60 * 1000) {
      return { valid: false, error: "Verification challenge expired. Please refresh the page and try again." };
    }

    const expectedAnswer = parseInt(ans, 10);
    const parsedUserAnswer = parseInt(userAnswer.trim(), 10);

    if (isNaN(parsedUserAnswer) || parsedUserAnswer !== expectedAnswer) {
      return { valid: false, error: "Human verification failed. Please check your math answer." };
    }

    return { valid: true };
  } catch (err) {
    return { valid: false, error: "Invalid challenge verification signature." };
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
