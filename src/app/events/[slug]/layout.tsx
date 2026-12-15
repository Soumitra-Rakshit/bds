import type { Metadata } from "next";
import { findTournamentBySlug, getEventSlug } from "@/content/siteContent";
import {
  buildPageMetadata,
  buildSingleEventJsonLd,
  getPublishedCmsSnapshot,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 300;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cms = await getPublishedCmsSnapshot();
  const tournament = findTournamentBySlug(cms.tournaments, slug);
  if (!tournament) {
    return buildPageMetadata({
      title: "Event Not Found",
      description: "This tournament link may have changed or been removed.",
      path: `/events/${slug}`,
      noIndex: true,
    });
  }
  const canonicalSlug = getEventSlug(tournament);
  const desc =
    tournament.description?.trim() ||
    `${tournament.title} (${tournament.status}) — Official Bangladesh Debaters Society tournament.`;
  return buildPageMetadata({
    title: tournament.title,
    description: desc.slice(0, 160),
    path: `/events/${canonicalSlug}`,
    keywords: [
      tournament.title,
      "BDS Tournaments",
      "Bangladesh Debaters Society",
      tournament.format || "AP",
    ],
  });
}

export default async function SingleEventLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cms = await getPublishedCmsSnapshot();
  const tournament = findTournamentBySlug(cms.tournaments, slug);

  return (
    <>
      {tournament && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: serializeJsonLd(buildSingleEventJsonLd(tournament)),
          }}
        />
      )}
      {children}
    </>
  );
}
