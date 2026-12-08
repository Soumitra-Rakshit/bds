/**
 * Bangladesh Debaters Society (BDS) Executive CMS
 * AI Search & Fast In-Memory Indexing Engine
 * Implements AJAX real-time live search with hidden semantic reasoning, phonetic transliteration, and intent scoring.
 */
import {
  TournamentItem,
  CircuitTournamentItem,
  NoticeItem,
  LeadershipMember,
  ResourceItem,
} from "@/content/siteContent";
import { RegistrationRecord } from "@/lib/supabase";
import { AdminUser } from "@/context/CMSContext";

export type SearchCategory =
  | "tournament"
  | "circuit"
  | "notice"
  | "registration"
  | "leadership"
  | "resource"
  | "inquiry"
  | "user"
  | "action";

export interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: SearchCategory;
  categoryLabel: string;
  badge: string;
  targetTab: string;
  score: number;
  snippet?: string;
  details?: Record<string, string | number | undefined>;
}

// Hidden AI Semantic Intent Dictionary (Domain Knowledge Graph for Bangladesh Debating Circuit)
const SEMANTIC_INTENT_GRAPH: Record<string, string[]> = {
  // Debate Formats
  ap: ["asian parliamentary", "invitationals", "prime minister", "whips", "reply"],
  bp: ["british parliamentary", "worlds", "opening government", "closing opposition"],
  iv: ["inter-varsity", "varsity", "university", "inter varsity", "college", "campus"],
  ic: ["inter-club", "club", "institutional club", "society"],
  is: ["inter-school", "school", "secondary", "cadet"],
  isc: ["inter school and college", "school & college", "cadet", "higher secondary"],
  
  // Registration & Slots
  reg: ["pre-registration", "registration", "team", "quota", "slot", "apply", "fee"],
  prereg: ["pre-registration", "roster", "delegation", "slots", "quota", "application"],
  slots: ["quota", "cap", "teams", "limit", "capacity", "filled"],
  fee: ["bdt", "taka", "payment", "registration fee", "pricing", "cost", "free"],
  fees: ["bdt", "taka", "payment", "registration fee", "pricing", "cost"],
  tba: ["to be announced", "upcoming", "not launched", "pending", "awaiting"],
  
  // Locations & Modes
  online: ["discord", "virtual", "zoom", "google meet", "remote"],
  offline: ["in-person", "campus", "physical", "venue", "dhaka", "chittagong"],
  dhaka: ["du", "duds", "university of dhaka", "capital", "curzon"],
  chittagong: ["cu", "ctg", "port city", "cuds"],
  
  // Executive Governance
  apple: ["zaman apple", "chairman", "executive leadership", "president"],
  zaman: ["zaman apple", "chairman", "executive leadership"],
  soumitra: ["soumitra rakshit", "deputy chairman", "leadership", "executive"],
  rakshit: ["soumitra rakshit", "deputy chairman", "leadership"],
  
  // Official Gazettes & Rules
  notice: ["circular", "gazette", "announcement", "resolution", "press release"],
  rule: ["constitution", "bylaw", "adjudication", "code of conduct", "guideline"],
  motion: ["compendium", "rounds", "asian parliamentary", "motions archive"],
  traffic: ["analytics", "visitors", "page views", "metrics", "audience"],
  users: ["admins", "super admin", "access control", "passwords", "roles"],
  
  // Bangla Transliteration Intents
  বিতর্ক: ["debate", "bds", "society", "open for all", "সবার জন্য উন্মুক্ত"],
  উন্মুক্ত: ["open", "slogan", "motto", "সবাই"],
  চেয়ারম্যান: ["chairman", "zaman apple", "apple"],
  ফি: ["fee", "payment", "bdt", "টাকা"],
  নিবন্ধন: ["registration", "pre-reg", "দল"],
};

export interface AdminSearchDataSources {
  tournaments: TournamentItem[];
  circuitTournaments: CircuitTournamentItem[];
  notices: NoticeItem[];
  registrations: RegistrationRecord[];
  leadership: LeadershipMember[];
  resources: ResourceItem[];
  inquiries?: any[];
  users?: AdminUser[];
}

/**
 * Builds and performs live semantic AJAX search across all CMS records
 */
