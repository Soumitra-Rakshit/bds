import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "BDS Tournaments",
  description:
    "Explore official Bangladesh Debaters Society (BDS) tournaments, including BDS Invitationals, division categories, schedules, and team pre-registration.",
  alternates: { canonical: "/events" },
  openGraph: {
    title: "BDS Tournaments | Bangladesh Debaters Society",
    description:
      "Explore official BDS tournaments, division categories, schedules, and team pre-registration.",
    url: "/events",
  },
  twitter: {
    card: "summary_large_image",
    title: "BDS Tournaments | Bangladesh Debaters Society",
    description:
      "Explore official BDS tournaments, division categories, schedules, and team pre-registration.",
  },
};

export default function EventsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
