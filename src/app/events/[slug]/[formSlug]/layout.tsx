import type { Metadata } from "next";
import { absoluteUrl } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    alternates: {
      canonical: absoluteUrl(`/events/${slug}`),
    },
    robots: {
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    },
  };
}

export default function SingleEventFormLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