export function performAdminAISearch(
  query: string,
  sources: AdminSearchDataSources,
  categoryFilter?: SearchCategory | "all"
): SearchResultItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: SearchResultItem[] = [];

  // Semantic query expansion using AI intent graph
  const expandedTerms = new Set<string>([q]);
  const tokens = q.split(/\s+/).filter(Boolean);

  tokens.forEach((token) => {
    expandedTerms.add(token);
    if (SEMANTIC_INTENT_GRAPH[token]) {
      SEMANTIC_INTENT_GRAPH[token].forEach((syn) => expandedTerms.add(syn));
    }
  });

  // Calculate semantic relevance score
  const scoreText = (text?: string): number => {
    if (!text) return 0;
    const lower = text.toLowerCase();
    if (lower === q) return 100;
    if (lower.startsWith(q)) return 85;
    if (lower.includes(q)) return 60;

    let matchCount = 0;
    tokens.forEach((t) => {
      if (lower.includes(t)) matchCount += 25;
    });

    expandedTerms.forEach((term) => {
      if (lower.includes(term)) matchCount += 15;
    });

    return Math.min(matchCount, 95);
  };

  // 1. Index BDS Tournaments
  (sources.tournaments || []).forEach((t) => {
    const titleScore = scoreText(t.title);
    const hostScore = scoreText(t.organizer);
    const formatScore = scoreText(t.format);
    const statusScore = scoreText(t.status);
    const descScore = scoreText(t.description);

    const totalScore = Math.max(titleScore * 1.2, hostScore, formatScore, statusScore, descScore * 0.7);

    if (totalScore >= 20) {
      results.push({
        id: `bds-${t.id}`,
        title: t.title,
        subtitle: `${t.organizer} • ${t.format} • ${t.dates}`,
        category: "tournament",
        categoryLabel: "BDS Tournament",
        badge: t.status,
        targetTab: "tournaments",
        score: totalScore,
        snippet: t.description ? t.description.slice(0, 110) + "..." : undefined,
        details: { Fee: t.teamFee, Slots: t.totalSlots, Venue: t.venue },
      });
    }
  });

  // 2. Index Circuit Tournaments
  (sources.circuitTournaments || []).forEach((c) => {
    const titleScore = scoreText(c.title);
    const hostScore = scoreText(c.organizer);
    const formatScore = scoreText(c.format);
    const statusScore = scoreText(c.status);

    const totalScore = Math.max(titleScore * 1.2, hostScore, formatScore, statusScore);

    if (totalScore >= 20) {
      results.push({
        id: `circuit-${c.id}`,
        title: c.title,
        subtitle: `${c.organizer} • ${c.format} • ${c.dates}`,
        category: "circuit",
        categoryLabel: "Debate Calendar",
        badge: c.status,
        targetTab: "circuit",
        score: totalScore,
        details: { City: c.city, Fee: c.teamFee, Location: c.locationType },
      });
    }
  });

  // 3. Index Notices & Circulars
  (sources.notices || []).forEach((n) => {
    const titleScore = scoreText(n.title);
    const catScore = scoreText(n.category);
    const summaryScore = scoreText(n.summary);

    const totalScore = Math.max(titleScore * 1.2, catScore, summaryScore * 0.7);

    if (totalScore >= 20) {
      results.push({
        id: `notice-${n.id}`,
        title: n.title,
        subtitle: `${n.date} • ${n.category || "Official Notice"}`,
        category: "notice",
        categoryLabel: "Notice / Gazette",
        badge: n.category || "Notice",
        targetTab: "notices",
        score: totalScore,
        snippet: n.summary.slice(0, 110) + "...",
      });
    }
  });

  // 4. Index Pre-Registrations
  (sources.registrations || []).forEach((r) => {
    const teamScore = scoreText(r.team_name);
    const instScore = scoreText(r.institution);
    const contactScore = scoreText(r.leader_email);
    const phoneScore = scoreText(r.leader_phone);
    const tourScore = scoreText(r.tournament_title);
    const statusScore = scoreText(r.status);

    const totalScore = Math.max(teamScore * 1.3, instScore, contactScore, phoneScore, tourScore, statusScore);

    if (totalScore >= 20) {
      results.push({
        id: `reg-${r.id || r.reference_code}`,
        title: r.team_name,
        subtitle: `${r.institution} • ${r.tournament_title || "BDS Invitationals"}`,
        category: "registration",
        categoryLabel: "Pre-Registration",
        badge: r.status,
        targetTab: "registrations",
        score: totalScore,
        snippet: `Contact: ${r.leader_email} | Phone: ${r.leader_phone}`,
        details: { Status: r.status, Code: r.reference_code },
      });
    }
  });

  // 5. Index Leadership
  (sources.leadership || []).forEach((l) => {
    const nameScore = scoreText(l.name);
    const roleScore = scoreText(l.role);
    const instScore = scoreText(l.institution);
    const bioScore = scoreText(l.bio);

    const totalScore = Math.max(nameScore * 1.4, roleScore, instScore, bioScore * 0.6);

    if (totalScore >= 20) {
      results.push({
        id: `leader-${l.id}`,
        title: l.name,
        subtitle: `${l.role} • Tenure: ${l.tenure}`,
        category: "leadership",
        categoryLabel: "Executive Leadership",
        badge: l.role,
        targetTab: "leadership",
        score: totalScore,
        snippet: l.bio,
      });
    }
  });

  // 6. Index Resources
  (sources.resources || []).forEach((res) => {
    const titleScore = scoreText(res.title);
    const catScore = scoreText(res.category);
    const formatScore = scoreText(res.format);
    const descScore = scoreText(res.description);

    const totalScore = Math.max(titleScore * 1.2, catScore, formatScore, descScore * 0.7);

    if (totalScore >= 20) {
      results.push({
        id: `res-${res.id}`,
        title: res.title,
        subtitle: `${res.category} • Format: ${res.format}`,
        category: "resource",
        categoryLabel: "Resource & Motion",
        badge: res.format,
        targetTab: "resources",
        score: totalScore,
        snippet: res.description,
      });
    }
  });

  // 6b. Index Public Inquiries
  (sources.inquiries || []).forEach((inq: any) => {
    const nameScore = scoreText(inq.fullName);
    const subjScore = scoreText(inq.subject);
    const emailScore = scoreText(inq.email);
    const typeScore = scoreText(inq.inquiryType);
    const msgScore = scoreText(inq.message);

    const totalScore = Math.max(nameScore * 1.25, subjScore * 1.2, emailScore, typeScore, msgScore * 0.65);

    if (totalScore >= 20) {
      results.push({
        id: `inq-${inq.id}`,
        title: inq.subject || inq.fullName,
        subtitle: `${inq.fullName} • ${inq.inquiryType || "Inquiry"}`,
        category: "inquiry",
        categoryLabel: "Public Inquiry",
        badge: inq.status || "Unread",
        targetTab: "inquiries",
        score: totalScore,
        snippet: inq.message ? String(inq.message).slice(0, 110) : undefined,
      });
    }
  });

  // 6c. Index Admin Users
  (sources.users || []).forEach((u) => {
    const nameScore = scoreText(u.name);
    const emailScore = scoreText(u.email);
    const roleScore = scoreText(u.role);
    const desigScore = scoreText(u.designation);

    const totalScore = Math.max(nameScore * 1.25, emailScore * 1.15, roleScore, desigScore);

    if (totalScore >= 20) {
      results.push({
        id: `user-${u.id}`,
        title: u.name,
        subtitle: `${u.role} • ${u.email}`,
        category: "user",
        categoryLabel: "Admin User",
        badge: u.role,
        targetTab: "users",
        score: totalScore,
      });
    }
  });

  // 7. Index CMS Quick Actions & Modules
  const SYSTEM_ACTIONS = [
    { title: "Traffic Analytics Dashboard", subtitle: "Inspect real-time visitors, page views, and regional breakdown", tab: "traffic", keywords: "traffic analytics visitors stats views audience metrics" },
    { title: "Post Official Notice & Circular", subtitle: "Publish a gazette circular or PDF notification", tab: "notices", keywords: "post notice new circular gazette announce publish" },
    { title: "Add New BDS Tournament", subtitle: "Create an official BDS championship with slots and fee", tab: "tournaments", keywords: "add tournament new bds event slot fee championship" },
    { title: "Review Team Registrations", subtitle: "Approve, verify, or review submitted team rosters", tab: "registrations", keywords: "verify registration approve reject team application roster" },
    { title: "Review External Circuit Tournaments", subtitle: "Verify tournaments submitted by external debate clubs", tab: "circuit", keywords: "circuit external approve verify review tournament" },
    { title: "Configure Registration Form Questions", subtitle: "Customize questions debaters fill when applying", tab: "forms", keywords: "questions form editor fields customize custom" },
    { title: "Admin Users & Access Control", subtitle: "Manage CMS administrators and permission roles", tab: "users", keywords: "admins users create password role permission access" },
    { title: "Executive Brand Slogan & Seals", subtitle: "Configure official slogan and logo display", tab: "brand", keywords: "slogan brand logo identity seal tagline" },
    { title: "Executive Platform Settings", subtitle: "System configurations, database migrations, and backups", tab: "settings", keywords: "settings config database backup restore system" },
  ];

  SYSTEM_ACTIONS.forEach((act, idx) => {
    const titleScore = scoreText(act.title);
    const keyScore = scoreText(act.keywords);
    const maxScore = Math.max(titleScore * 1.3, keyScore);

    if (maxScore >= 25) {
      results.push({
        id: `action-${idx}`,
        title: act.title,
        subtitle: act.subtitle,
        category: "action",
        categoryLabel: "CMS Action",
        badge: "Jump",
        targetTab: act.tab,
        score: maxScore + 10,
      });
    }
  });

  // Filter if category is specified
  const filtered = categoryFilter && categoryFilter !== "all"
    ? results.filter((r) => r.category === categoryFilter)
    : results;

  // Sort by highest score first, capped at top 20 instant results
  return filtered.sort((a, b) => b.score - a.score).slice(0, 20);
}
