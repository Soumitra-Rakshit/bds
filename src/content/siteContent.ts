/**
 * Bangladesh Debaters Society (BDS) - Central Content Configuration
 * ================================================================
 * All institutional texts, slogans, leadership records, and contact details
 * are decoupled here. Modifying text in this file updates the entire platform
 * without altering any UI design, layouts, or CSS.
 */

export interface NavItem {
  id: string;
  label: string;
  href: string;
  badge?: string;
}

export interface LeadershipMember {
  id: string;
  name: string;
  role: string;
  initials: string;
  institution: string;
  tenure: string;
  bio?: string;
}

export type TournamentCategory = "Open" | "IC" | "ISC (Open)" | "ISC (Institutional)" | "IV";
export const TOURNAMENT_CATEGORIES: TournamentCategory[] = [
  "Open",
  "IC",
  "ISC (Open)",
  "ISC (Institutional)",
  "IV",
];

export type TournamentFormat = "AP" | "BP" | "Traditionals" | "Australs";
export const TOURNAMENT_FORMATS: TournamentFormat[] = [
  "AP",
  "BP",
  "Traditionals",
  "Australs",
];

export function getTournamentCategories(item: { categories?: TournamentCategory[]; category?: string }): TournamentCategory[] {
  if (item.categories && Array.isArray(item.categories) && item.categories.length > 0) {
    return item.categories;
  }
  if (item.category) {
    const cat = item.category.trim();
    if (cat === "ISC Open") return ["ISC (Open)"];
    if (cat === "ISC" || cat === "IS") return ["ISC (Institutional)"];
    if (cat.includes(",")) {
      return cat.split(",").map((s) => s.trim() as TournamentCategory).filter(Boolean);
    }
    return [cat as TournamentCategory];
  }
  return ["Open"];
}

export interface TournamentItem {
  id: string;
  title: string;
  category?: string;
  categories: TournamentCategory[];
  format: TournamentFormat | string;
  dates: string;
  teamFee: string;
  slotsFilled: number;
  totalSlots: number;
  status: "Pre-Registration Open" | "Pre-Registration Scheduled" | "Registration Closed";
  isSignature?: boolean;
  description: string;
}

export interface CircuitTournamentItem {
  id: string;
  title: string;
  organizer: string;
  category?: string;
  categories: TournamentCategory[];
  format: TournamentFormat | string;
  dates: string;
  city: string;
  status: "Sanctioned" | "Pending Review";
}

export interface NoticeItem {
  id: string;
  title: string;
  date: string;
  category: "Circular" | "Tournament" | "Adjudication" | "Election";
  summary: string;
  fileUrl?: string;
}

