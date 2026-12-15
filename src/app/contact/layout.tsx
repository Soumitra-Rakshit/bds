import type { Metadata } from "next";
import { buildContactJsonLd, buildPageMetadata, serializeJsonLd } from "@/lib/seo";

export const revalidate = 3600;

export const metadata: Metadata = buildPageMetadata({
  title: "Contact BDS",
  description:
    "Reach the Bangladesh Debaters Society Executive Panel for institutional collaborations, club affiliation, tournament inquiries, and adjudication queries.",
  path: "/contact",
  keywords: [
    "Contact BDS",
    "Bangladesh Debaters Society Email",
    "Debate Club Affiliation Bangladesh",
  ],
});

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  const jsonLd = buildContactJsonLd();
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
