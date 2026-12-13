import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Debate Resources & Motions",
  description:
    "Access official Bangladesh Debaters Society guidelines, debate rules, motion archives, and educational resources.",
  alternates: { canonical: "/resources" },
  openGraph: {
    title: "Debate Resources & Motions | Bangladesh Debaters Society",
    description:
      "Access official BDS guidelines, debate rules, motion archives, and educational resources.",
    url: "/resources",
  },
  twitter: {
    card: "summary_large_image",
    title: "Debate Resources & Motions | Bangladesh Debaters Society",
    description:
      "Access official BDS guidelines, debate rules, motion archives, and educational resources.",
  },
};

export default function ResourcesLayout({ children }: { children: React.ReactNode }) {
  return children;
}
