/**
 * BDS Digital Platform - Client-Side AI Semantic Search & Word Predictor
 * Provides instantaneous AJAX-style live search and predictive completions
 * using domain semantics, phonetics, and intent matching.
 */

import {
  TournamentItem,
  CircuitTournamentItem,
  NoticeItem,
  LeadershipMember,
  ResourceItem,
} from "@/content/siteContent";

export interface PublicSearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: "Events" | "Calendar" | "Notices" | "Leadership" | "Resources" | "About" | "Contact";
  categoryLabel: string;
  badge?: string;
  href: string;
  score: number;
}

// Popular domain concepts and autocomplete vocabulary
export const PREDICTIVE_VOCABULARY = [
  "Asian Parliamentary",
  "British Parliamentary",
  "BDS Invitationals",
  "Debate Calendar",
  "Rulebook & Guidelines",
  "Adjudication Directives",
  "Motions Bank",
  "Official Notices",
  "Executive Leadership",
  "Constitution & Charter",
  "Zaman Apple",
  "Soumitra Rakshit",
  "Pre-Registration",
  "Inter-Club",
  "Inter-School",
  "Contact Secretariat",
];

// Semantic Intent Expansion
const SEMANTIC_SYNONYMS: Record<string, string[]> = {
  ap: ["asian parliamentary", "invitationals", "prime minister", "whips"],
  bp: ["british parliamentary", "worlds", "opening government"],
  invitational: ["bds invitationals", "events", "championship"],
  events: ["bds tournaments", "invitationals", "championship"],
  calendar: ["tournaments", "circuit", "schedule", "debates"],
  rules: ["rulebook", "guidelines", "constitution", "adjudication", "rubric"],
  rulebook: ["rules", "guidelines", "speaker roles", "poi"],
  constitution: ["charter", "founding", "bylaws", "about"],
  motion: ["motions", "archive", "compendium", "topics"],
  notice: ["notices", "circular", "gazette", "announcement"],
  leader: ["leadership", "executive", "chairman", "deputy chairman", "tenure"],
  contact: ["secretariat", "email", "phone", "office", "inquiries"],
  fee: ["bdt", "payment", "free", "cost", "registration"],
  reg: ["registration", "pre-registration", "apply", "team builder"],
  apple: ["zaman apple", "chairman"],
  soumitra: ["soumitra rakshit", "deputy chairman"],
};

export function getAIPredictions(query: string, limit = 4): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return PREDICTIVE_VOCABULARY.slice(0, limit);

  const matched = PREDICTIVE_VOCABULARY.filter((term) =>
    term.toLowerCase().includes(q)
  );

  // If few matches, check semantic expansions
  if (matched.length < limit) {
    Object.keys(SEMANTIC_SYNONYMS).forEach((key) => {
      if (key.startsWith(q) || q.startsWith(key)) {
        SEMANTIC_SYNONYMS[key].forEach((syn) => {
          const capitalized = syn.charAt(0).toUpperCase() + syn.slice(1);
          if (!matched.includes(capitalized) && matched.length < limit) {
            matched.push(capitalized);
          }
        });
      }
    });
  }

  return matched.slice(0, limit);
}

export interface PublicSearchDataSources {
  tournaments?: TournamentItem[];
  circuitTournaments?: CircuitTournamentItem[];
  notices?: NoticeItem[];
  leadership?: LeadershipMember[];
  resources?: ResourceItem[];
}

