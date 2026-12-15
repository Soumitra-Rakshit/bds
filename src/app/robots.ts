import type { MetadataRoute } from "next";
import { getSiteUrl } from "@/lib/seo";

const DISALLOWED_PATHS = ["/admin", "/api/", "/form/"];

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl();
  return {
    rules: [
      { userAgent: "Googlebot", allow: "/", disallow: DISALLOWED_PATHS },
      { userAgent: "Bingbot", allow: "/", disallow: DISALLOWED_PATHS },
      { userAgent: "OAI-SearchBot", allow: "/", disallow: DISALLOWED_PATHS },
      { userAgent: "GPTBot", allow: "/", disallow: DISALLOWED_PATHS },
      { userAgent: "PerplexityBot", allow: "/", disallow: DISALLOWED_PATHS },
      { userAgent: "ClaudeBot", allow: "/", disallow: DISALLOWED_PATHS },
      { userAgent: "*", allow: "/", disallow: DISALLOWED_PATHS },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
