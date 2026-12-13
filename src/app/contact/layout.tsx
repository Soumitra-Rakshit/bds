import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact BDS",
  description:
    "Reach the Bangladesh Debaters Society Executive Panel for institutional collaborations, club affiliation, tournament inquiries, and adjudication queries.",
  alternates: { canonical: "/contact" },
  openGraph: {
    title: "Contact BDS | Bangladesh Debaters Society",
    description:
      "Reach the Bangladesh Debaters Society Executive Panel for collaborations, club affiliation, and tournament inquiries.",
    url: "/contact",
  },
  twitter: {
    card: "summary_large_image",
    title: "Contact BDS | Bangladesh Debaters Society",
    description:
      "Reach the Bangladesh Debaters Society Executive Panel for collaborations, club affiliation, and tournament inquiries.",
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
