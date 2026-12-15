import { NextResponse } from "next/server";
import { VERIFIED_ORG, absoluteUrl, getPublishedCmsSnapshot, getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();
  const cms = await getPublishedCmsSnapshot();

  const lines: string[] = [
    `# ${VERIFIED_ORG.name} (${VERIFIED_ORG.alternateName})`,
    "",
    `> ${cms.brand?.sloganBn || VERIFIED_ORG.sloganBn} (${cms.brand?.sloganEn || VERIFIED_ORG.sloganEn}) — Official bilingual digital platform of the Bangladesh Debaters Society.`,
    `Last-Updated: ${new Date().toISOString()}`,
    "",
    "## Organization",
    `- Name: ${VERIFIED_ORG.name} (${VERIFIED_ORG.alternateName})`,
    `- Slogan: ${cms.brand?.sloganBn || VERIFIED_ORG.sloganBn} / ${cms.brand?.sloganEn || VERIFIED_ORG.sloganEn}`,
    `- Chairman: ${VERIFIED_ORG.chairman}`,
    `- Deputy Chairman: ${VERIFIED_ORG.deputyChairman}`,
    `- Email: ${cms.contact?.email || VERIFIED_ORG.email}`,
    `- Official Facebook: ${VERIFIED_ORG.facebook}`,
    `- Website: ${siteUrl}`,
    "",
    "## Public Pages",
    `- [Home](${absoluteUrl("/")}) — Institutional overview, BDS Tournaments spotlight, and recent notices.`,
    `- [BDS Tournaments](${absoluteUrl("/events")}) — Official BDS championships (${cms.tournaments.length} published).`,
    `- [External Tournaments](${absoluteUrl("/tournaments")}) — Verified national debate circuit calendar (${cms.circuitTournaments.length} verified).`,
    `- [Notices & Circulars](${absoluteUrl("/notices")}) — Official announcements and circulars (${cms.notices.length} published).`,
    `- [Resources & Motions](${absoluteUrl("/resources")}) — Debate guidelines, rulebooks, and motion archives (${cms.resources.length} published).`,
    `- [Leadership & Tenures](${absoluteUrl("/leadership")}) — Executive panel and historical tenures (${cms.leadership.length} records).`,
    `- [Contact](${absoluteUrl("/contact")}) — Institutional inquiries and affiliations.`,
    "",
    "## Machine-Readable Discovery",
    `- [Full AI Context](${absoluteUrl("/llms-full.txt")})`,
    `- [XML Sitemap](${absoluteUrl("/sitemap.xml")})`,
    `- [Robots Policy](${absoluteUrl("/robots.txt")})`,
    "",
  ];

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=180, stale-while-revalidate=300",
    },
  });
}
