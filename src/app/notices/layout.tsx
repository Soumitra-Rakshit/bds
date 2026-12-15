import type { Metadata } from "next";
import {
  buildNoticesListJsonLd,
  buildPageMetadata,
  getPublishedCmsSnapshot,
  serializeJsonLd,
} from "@/lib/seo";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const cms = await getPublishedCmsSnapshot();
  const latest = cms.notices[0];
  const suffix = latest ? ` Latest: ${latest.title}.` : "";
  return buildPageMetadata({
    title: "Official Notices & Circulars",
    description: `Read official circulars, tournament announcements, adjudication updates, and election notices from the Bangladesh Debaters Society.${suffix}`,
    path: "/notices",
    keywords: [
      "BDS Notices",
      "Bangladesh Debaters Society Circulars",
      "Debate Announcements Bangladesh",
    ],
  });
}

export default async function NoticesLayout({ children }: { children: React.ReactNode }) {
  const cms = await getPublishedCmsSnapshot();
  const jsonLd = buildNoticesListJsonLd(cms.notices);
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
