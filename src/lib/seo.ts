import type { Metadata } from "next";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  siteContent,
  type TournamentItem,
  type CircuitTournamentItem,
  type NoticeItem,
  type ResourceItem,
  type LeadershipMember,
} from "@/content/siteContent";

export const VERIFIED_ORG = {
  name: "Bangladesh Debaters Society",
  alternateName: "BDS",
  sloganBn: "বিতর্ক হোক সবার জন্য উন্মুক্ত",
  sloganEn: "Debate Open For All",
  email: "bddebaterssociety@gmail.com",
  facebook: "https://www.facebook.com/BangladeshDebatersSociety",
  chairman: "Zaman Apple",
  deputyChairman: "Soumitra Rakshit",
} as const;

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || "https://bds.org.bd";
  return raw.trim().replace(/\/+$/, "");
}

export function absoluteUrl(routePath: string): string {
  const base = getSiteUrl();
  if (!routePath || routePath === "/") return base;
  const normalized = routePath.startsWith("/") ? routePath : `/${routePath}`;
  return `${base}${normalized}`;
}

export interface PublishedCmsSnapshot {
  brand: typeof siteContent.brand;
  contact: typeof siteContent.contact;
  tournaments: TournamentItem[];
  circuitTournaments: CircuitTournamentItem[];
  notices: NoticeItem[];
  resources: ResourceItem[];
  leadership: LeadershipMember[];
}

let cachedSnapshot: { data: PublishedCmsSnapshot; fetchedAt: number } | null = null;
let inflightSnapshot: Promise<PublishedCmsSnapshot> | null = null;
const SNAPSHOT_TTL_MS = 600_000;

async function fetchPublishedCmsSnapshotFresh(): Promise<PublishedCmsSnapshot> {
  const fallback: PublishedCmsSnapshot = {
    brand: siteContent.brand,
    contact: siteContent.contact,
    tournaments: siteContent.tournaments,
    circuitTournaments: siteContent.circuitTournaments.filter((c) => c.status === "Verified"),
    notices: siteContent.notices,
    resources: siteContent.resources,
    leadership: siteContent.leadership,
  };

  let rawData: Partial<PublishedCmsSnapshot> | null = null;

  const backendUrl = (process.env.RUST_BACKEND_URL || "http://127.0.0.1:8080").replace(/\/+$/, "");
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 450);
    const internalProxyKey = process.env.BDS_INTERNAL_PROXY_KEY?.trim();
    const res = await fetch(`${backendUrl}/api/cms`, {
      signal: controller.signal,
      next: { revalidate: 600 },
      headers: internalProxyKey ? { "x-bds-internal-proxy": internalProxyKey } : undefined,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      if (json && typeof json === "object") {
        rawData = json as Partial<PublishedCmsSnapshot>;
      }
    }
  } catch {
    // Fallback to local disk snapshot
  }

  if (!rawData) {
    try {
      const filePath = path.join(process.cwd(), "data", "cms-content.json");
      const text = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(text);
      if (parsed && typeof parsed === "object") {
        rawData = parsed as Partial<PublishedCmsSnapshot>;
      }
    } catch {
      // Fallback to static siteContent defaults
    }
  }

  if (!rawData) return fallback;

  const tournaments = Array.isArray(rawData.tournaments) ? rawData.tournaments : fallback.tournaments;
  const circuitAll = Array.isArray(rawData.circuitTournaments)
    ? rawData.circuitTournaments
    : siteContent.circuitTournaments;
  const circuitTournaments = circuitAll.filter((c: CircuitTournamentItem) => c.status === "Verified");
  const notices = Array.isArray(rawData.notices) ? rawData.notices : fallback.notices;
  const resources = Array.isArray(rawData.resources) ? rawData.resources : fallback.resources;
  const leadership = Array.isArray(rawData.leadership) ? rawData.leadership : fallback.leadership;

  const snapshot: PublishedCmsSnapshot = {
    brand: rawData.brand ? { ...siteContent.brand, ...rawData.brand } : siteContent.brand,
    contact: rawData.contact ? { ...siteContent.contact, ...rawData.contact } : siteContent.contact,
    tournaments,
    circuitTournaments,
    notices,
    resources,
    leadership,
  };
  cachedSnapshot = { data: snapshot, fetchedAt: Date.now() };
  return snapshot;
}

// Warm the snapshot at server boot so the very first navigation never waits on it.
if (typeof window === "undefined") {
  void getPublishedCmsSnapshot().catch(() => {});
}

export async function getPublishedCmsSnapshot(): Promise<PublishedCmsSnapshot> {
  const now = Date.now();
  if (cachedSnapshot) {
    if (now - cachedSnapshot.fetchedAt >= SNAPSHOT_TTL_MS && !inflightSnapshot) {
      inflightSnapshot = fetchPublishedCmsSnapshotFresh().finally(() => {
        inflightSnapshot = null;
      });
    }
    return cachedSnapshot.data;
  }
  if (!inflightSnapshot) {
    inflightSnapshot = fetchPublishedCmsSnapshotFresh().finally(() => {
      inflightSnapshot = null;
    });
  }
  return inflightSnapshot;
}

