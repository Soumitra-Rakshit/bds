import { NextResponse } from "next/server";
import { VERIFIED_ORG, absoluteUrl } from "@/lib/seo";

export async function GET() {
  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString();
  const body = [
    `Contact: mailto:${VERIFIED_ORG.email}`,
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
      "Cache-Control": "public, max-age=86400",
    },
  });
}
