import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Official Notices & Circulars",
  description:
    "Read official circulars, tournament announcements, adjudication updates, and election notices from the Bangladesh Debaters Society.",
  alternates: { canonical: "/notices" },
  openGraph: {
    title: "Official Notices & Circulars | Bangladesh Debaters Society",
    description:
      "Read official circulars, tournament announcements, and adjudication updates from the Bangladesh Debaters Society.",
    url: "/notices",
  },
  twitter: {
    card: "summary_large_image",
    title: "Official Notices & Circulars | Bangladesh Debaters Society",
    description:
      "Read official circulars, tournament announcements, and adjudication updates from the Bangladesh Debaters Society.",
  },
};

export default function NoticesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
