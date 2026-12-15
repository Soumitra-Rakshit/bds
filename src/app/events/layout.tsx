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
  const count = cms.tournaments.length;
  return buildPageMetadata({
    title: "BDS Tournaments",
    description: `Explore ${count > 0 ? `${count} ` : ""}official Bangladesh Debaters Society (BDS) tournaments, including BDS Invitationals, Open, IC, IS, ISC, and ISC Open divisions, schedules, and team pre-registration.`,
    path: "/events",
    keywords: [
      "BDS Tournaments",
      "BDS Invitationals",
      "Bangladesh Debaters Society",
      "Asian Parliamentary 3v3",
      "Debate Pre-Registration",
    ],
  });
}

export default async function EventsLayout({ children }: { children: React.ReactNode }) {
  const cms = await getPublishedCmsSnapshot();
  const jsonLd = buildEventsListJsonLd("BDS Tournaments", "/events", cms.tournaments);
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
