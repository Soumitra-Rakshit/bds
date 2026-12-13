import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "External Tournaments & Circuit Directory",
  description:
    "Browse upcoming debate tournaments across Bangladesh, filter by Open, IC, IS, ISC, and ISC Open divisions, or submit your tournament to the national circuit calendar.",
  alternates: { canonical: "/tournaments" },
  openGraph: {
    title: "External Tournaments & Circuit Directory | Bangladesh Debaters Society",
    description:
      "Browse upcoming debate tournaments across Bangladesh or submit your tournament to the national circuit calendar.",
    url: "/tournaments",
  },
  twitter: {
    card: "summary_large_image",
    title: "External Tournaments & Circuit Directory | Bangladesh Debaters Society",
    description:
      "Browse upcoming debate tournaments across Bangladesh or submit your tournament to the national circuit calendar.",
  },
};

export default function TournamentsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