export function buildPageMetadata(opts: {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
}): Metadata {
  const canonicalPath = opts.path.startsWith("/") ? opts.path : `/${opts.path}`;
  const fullTitle = `${opts.title} | ${VERIFIED_ORG.name}`;
  return {
    title: opts.title,
    description: opts.description,
    ...(opts.keywords ? { keywords: opts.keywords } : {}),
    alternates: { canonical: canonicalPath },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
      },
    },
    openGraph: {
      title: fullTitle,
      description: opts.description,
      url: canonicalPath,
      siteName: VERIFIED_ORG.name,
      locale: "en_US",
      alternateLocale: ["bn_BD"],
      type: "website",
      images: [
        {
          url: "/og-image.jpg",
          width: 1200,
          height: 630,
          type: "image/jpeg",
          alt: `${VERIFIED_ORG.name} — ${VERIFIED_ORG.sloganEn}`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description: opts.description,
      images: ["/og-image.jpg"],
    },
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function buildOrganizationJsonLd() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: VERIFIED_ORG.name,
        alternateName: VERIFIED_ORG.alternateName,
        url: siteUrl,
        logo: `${siteUrl}/bds-logo.png`,
        slogan: `${VERIFIED_ORG.sloganBn} (${VERIFIED_ORG.sloganEn})`,
        email: VERIFIED_ORG.email,
        sameAs: [VERIFIED_ORG.facebook],
        member: [
          { "@type": "Person", name: VERIFIED_ORG.chairman, jobTitle: "Chairman" },
          { "@type": "Person", name: VERIFIED_ORG.deputyChairman, jobTitle: "Deputy Chairman" },
        ],
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: VERIFIED_ORG.name,
        url: siteUrl,
        inLanguage: ["en", "bn"],
        publisher: { "@id": `${siteUrl}/#organization` },
      },
    ],
  };
}

export function buildBreadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildEventsListJsonLd(
  pageName: string,
  pagePath: string,
  events: Array<{ title: string; startDate?: string; endDate?: string; venue?: string; division?: string; description?: string }>
) {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: pageName,
        url: absoluteUrl(pagePath),
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: pageName, path: pagePath },
      ]),
      {
        "@type": "ItemList",
        itemListElement: events.slice(0, 20).map((ev, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          item: {
            "@type": "Event",
            name: ev.title,
            ...(ev.startDate ? { startDate: ev.startDate } : {}),
            ...(ev.endDate ? { endDate: ev.endDate } : {}),
            ...(ev.description ? { description: ev.description } : {}),
            location: {
              "@type": "Place",
              name: ev.venue || ev.division || "Bangladesh",
            },
            organizer: { "@id": `${siteUrl}/#organization` },
          },
        })),
      },
    ],
  };
}

export function buildNoticesListJsonLd(notices: NoticeItem[]) {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Official Notices & Circulars",
        url: absoluteUrl("/notices"),
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Notices & Circulars", path: "/notices" },
      ]),
      {
        "@type": "ItemList",
        itemListElement: notices.slice(0, 20).map((n, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          item: {
            "@type": "NewsArticle",
            headline: n.title,
            datePublished: n.date,
            description: n.summary,
            publisher: { "@id": `${siteUrl}/#organization` },
          },
        })),
      },
    ],
  };
}

export function buildResourcesListJsonLd(resources: ResourceItem[]) {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: "Debate Resources & Motions",
        url: absoluteUrl("/resources"),
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Resources & Motions", path: "/resources" },
      ]),
      {
        "@type": "ItemList",
        itemListElement: resources.slice(0, 20).map((r, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          item: {
            "@type": "DigitalDocument",
            name: r.title,
            description: r.description,
            encodingFormat: r.format,
            publisher: { "@id": `${siteUrl}/#organization` },
          },
        })),
      },
    ],
  };
}

export function buildLeadershipJsonLd(members: LeadershipMember[]) {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "AboutPage",
        name: "Leadership & Executive Tenures",
        url: absoluteUrl("/leadership"),
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Leadership", path: "/leadership" },
      ]),
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: VERIFIED_ORG.name,
        member: members.slice(0, 30).map((m) => ({
          "@type": "Person",
          name: m.name,
          jobTitle: m.role,
        })),
      },
    ],
  };
}

export function buildContactJsonLd() {
  const siteUrl = getSiteUrl();
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ContactPage",
        name: "Contact BDS",
        url: absoluteUrl("/contact"),
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "Contact", path: "/contact" },
      ]),
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: VERIFIED_ORG.name,
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "Executive Panel",
          email: VERIFIED_ORG.email,
          availableLanguage: ["English", "Bengali"],
        },
      },
    ],
  };
}
