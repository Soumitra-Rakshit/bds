import { NextResponse } from "next/server";
import { VERIFIED_ORG, absoluteUrl, getPublishedCmsSnapshot } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const cms = await getPublishedCmsSnapshot();
  const contactEmail = cms.contact?.email || VERIFIED_ORG.email;
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const body = [
    `Contact: mailto:${contactEmail}`,
    `Contact: ${absoluteUrl("/contact")}`,
    `Canonical: ${absoluteUrl("/.well-known/security.txt")}`,
    "Preferred-Languages: en, bn",
    `Expires: ${expires}`,
    "",
  ].join("\n");

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=1800, stale-while-revalidate=3600",
    },
  });
}
