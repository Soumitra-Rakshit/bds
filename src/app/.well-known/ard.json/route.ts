import { NextRequest, NextResponse } from "next/server";
import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

function resolveOrigin(req: NextRequest): string {
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}`;
  }
  if (req.nextUrl?.origin && req.nextUrl.origin !== "null") {
    return req.nextUrl.origin;
  }
  return getSiteUrl();
}

export async function GET(req: NextRequest) {
  const origin = resolveOrigin(req).replace(/\/$/, "");
  let publisherHost = "bddebaterssociety.org";
  try {
    publisherHost = new URL(origin).hostname.toLowerCase();
  } catch {
    publisherHost = "bddebaterssociety.org";
  }

  const manifest = {
    specVersion: "1.0",
    entries: [
      {
        identifier: `urn:air:${publisherHost}:public:bds-platform-guide`,
        displayName: "Bangladesh Debaters Society (BDS) Platform Context",
        description:
          "Official bilingual institutional guide, active BDS Tournaments, verified national debate circuit calendar, official notices, executive leadership tenures, and debate resources.",
        type: "application/agent-skills+md",
        url: `${origin}/llms-full.txt`,
        version: "1.0.0",
        representativeQueries: [
          "Upcoming debate tournaments and pre-registration in Bangladesh",
          "Official notices and circulars from Bangladesh Debaters Society",
          "Bangladesh Debaters Society executive committee and leadership tenures",
          "Debate rulebooks, motion archives, and adjudication resources",
        ],
        capabilities: [
          "TournamentDiscovery",
          "CircuitCalendar",
          "OfficialNotices",
          "DebateResources",
          "LeadershipDirectory",
        ],
        tags: ["bangladesh", "debate", "tournaments", "bds", "education"],
      },
    ],
  };

  return new NextResponse(JSON.stringify(manifest, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/ai-catalog+json; charset=utf-8",
      "Cache-Control": "public, max-age=300, stale-while-revalidate=600",
    },
  });
}
