import { NextResponse } from "next/server";
import { getEventSlug, getTournamentCategories } from "@/content/siteContent";
import {
  VERIFIED_ORG,
  absoluteUrl,
  getExecutivePair,
  getPublishedCmsSnapshot,
  getSiteUrl,
} from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();
  const cms = await getPublishedCmsSnapshot();
  const exec = getExecutivePair(cms.leadership);

  const sections: string[] = [
    `# ${VERIFIED_ORG.name} (${VERIFIED_ORG.alternateName}) — Full Public Catalog`,
    "",
    `> ${cms.brand?.sloganBn || VERIFIED_ORG.sloganBn} (${cms.brand?.sloganEn || VERIFIED_ORG.sloganEn})`,
    `Last-Updated: ${new Date().toISOString()}`,
    "",
    `Canonical URL: ${siteUrl}`,
    `Contact Email: ${cms.contact?.email || VERIFIED_ORG.email}`,
    `Official Facebook: ${VERIFIED_ORG.facebook}`,
    `Executive Leadership: Chairman ${exec.chairman}, Deputy Chairman ${exec.deputyChairman}`,
    "",
    `## BDS Tournaments (${cms.tournaments.length})`,
    `URL: ${absoluteUrl("/events")}`,
    "",
    ...cms.tournaments.map(
      (t) =>
        `- **${t.title}** (${t.status}) — URL: ${absoluteUrl(`/events/${getEventSlug(t)}`)}; Format: ${t.format || "AP"}; Categories: ${getTournamentCategories(t).join(", ")}; Dates: ${t.startDate}${t.endDate ? ` to ${t.endDate}` : ""}; Venue: ${t.isLocationTba ? "TBA" : t.venue || "Bangladesh"}`
    ),
    "",
    `## Verified External Circuit Tournaments (${cms.circuitTournaments.length})`,
    `URL: ${absoluteUrl("/tournaments")}`,
    "",
    ...cms.circuitTournaments.map(
      (c) =>
        `- **${c.title}** — Organizer: ${c.organizer}; Venue: ${c.venue || "Bangladesh"}; Category: ${c.category}; Dates: ${c.startDate}${c.endDate ? ` to ${c.endDate}` : ""}`
    ),
    "",
    `## Official Notices & Circulars (${cms.notices.length})`,
    `URL: ${absoluteUrl("/notices")}`,
    "",
    ...cms.notices.map(
      (n) => `- **${n.title}** (${n.date}${n.category ? ` · ${n.category}` : ""}) — ${n.summary}`
    ),
    "",
    `## Debate Resources & Motions (${cms.resources.length})`,
    `URL: ${absoluteUrl("/resources")}`,
    "",
    ...cms.resources.map(
      (r) => `- **${r.title}** (${r.category} · ${r.format}) — ${r.description}`
    ),
    "",
    `## Executive Leadership & Tenures (${cms.leadership.length})`,
    `URL: ${absoluteUrl("/leadership")}`,
    "",
    ...cms.leadership.map(
      (m) => `- **${m.name}** — ${m.role}${m.institution ? ` · ${m.institution}` : ""} (${m.tenure})`
    ),
    "",
  ];

  return new NextResponse(sections.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=180, stale-while-revalidate=300",
    },
  });
}
