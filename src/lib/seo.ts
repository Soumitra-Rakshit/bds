import type { Metadata } from "next";
import { promises as fs } from "node:fs";
import path from "node:path";
import {
  siteContent,
  DEFAULT_LEADERSHIP_TENURE_PANELS,
  getEventSlug,
  getTournamentCategories,
  isExecutiveMember,
  type TournamentItem,
  type CircuitTournamentItem,
  type NoticeItem,
  type ResourceItem,
  type LeadershipMember,
  type LeadershipTenurePanel,
} from "@/content/siteContent";
import { HERO_MEMORIES, type HeroMemoryItem } from "@/content/heroMemories";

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
  const raw = (process.env.NEXT_PUBLIC_SITE_URL || "https://bddebaterssociety.org").trim();
  const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  return withProto.replace(/\/+$/, "");
}

export function getExecutivePair(leadership: LeadershipMember[]): {
  chairman: string;
  deputyChairman: string;
} {
  const execMembers = leadership.filter((m) => isExecutiveMember(m));
  const chair = execMembers.find((m) => /^chairman$/i.test((m.role || "").trim()));
  const deputy = execMembers.find((m) => /^deputy\s+chairman$/i.test((m.role || "").trim()));
  return {
    chairman: chair?.name?.trim() || VERIFIED_ORG.chairman,
    deputyChairman: deputy?.name?.trim() || VERIFIED_ORG.deputyChairman,
  };
}

const SUPABASE_PUBLIC_UPLOAD_URL_RE =
  /https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/bds-uploads\//gi;

function rewritePublicMediaUrls(value: unknown): unknown {
  if (typeof value === "string") {
    return value.replace(SUPABASE_PUBLIC_UPLOAD_URL_RE, "/media/");
  }
  if (Array.isArray(value)) {
    return value.map(rewritePublicMediaUrls);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = rewritePublicMediaUrls(v);
    }
    return out;
  }
  return value;
}

function unwrapCmsEnvelope(raw: unknown): Partial<PublishedCmsSnapshot> | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const inner =
    obj.data && typeof obj.data === "object" && !Array.isArray(obj.data)
      ? obj.data
      : obj;
  return rewritePublicMediaUrls(inner) as Partial<PublishedCmsSnapshot>;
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
  leadershipTenures: string[];
  leadershipTenurePanels: LeadershipTenurePanel[];
  heroMemories: HeroMemoryItem[];
}

export const CMS_CACHE_TAGS = [
  "cms",
  "events",
  "tournaments",
  "notices",
  "leadership",
  "resources",
] as const;

let cachedSnapshot: { data: PublishedCmsSnapshot; fetchedAt: number } | null = null;
let inflightSnapshot: Promise<PublishedCmsSnapshot> | null = null;
const SNAPSHOT_TTL_MS = 60_000;

export function invalidatePublishedCmsSnapshotCache(): void {
  cachedSnapshot = null;
  inflightSnapshot = null;
}

