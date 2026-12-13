import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Leadership & Executive Tenures",
  description:
    "Meet the Executive Panel and browse past and current leadership tenures of the Bangladesh Debaters Society (BDS).",
  alternates: { canonical: "/leadership" },
  openGraph: {
    title: "Leadership & Executive Tenures | Bangladesh Debaters Society",
    description:
      "Meet the Executive Panel and browse leadership tenures of the Bangladesh Debaters Society.",
    url: "/leadership",
  },
  twitter: {
    card: "summary_large_image",
    title: "Leadership & Executive Tenures | Bangladesh Debaters Society",
    description:
      "Meet the Executive Panel and browse leadership tenures of the Bangladesh Debaters Society.",
  },
};

export default function LeadershipLayout({ children }: { children: React.ReactNode }) {
  return children;
}
