import type { Metadata } from "next";
import {
  buildPageMetadata,
  buildResourcesListJsonLd,
  getPublishedCmsSnapshot,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const cms = await getPublishedCmsSnapshot();
  const count = cms.resources.length;
  return buildPageMetadata({
    title: "Debate Resources & Motions",
    description: `Access ${count > 0 ? `${count} ` : ""}official Bangladesh Debaters Society guidelines, debate rules, motion archives, and educational resources.`,
    path: "/resources",
    keywords: [
      "BDS Resources",
      "Debate Motion Archive",
      "Asian Parliamentary Rulebook",
      "Bangladesh Debaters Society",
    ],
  });
}

export default async function ResourcesLayout({ children }: { children: React.ReactNode }) {
  const cms = await getPublishedCmsSnapshot();
  const jsonLd = buildResourcesListJsonLd(cms.resources);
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
