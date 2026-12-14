import { NextResponse } from "next/server";
import { VERIFIED_ORG, getSiteUrl } from "@/lib/seo";

export async function GET() {
  const siteUrl = getSiteUrl();
  const body = [
    "/* TEAM */",
    `Organization: ${VERIFIED_ORG.name} (${VERIFIED_ORG.alternateName})`,
    `Slogan: ${VERIFIED_ORG.sloganBn} (${VERIFIED_ORG.sloganEn})`,
    `Chairman: ${VERIFIED_ORG.chairman}`,
    `Deputy Chairman: ${VERIFIED_ORG.deputyChairman}`,
    `Contact: ${VERIFIED_ORG.email}`,
    `Site: ${siteUrl}`,
    "",
    "/* SITE */",
    "Language: English / Bengali (en, bn)",
    "Standards: HTML5, CSS3, Schema.org JSON-LD, OpenGraph, llms.txt",
    "Platform: Next.js App Router + Rust Axum API",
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