export const siteContent = {
  // Brand & Identity
  brand: {
    name: "Bangladesh Debaters Society",
    shortName: "BDS",
    sloganBn: "বিতর্ক হোক সবার জন্য উন্মুক্ত",
    sloganEn: "Debate Open For All",
    foundingYear: 1991,
    tagline: "The constitutional apex debating forum of Bangladesh since 1991",
    overview:
      "Uniting over 15,000 debaters across 120+ affiliated institutional clubs and 64 districts nationwide. Dedicated to cultivating an articulate, critical, and democratic generation through logic, debate, and rational discourse.",
  },

  // Social & Official Channels
  socials: {
    facebook: "https://www.facebook.com/BangladeshDebatersSociety",
    youtube: "https://youtube.com",
    linkedin: "https://linkedin.com",
  },

  // Secretariat & Contact Desk
  contact: {
    office: "BDS National Secretariat, Dhaka, Bangladesh",
    phone: "+880 1711-000000 | +880 1819-000000",
    email: "secretariat@bds.org.bd",
    officeHours: "Sunday – Thursday (10:00 AM – 6:00 PM BST)",
  },

  // Navigation Links
  navigation: [
    { id: "home", label: "Home", href: "/" },
    { id: "about", label: "About", href: "/#about" },
    { id: "events", label: "BDS Tournaments", href: "/events" },
    { id: "tournaments", label: "External Tournaments", href: "/tournaments" },
    { id: "notices", label: "Notices", href: "/notices" },
    { id: "leadership", label: "Leadership", href: "/leadership" },
    { id: "resources", label: "Resources", href: "/resources" },
    { id: "contact", label: "Contact", href: "/contact" },
  ] as NavItem[],

  // Mobile Bottom Dock Items (5 tabs)
  mobileDock: [
    { id: "home", label: "Home", href: "/" },
    { id: "events", label: "Events", href: "/events" },
    { id: "tournaments", label: "Circuit", href: "/tournaments" },
    { id: "notices", label: "Notices", href: "/notices" },
    { id: "menu", label: "Menu", href: "#menu" },
  ],

  // Executive Leadership (Confirmed Facts)
  leadership: [
    {
      id: "chairman",
      name: "Zaman Apple",
      role: "Chairman",
      initials: "ZA",
      institution: "Chairman, Bangladesh Debaters Society",
      tenure: "2025–2026",
      bio: "Leading national youth debate development, parliamentary tournaments, and school/college circuit expansion.",
    },
    {
      id: "deputy-chairman",
      name: "Soumitra Rakshit",
      role: "Deputy Chairman",
      initials: "SR",
      institution: "Deputy Chairman, Bangladesh Debaters Society",
      tenure: "2025–2026",
      bio: "Coordinating national invitations, adjudication standards, digital innovation, and competitive debate excellence.",
    },
    {
      id: "adjudication-core",
      name: "Chief Adjudication Panel",
      role: "Adjudication Core",
      initials: "AC",
      institution: "National Debate Adjudication Board",
      tenure: "2025–2026",
      bio: "Overseeing motion curation, speaker tabulations, and tournament equity nationwide.",
    },
  ] as LeadershipMember[],

  // Featured BDS Tournaments
  tournaments: [
    {
      id: "bds-invitationals-2026",
      title: "BDS Invitationals 2026",
      category: "Open",
      categories: ["Open", "IC", "IV"],
      format: "AP",
      dates: "18–20 Dec 2026",
      teamFee: "৳ ২,৫০০ (BDT) / Team",
      slotsFilled: 48,
      totalSlots: 64,
      status: "Pre-Registration Open",
      isSignature: true,
      description:
        "Official Signature Event • Asian Parliamentary (3v3) • Unique auction-based team builder drafting • Uniting school, college, and open circuit debaters nationwide.",
    },
    {
      id: "bds-national-school-college-2026",
      title: "BDS National School & College Parliamentary 2026",
      category: "ISC (Institutional)",
      categories: ["ISC (Institutional)", "ISC (Open)"],
      format: "AP",
      dates: "15–17 Jan 2027",
      teamFee: "৳ ১,৮০০ (BDT) / Team",
      slotsFilled: 28,
      totalSlots: 48,
      status: "Pre-Registration Open",
      isSignature: false,
      description:
        "Inter School & College tier • 48 Schools & Colleges competing in dual-bracket national debate stages.",
    },
    {
      id: "bds-inter-school-2027",
      title: "BDS National Inter-School Championship 2027",
      category: "ISC (Institutional)",
      categories: ["ISC (Institutional)"],
      format: "AP",
      dates: "20–22 Feb 2027",
      teamFee: "৳ ১,২০০ (BDT) / Team",
      slotsFilled: 16,
      totalSlots: 32,
      status: "Pre-Registration Open",
      isSignature: false,
      description:
        "Inter School category • Exclusively for school debaters with novice speaker awards and workshops.",
    },
    {
      id: "bds-inter-club-2027",
      title: "BDS Inter-Club National Tournament 2027",
      category: "IC",
      categories: ["IC", "Open"],
      format: "BP",
      dates: "12–14 Mar 2027",
      teamFee: "৳ ২,০০০ (BDT) / Team",
      slotsFilled: 0,
      totalSlots: 32,
      status: "Pre-Registration Scheduled",
      isSignature: false,
      description:
        "Inter Club category • Premier club-vs-club national invitational tournament in BP format.",
    },
  ] as TournamentItem[],

  // External Circuit Tournaments
  circuitTournaments: [
    {
      id: "circuit-du-iv",
      title: "DUDS National Inter-Varsity 2026",
      organizer: "Dhaka University Debating Society (DUDS)",
      category: "IV",
      categories: ["IV", "Open"],
      format: "AP",
      dates: "5–7 Dec 2026",
      city: "Dhaka",
      status: "Sanctioned",
    },
    {
      id: "circuit-cu-championship",
      title: "Chittagong Inter-College Debate Festival",
      organizer: "Chittagong University Debating Society (CUDS)",
      category: "ISC (Institutional)",
      categories: ["ISC (Institutional)", "ISC (Open)"],
      format: "BP",
      dates: "22–24 Jan 2027",
      city: "Chittagong",
      status: "Sanctioned",
    },
    {
      id: "circuit-sust-open",
      title: "SUST National Debating Festival",
      organizer: "Shahjalal University Debating Society",
      category: "Open",
      categories: ["Open"],
      format: "Australs",
      dates: "5–7 Feb 2027",
      city: "Sylhet",
      status: "Sanctioned",
    },
  ] as CircuitTournamentItem[],

  // Recent Official Notices
  notices: [
    {
      id: "notice-01",
      title: "Official Slogan & Organizational Directive: বিতর্ক হোক সবার জন্য উন্মুক্ত",
      date: "07 Nov 2026",
      category: "Circular",
      summary:
        "The Executive Council formally affirms the national mission that debate must remain open, accessible, and inclusive for all students across Bangladesh.",
    },
    {
      id: "notice-02",
      title: "BDS Invitationals 2026 Pre-Registration Circular & Delegation Quota",
      date: "01 Nov 2026",
      category: "Tournament",
      summary:
        "Pre-registration is now active for institutional delegations. Slots are allocated on a first-verified basis across School, College, and Open pools.",
    },
    {
      id: "notice-03",
      title: "National Adjudication Board: Call for Independent Adjudicators",
      date: "24 Oct 2026",
      category: "Adjudication",
      summary:
        "Applications open for certified adjudicators and subsidized judging panels for the upcoming championship season.",
    },
  ] as NoticeItem[],
};
