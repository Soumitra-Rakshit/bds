import type { Metadata } from "next";
import {
  buildEventsListJsonLd,
  buildPageMetadata,
  getPublishedCmsSnapshot,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const cms = await getPublishedCmsSnapshot();
  const count = cms.circuitTournaments.length;
  return buildPageMetadata({
    title: "External Tournaments & Circuit Directory",
    description: `Browse ${count > 0 ? `${count} verified ` : ""}upcoming debate tournaments across Bangladesh, filter by Open, IC, IS, ISC, and ISC Open divisions, or submit your tournament to the national circuit calendar.`,
    path: "/tournaments",
    keywords: [
      "Bangladesh Debate Calendar",
      "External Debate Tournaments",
      "Bangladesh Debaters Society",
      "Debate Circuit Directory",
    ],
  });
}

export default async function TournamentsLayout({ children }: { children: React.ReactNode }) {
  const cms = await getPublishedCmsSnapshot();
  const jsonLd = buildEventsListJsonLd(
    "External Tournaments & Circuit Directory",
    "/tournaments",
    cms.circuitTournaments
  );
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      {children}
    </>
  );
}