export async function fetchPublishedCmsSnapshotFresh(): Promise<PublishedCmsSnapshot> {
  const defaultTenures = Array.from(
    new Set(
      siteContent.leadership
        .map((l) => l.tenure?.trim())
        .filter((t): t is string => Boolean(t))
    )
  );
  const fallback: PublishedCmsSnapshot = {
    brand: siteContent.brand,
    contact: siteContent.contact,
    tournaments: siteContent.tournaments,
    circuitTournaments: siteContent.circuitTournaments.filter((c) => c.status === "Verified"),
    notices: siteContent.notices,
    resources: siteContent.resources,
    leadership: siteContent.leadership,
    leadershipTenures: defaultTenures,
    leadershipTenurePanels: DEFAULT_LEADERSHIP_TENURE_PANELS,
    heroMemories: HERO_MEMORIES,
  };

  let rawData: Partial<PublishedCmsSnapshot> | null = null;

  const backendUrl = (process.env.RUST_BACKEND_URL || "http://127.0.0.1:8080").replace(/\/+$/, "");
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const internalProxyKey = process.env.BDS_INTERNAL_PROXY_KEY?.trim();
    const res = await fetch(`${backendUrl}/api/cms`, {
      signal: controller.signal,
      next: { revalidate: 3600, tags: [...CMS_CACHE_TAGS] },
      headers: internalProxyKey ? { "x-bds-internal-proxy": internalProxyKey } : undefined,
    });
    clearTimeout(timer);
    if (res.ok) {
      const json = await res.json();
      rawData = unwrapCmsEnvelope(json);
    }
  } catch {
    // Fallback to local disk snapshot
  }

  if (!rawData) {
    try {
      const filePath = path.join(process.cwd(), "data", "cms-content.json");
      const text = await fs.readFile(filePath, "utf8");
      const parsed = JSON.parse(text);
      rawData = unwrapCmsEnvelope(parsed);
    } catch {
      // Fallback to static siteContent defaults
    }
  }

  if (!rawData) return fallback;

  const tournaments = (Array.isArray(rawData.tournaments) ? rawData.tournaments : fallback.tournaments).map(
    (t: TournamentItem) => ({
      ...t,
      categories: getTournamentCategories(t),
      format: t.format || "AP",
    })
  );
  const circuitRaw = Array.isArray(rawData.circuitTournaments)
    ? rawData.circuitTournaments
    : siteContent.circuitTournaments;
  const seenCircuitIds = new Set<string>();
  const circuitTournaments = circuitRaw.filter((c: CircuitTournamentItem) => {
    if (!c?.id || seenCircuitIds.has(c.id)) return false;
    seenCircuitIds.add(c.id);
    if (c.status === "Pending Review") return false;
    const hasEventLink = Boolean(
      c.facebookEventUrl &&
        !c.isFacebookUrlTba &&
        c.facebookEventUrl.trim() !== "" &&
        c.facebookEventUrl.trim().toUpperCase() !== "TBA"
    );
    return hasEventLink;
  });
  const notices = Array.isArray(rawData.notices) ? rawData.notices : fallback.notices;
  const resources = Array.isArray(rawData.resources) ? rawData.resources : fallback.resources;
  const leadership = Array.isArray(rawData.leadership) ? rawData.leadership : fallback.leadership;
  const leadershipTenures = Array.isArray(rawData.leadershipTenures)
    ? rawData.leadershipTenures
    : Array.from(
        new Set(
          leadership
            .map((l) => l.tenure?.trim())
            .filter((t): t is string => Boolean(t))
        )
      );
  const leadershipTenurePanels = Array.isArray(rawData.leadershipTenurePanels)
    ? rawData.leadershipTenurePanels
    : fallback.leadershipTenurePanels;
  const heroMemories =
    Array.isArray(rawData.heroMemories) && rawData.heroMemories.length > 0
      ? rawData.heroMemories
      : fallback.heroMemories;

  const snapshot: PublishedCmsSnapshot = {
    brand: rawData.brand ? { ...siteContent.brand, ...rawData.brand } : siteContent.brand,
    contact: rawData.contact ? { ...siteContent.contact, ...rawData.contact } : siteContent.contact,
    tournaments,
    circuitTournaments,
    notices,
    resources,
    leadership,
    leadershipTenures,
    leadershipTenurePanels,
    heroMemories,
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
  noIndex?: boolean;
}): Metadata {
  const canonicalPath = opts.path.startsWith("/") ? opts.path : `/${opts.path}`;
  const canonicalUrl = absoluteUrl(canonicalPath);
  const fullTitle = `${opts.title} | ${VERIFIED_ORG.name}`;
  return {
    title: opts.title,
    description: opts.description,
    ...(opts.keywords ? { keywords: opts.keywords } : {}),
    alternates: { canonical: canonicalUrl },
    robots: opts.noIndex
      ? {
          index: false,
          follow: false,
          googleBot: { index: false, follow: false },
        }
      : {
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
      url: canonicalUrl,
      siteName: VERIFIED_ORG.name,
      locale: "en_US",
      alternateLocale: ["bn_BD"],
      type: "website",
      images: [
        {
          url: absoluteUrl("/og-image.jpg?v=2"),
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
      images: [absoluteUrl("/og-image.jpg?v=2")],
    },
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

export function buildOrganizationJsonLd(cms?: PublishedCmsSnapshot) {
  const siteUrl = getSiteUrl();
  const sloganBn = cms?.brand?.sloganBn || VERIFIED_ORG.sloganBn;
  const sloganEn = cms?.brand?.sloganEn || VERIFIED_ORG.sloganEn;
  const email = cms?.contact?.email || VERIFIED_ORG.email;
  const exec = getExecutivePair(cms?.leadership || []);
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
        slogan: `${sloganBn} (${sloganEn})`,
        email,
        sameAs: [VERIFIED_ORG.facebook],
        member: [
          { "@type": "Person", name: exec.chairman, jobTitle: "Chairman" },
          { "@type": "Person", name: exec.deputyChairman, jobTitle: "Deputy Chairman" },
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

export function buildSingleEventJsonLd(tournament: TournamentItem) {
  const siteUrl = getSiteUrl();
  const slug = getEventSlug(tournament);
  const eventUrl = absoluteUrl(`/events/${slug}`);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        name: tournament.title,
        url: eventUrl,
        isPartOf: { "@id": `${siteUrl}/#website` },
      },
      buildBreadcrumbJsonLd([
        { name: "Home", path: "/" },
        { name: "BDS Tournaments", path: "/events" },
        { name: tournament.title, path: `/events/${slug}` },
      ]),
      {
        "@type": "Event",
        name: tournament.title,
        url: eventUrl,
        ...(tournament.startDate ? { startDate: tournament.startDate } : {}),
        ...(tournament.endDate ? { endDate: tournament.endDate } : {}),
        ...(tournament.description ? { description: tournament.description } : {}),
        location: {
          "@type": "Place",
          name: tournament.isLocationTba ? "TBA" : tournament.venue || "Bangladesh",
        },
        organizer: { "@id": `${siteUrl}/#organization` },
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

export function buildContactJsonLd(cms?: PublishedCmsSnapshot) {
  const siteUrl = getSiteUrl();
  const email = cms?.contact?.email || VERIFIED_ORG.email;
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
          email,
          availableLanguage: ["English", "Bengali"],
        },
      },
    ],
  };
}
