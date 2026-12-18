import type { Metadata } from "next";
import {
  buildLeadershipJsonLd,
  buildPageMetadata,
  getPublishedCmsSnapshot,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const cms = await getPublishedCmsSnapshot();
  const count = cms.leadership.length;
  return buildPageMetadata({
    title: "Leadership & Executive Tenures",
    description: `Meet the Executive Panel and browse ${count > 0 ? `${count} ` : ""}past and current leadership tenures of the Bangladesh Debaters Society (BDS).`,
    path: "/leadership",
    keywords: [
      "BDS Leadership",
      "Bangladesh Debaters Society Executive Committee",
      "Zaman Apple",
      "Soumitra Rakshit",
    ],
  });
}

export default async function LeadershipLayout({ children }: { children: React.ReactNode }) {
  const cms = await getPublishedCmsSnapshot();
  const jsonLd = buildLeadershipJsonLd(cms.leadership);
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
