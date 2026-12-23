import crypto from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { CMS_CACHE_TAGS, invalidatePublishedCmsSnapshotCache } from "@/lib/seo";

export const dynamic = "force-dynamic";

const RUST_BACKEND_URL = (process.env.RUST_BACKEND_URL || "http://127.0.0.1:8080").replace(/\/+$/, "");

const DEFAULT_PUBLIC_PATHS = [
  "/",
  "/events",
  "/tournaments",
  "/notices",
  "/leadership",
  "/resources",
  "/contact",
];

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length === 0 || bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

async function isAuthorizedRequest(request: NextRequest): Promise<boolean> {
  const providedSecret = request.headers.get("x-bds-revalidate-secret")?.trim() || "";
  if (providedSecret) {
    const candidates = [
      process.env.BDS_REVALIDATE_SECRET?.trim(),
      process.env.BDS_INTERNAL_PROXY_KEY?.trim(),
    ].filter((val): val is string => Boolean(val));
    if (candidates.some((expected) => constantTimeEquals(providedSecret, expected))) {
      return true;
    }
  }

  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) {
    return false;
  }

  const headers: Record<string, string> = {
    cookie: cookieHeader,
  };
  const internalKey = process.env.BDS_INTERNAL_PROXY_KEY?.trim();
  if (internalKey) {
    headers["x-bds-internal-proxy"] = internalKey;
  }
  for (const h of ["x-bds-client-ip", "x-forwarded-for", "x-real-ip", "user-agent"]) {
    const val = request.headers.get(h);
    if (val) {
      headers[h] = val;
    }
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${RUST_BACKEND_URL}/api/auth/session`, {
      method: "GET",
      headers,
      cache: "no-store",
      signal: controller.signal,
    }).finally(() => clearTimeout(timer));

    if (!res.ok) {
      return false;
    }
    const json = (await res.json().catch(() => null)) as { authenticated?: boolean } | null;
    return json?.authenticated === true;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const authorized = await isAuthorizedRequest(request);
  if (!authorized) {
    return NextResponse.json(
      { success: false, error: "Unauthorized." },
      {
        status: 401,
        headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" },
      }
    );
  }

  let body: { keys?: unknown; paths?: unknown; tags?: unknown } = {};
  try {
    const raw = await request.text();
    if (raw.trim()) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        body = parsed as { keys?: unknown; paths?: unknown; tags?: unknown };
      }
    }
  } catch {
    body = {};
  }

  invalidatePublishedCmsSnapshotCache();

  const tagSet = new Set<string>(["cms"]);
  const pathSet = new Set<string>();
  let revalidateRootLayout = false;
  let revalidateEventsSlugLayout = false;

  const keys = Array.isArray(body.keys)
    ? body.keys.filter((k): k is string => typeof k === "string" && k.trim().length > 0)
    : [];

  if (keys.length > 0) {
    for (const key of keys) {
      switch (key) {
        case "tournaments":
        case "tournamentForms":
          tagSet.add("events");
          pathSet.add("/");
          pathSet.add("/events");
          revalidateEventsSlugLayout = true;
          break;
        case "circuitTournaments":
          tagSet.add("tournaments");
          pathSet.add("/");
          pathSet.add("/tournaments");
          break;
        case "notices":
          tagSet.add("notices");
          pathSet.add("/");
          pathSet.add("/notices");
          break;
        case "leadership":
        case "leadershipTenures":
        case "leadershipTenurePanels":
          tagSet.add("leadership");
          pathSet.add("/");
          pathSet.add("/leadership");
          break;
        case "resources":
          tagSet.add("resources");
          pathSet.add("/resources");
          break;
        case "brand":
        case "contact":
        case "socials":
        case "heroMemories":
          revalidateRootLayout = true;
          break;
        default:
          break;
      }
    }
  } else {
    for (const tag of CMS_CACHE_TAGS) {
      tagSet.add(tag);
    }
    for (const p of DEFAULT_PUBLIC_PATHS) {
      pathSet.add(p);
    }
    revalidateRootLayout = true;
    revalidateEventsSlugLayout = true;
  }

  if (Array.isArray(body.paths)) {
    for (const p of body.paths) {
      if (
        typeof p === "string" &&
        p.startsWith("/") &&
        !p.startsWith("//") &&
        !p.startsWith("/admin") &&
        p.length <= 256
      ) {
        pathSet.add(p);
      }
    }
  }

  if (Array.isArray(body.tags)) {
    for (const t of body.tags) {
      if (typeof t === "string" && t.trim().length > 0 && t.trim().length <= 64) {
        tagSet.add(t.trim());
      }
    }
  }

  const revalidatedTags = Array.from(tagSet);
  const revalidatedPaths = Array.from(pathSet);

  for (const tag of revalidatedTags) {
    revalidateTag(tag, { expire: 0 });
  }
  for (const p of revalidatedPaths) {
    revalidatePath(p);
  }
  if (revalidateEventsSlugLayout) {
    revalidatePath("/events/[slug]", "layout");
  }
  if (revalidateRootLayout) {
    revalidatePath("/", "layout");
  }

  return NextResponse.json(
    {
      success: true,
      revalidated: true,
      tags: revalidatedTags,
      paths: revalidatedPaths,
      timestamp: Date.now(),
    },
    {
      headers: { "Cache-Control": "no-store, max-age=0, must-revalidate" },
    }
  );
}