export function searchPublicKnowledge(
  query: string,
  sources: PublicSearchDataSources
): PublicSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const tokens = q.split(/\s+/).filter(Boolean);
  const searchTerms = new Set<string>([q, ...tokens]);

  tokens.forEach((token) => {
    if (SEMANTIC_SYNONYMS[token]) {
      SEMANTIC_SYNONYMS[token].forEach((syn) => searchTerms.add(syn));
    }
  });

  const results: PublicSearchResult[] = [];

  const calcScore = (text?: string): number => {
    if (!text) return 0;
    const lower = text.toLowerCase();
    if (lower === q) return 100;
    if (lower.startsWith(q)) return 80;
    if (lower.includes(q)) return 50;

    let s = 0;
    searchTerms.forEach((term) => {
      if (lower.includes(term)) s += 25;
    });
    return s;
  };

  // 1. Static Core Sections
  const coreSections: PublicSearchResult[] = [
    {
      id: "core-events",
      title: "Events",
      subtitle: "Official BDS tournaments & signature invitationals",
      category: "Events",
      categoryLabel: "Apex Championship",
      badge: "Events",
      href: "/events",
      score: calcScore("Events BDS Tournaments Invitationals Apex Championships"),
    },
    {
      id: "core-calendar",
      title: "Debate Calendar",
      subtitle: "Comprehensive national debating tournament schedule",
      category: "Calendar",
      categoryLabel: "Calendar",
      badge: "Calendar",
      href: "/tournaments",
      score: calcScore("Debate Calendar Tournaments Circuit Competitions Schedule"),
    },
    {
      id: "core-notices",
      title: "Notices",
      subtitle: "Official gazettes, circulars & announcements",
      category: "Notices",
      categoryLabel: "Official Notices",
      badge: "Notices",
      href: "/notices",
      score: calcScore("Notices Circulars Gazettes Press Releases Announcements"),
    },
    {
      id: "core-leadership",
      title: "Leadership",
      subtitle: "Executive committee & presidential tenure archives",
      category: "Leadership",
      categoryLabel: "Executive Council",
      badge: "Leadership",
      href: "/leadership",
      score: calcScore("Leadership Executive Committee Chairman Deputy Chairman Tenures Zaman Apple Soumitra Rakshit"),
    },
    {
      id: "core-resources",
      title: "Resources",
      subtitle: "Debate guidelines, adjudication rubrics & motions",
      category: "Resources",
      categoryLabel: "Knowledge Base",
      badge: "Resources",
      href: "/resources",
      score: calcScore("Resources Rulebook Guidelines Asian Parliamentary British Parliamentary Motions Constitution"),
    },
    {
      id: "core-about",
      title: "About BDS",
      subtitle: "Where ideas collide, understanding begins — BDS mission & vision",
      category: "About",
      categoryLabel: "Organization",
      badge: "About",
      href: "/#about",
      score: calcScore("About BDS History Constitution Slogan Charter Legacy"),
    },
    {
      id: "core-contact",
      title: "Contact",
      subtitle: "Official secretariat emails, numbers & executive inquiries",
      category: "Contact",
      categoryLabel: "Secretariat",
      badge: "Contact",
      href: "/contact",
      score: calcScore("Contact Us Email Phone Address Secretariat Inquiries"),
    },
  ];

  coreSections.forEach((c) => {
    if (c.score > 0) results.push(c);
  });

  // 2. BDS Tournaments
  (sources.tournaments || []).forEach((t) => {
    const s = Math.max(calcScore(t.title), calcScore(t.format), calcScore(t.description));
    if (s > 0) {
      results.push({
        id: `t-${t.id}`,
        title: t.title,
        subtitle: `${t.format} • ${t.dates || "Scheduled"} • ${t.venue || "Bangladesh"}`,
        category: "Events",
        categoryLabel: "BDS Tournament",
        badge: t.format,
        href: "/events",
        score: s + 10,
      });
    }
  });

  // 3. Circuit Calendar Tournaments
  (sources.circuitTournaments || []).forEach((c) => {
    const s = Math.max(calcScore(c.title), calcScore(c.organizer), calcScore(c.city));
    if (s > 0) {
      results.push({
        id: `c-${c.id}`,
        title: c.title,
        subtitle: `${c.organizer} • ${c.city} • ${c.dates}`,
        category: "Calendar",
        categoryLabel: "Circuit Event",
        badge: c.format || "Circuit",
        href: "/tournaments",
        score: s,
      });
    }
  });

  // 4. Notices
  (sources.notices || []).forEach((n) => {
    const s = Math.max(calcScore(n.title), calcScore(n.category), calcScore(n.summary));
    if (s > 0) {
      results.push({
        id: `n-${n.id}`,
        title: n.title,
        subtitle: `${n.category || "Notice"} • ${n.date || "Official"}`,
        category: "Notices",
        categoryLabel: "Notice Gazette",
        badge: n.category || "Notice",
        href: "/notices",
        score: s + 5,
      });
    }
  });

  // 5. Leadership
  (sources.leadership || []).forEach((m) => {
    const s = Math.max(calcScore(m.name), calcScore(m.role), calcScore(m.institution));
    if (s > 0) {
      results.push({
        id: `l-${m.id}`,
        title: m.name,
        subtitle: `${m.role} • ${m.institution || "BDS Executive"}`,
        category: "Leadership",
        categoryLabel: "Leadership",
        badge: m.tenure || "EC",
        href: "/leadership",
        score: s + 15,
      });
    }
  });

  // 6. Resources & Rulebooks
  (sources.resources || []).forEach((r) => {
    const s = Math.max(calcScore(r.title), calcScore(r.category), calcScore(r.description));
    if (s > 0) {
      results.push({
        id: `r-${r.id}`,
        title: r.title,
        subtitle: `${r.category} • ${r.updatedAt}`,
        category: "Resources",
        categoryLabel: "Knowledge Base",
        badge: r.format,
        href: "/resources",
        score: s + 10,
      });
    }
  });

  // Sort by score descending and return top matches
  return results.sort((a, b) => b.score - a.score).slice(0, 8);
}
