import { NextResponse } from "next/server";
import { VERIFIED_ORG, getPublishedCmsSnapshot, getSiteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function GET() {
  const siteUrl = getSiteUrl();
  const cms = await getPublishedCmsSnapshot();
  const contactEmail = cms.contact?.email || VERIFIED_ORG.email;
  const body = `/* ORGANIZATION */

Organization: Bangladesh Debaters Society (BDS)
Slogan: বিতর্ক হোক সবার জন্য উন্মুক্ত (Debate Open For All)
Website: ${siteUrl}
Contact: ${contactEmail}


/* DESIGN & DEVELOPMENT */

Designed & Developed By: Soumitra Rakshit
Role: Website Designer & Full-Stack Developer

Development Credit:
Entire website independently designed and developed by Soumitra Rakshit, covering planning, UI/UX design, frontend and backend development, technical implementation, and deployment.

About the Developer:
Soumitra Rakshit is a web developer, blogger, and content creator based in Dhaka, Bangladesh. He works on building modern, responsive, and functional digital experiences, with interests in website development, optimization, maintenance, and digital creativity.

Portfolio: https://soumitrarakshit.com


/* DOMAIN FUNDING */

Domain registration and associated domain costs provided by Bangladesh Debaters Society (BDS).


/* TECHNICAL INFORMATION */

Languages: English / Bengali (en, bn)
Standards: HTML5, CSS3, Schema.org JSON-LD, Open Graph, llms.txt


/* SECURITY & PRIVACY */

Security Contact: ${contactEmail}

No private credentials, authentication secrets, confidential information, or internal infrastructure details are published in this file.
`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
