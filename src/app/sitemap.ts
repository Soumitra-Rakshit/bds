import type { MetadataRoute } from "next";
import { getEventSlug } from "@/content/siteContent";
import { absoluteUrl, getPublishedCmsSnapshot } from "@/lib/seo";

export const dynamic = "force-dynamic";

function latestDateFrom(values: Array<string | undefined>, fallback: Date): Date {
  let latest = 0;
  for (const raw of values) {
    if (!raw) continue;
    const ms = Date.parse(raw);
    if (Number.isFinite(ms) && ms > latest) {
      latest = ms;
    }
  }
  return latest > 0 ? new Date(latest) : fallback;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const cms = await getPublishedCmsSnapshot();

  const eventsLastMod = latestDateFrom(
    cms.tournaments.map((t) => t.startDate),
    now
  );
  const circuitLastMod = latestDateFrom(
    cms.circuitTournaments.map((c) => c.startDate),
    now
  );
  const noticesLastMod = latestDateFrom(
    cms.notices.map((n) => n.date),
    now
  );
  const resourcesLastMod = latestDateFrom(
    cms.resources.map((r) => r.updatedAt),
    now
  );
  const latestOverall = new Date(
    Math.max(
      eventsLastMod.getTime(),
      circuitLastMod.getTime(),
      noticesLastMod.getTime(),
      resourcesLastMod.getTime()
    )
  );

  const entries: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/"),
      lastModified: latestOverall,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: absoluteUrl("/events"),
      lastModified: eventsLastMod,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: absoluteUrl("/tournaments"),
      lastModified: circuitLastMod,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: absoluteUrl("/notices"),
      lastModified: noticesLastMod,
      changeFrequency: "daily",
      priority: 0.85,
    },
    {
      url: absoluteUrl("/resources"),
      lastModified: resourcesLastMod,
      changeFrequency: "weekly",
      priority: 0.75,
    },
    {
      url: absoluteUrl("/leadership"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
    {
      url: absoluteUrl("/contact"),
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: absoluteUrl("/privacy"),
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: absoluteUrl("/terms"),
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    ...cms.tournaments.map((t) => ({
      url: absoluteUrl(`/events/${getEventSlug(t)}`),
      lastModified: latestDateFrom([t.startDate, t.endDate], now),
      changeFrequency: "weekly" as const,
      priority: 0.85,
    })),
  ];

  return entries;
}
