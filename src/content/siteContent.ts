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

export const TOURNAMENT_CATEGORY_META: Record<TournamentCategory, { short: string; full: string; description: string }> = {
  Open: {
    short: "Open",
    full: "Open (Open to All / Club & Institution)",
    description: "Open to school, college, university, and club debaters nationwide",
  },
  IC: {
    short: "IC",
    full: "IC (Inter Club)",
    description: "Exclusively for registered debating clubs",
  },
  "ISC (Open)": {
    short: "ISC (Open)",
    full: "ISC (Open) (Inter School & College - Open)",
    description: "Open circuit for school and college debaters",
  },
  "ISC (Institutional)": {
    short: "ISC (Institutional)",
    full: "ISC (Institutional) (Inter School & College - Institutional)",
    description: "Strict institutional representation from schools and colleges",
  },
  IV: {
    short: "IV",
    full: "IV (Inter-Versity)",
    description: "Exclusively for university debating teams",
  },
};

export type TournamentFormat = "AP" | "BP" | "Traditionals" | "Australs";
export const TOURNAMENT_FORMATS: TournamentFormat[] = [
  "AP",
  "BP",
  "Traditionals",
  "Australs",
];

export const TOURNAMENT_FORMAT_META: Record<string, { short: string; full: string }> = {
  AP: { short: "AP", full: "AP (Asian Parliamentary)" },
  BP: { short: "BP", full: "BP (British Parliamentary)" },
  Traditionals: { short: "Traditionals", full: "Traditionals (Bangla Traditional Debate)" },
  Australs: { short: "Australs", full: "Australs (Australasian Parliamentary)" },
};

export function formatDateRange(start?: string, end?: string): string {
  if (!start && !end) return "";
  if (start && !end) {
    try {
      return new Date(start).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    } catch {
      return start;
    }
  }
  if (!start && end) {
    try {
      return new Date(end).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    } catch {
      return end;
    }
  }
  try {
    const s = new Date(start!);
    const e = new Date(end!);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) {
      return `${start} – ${end}`;
    }
    const sDay = s.getDate();
    const eDay = e.getDate();
    const sMonth = s.toLocaleDateString("en-GB", { month: "short" });
    const eMonth = e.toLocaleDateString("en-GB", { month: "short" });
    const sYear = s.getFullYear();
    const eYear = e.getFullYear();

    if (sYear === eYear && sMonth === eMonth) {
      return `${sDay}–${eDay} ${sMonth} ${sYear}`;
    }
    if (sYear === eYear) {
      return `${sDay} ${sMonth} – ${eDay} ${eMonth} ${sYear}`;
    }
    return `${sDay} ${sMonth} ${sYear} – ${eDay} ${eMonth} ${eYear}`;
  } catch {
    return `${start} – ${end}`;
  }
}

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

export const BANGLADESH_DIVISIONS = [
  "Dhaka",
  "Chittagong",
  "Rajshahi",
  "Sylhet",
  "Khulna",
  "Barishal",
  "Rangpur",
  "Mymensingh",
  "Cumilla",
  "Gazipur",
  "Other / Custom",
] as const;

export type LocationType = "Offline" | "Online" | "Hybrid" | "TBA";

export const SUPPORTED_CURRENCIES = [
  { code: "BDT", symbol: "BDT", label: "BDT (Bangladeshi Taka)" },
  { code: "USD", symbol: "$", label: "USD ($ - US Dollar)" },
  { code: "EUR", symbol: "€", label: "EUR (€ - Euro)" },
  { code: "GBP", symbol: "£", label: "GBP (£ - British Pound)" },
  { code: "INR", symbol: "₹", label: "INR (Indian Rupee)" },
] as const;

export function toEnglishDigits(str: string): string {
  const bnToEn: Record<string, string> = {
    "০": "0", "১": "1", "২": "2", "৩": "3", "৪": "4",
    "৫": "5", "৬": "6", "৭": "7", "৮": "8", "৯": "9",
  };
  return str.replace(/[০-৯]/g, (d) => bnToEn[d] || d);
}

export function parseFeeString(feeStr?: string): { amount: number | string; currency: string; note: string; isTba: boolean } {
  if (!feeStr || feeStr.trim().toUpperCase() === "TBA") {
    return { amount: "", currency: "BDT", note: "/ Team", isTba: true };
  }
  let currency = "BDT";
  if (feeStr.includes("USD") || feeStr.includes("$")) currency = "USD";
  else if (feeStr.includes("EUR") || feeStr.includes("€")) currency = "EUR";
  else if (feeStr.includes("GBP") || feeStr.includes("£")) currency = "GBP";
  else if (feeStr.includes("INR") || feeStr.includes("₹")) currency = "INR";

  const normalized = toEnglishDigits(feeStr);
  const match = normalized.match(/[\d,]+(\.\d+)?/);
  const numStr = match ? match[0].replace(/,/g, "") : "";
  const num = numStr ? Number(numStr) : "";

  let note = "/ Team";
  if (feeStr.includes("/")) {
    note = "/" + feeStr.split("/").slice(1).join("/").trim();
  }

  return { amount: num, currency, note, isTba: false };
}

export function formatFeeString(amount?: number | string | null, currency: string = "BDT", note: string = "/ Team", isTba: boolean = false): string {
  if (isTba) return "TBA";
  if (amount === undefined || amount === null || amount === "") return "TBA";
  const str = toEnglishDigits(String(amount)).replace(/[^\d.]/g, "");
  const num = parseFloat(str);
  if (num === 0) return "Free";
  if (isNaN(num)) return "TBA";
  const formattedNum = num.toLocaleString("en-US");
  const trimmedNote = note?.trim() ? ` ${note.trim()}` : "";
  const curr = currency?.trim().toUpperCase() || "BDT";
  if (curr === "USD") {
    return `$${formattedNum} USD${trimmedNote}`;
  }
  return `${curr} ${formattedNum}${trimmedNote}`;
}

export function sanitizeFeeDisplay(feeStr?: string): string {
  if (!feeStr || feeStr.trim().toUpperCase() === "TBA") return "TBA";
  const { amount, currency, note, isTba } = parseFeeString(feeStr);
  if (isTba) return "TBA";
  return formatFeeString(amount, currency, note, false);
}

export interface TournamentItem {
  id: string;
  title: string;
  organizer?: string;
  locationType?: "Offline" | "Online" | "Hybrid" | "TBA";
  city?: string;
  venue?: string;
  venueMapUrl?: string;
  isLocationTba?: boolean;
  category?: string;
  categories: TournamentCategory[];
  format: string;
  customFormat?: string;
  startDate?: string;
  endDate?: string;
  dates: string;
  teamFee: string;
  feeAmount?: number | string;
  feeCurrency?: string;
  feeNote?: string;
  isFeeTba?: boolean;
  slotsFilled?: number;
  totalSlots: number | string;
  isSlotsTba?: boolean;
  facebookEventUrl?: string;
  isFacebookUrlTba?: boolean;
  preRegUrl?: string;
  isPreRegTba?: boolean;
  imageUrl?: string;
  status: "Pre-Registration Open" | "Pre-Registration Scheduled" | "Registration Closed";
  isSignature?: boolean;
  description: string;
}

export interface CircuitTournamentItem {
  id: string;
  title: string;
  organizer: string;
  locationType?: "Offline" | "Online" | "Hybrid" | "TBA";
  city: string;
  venue?: string;
  venueMapUrl?: string;
  isLocationTba?: boolean;
  category?: string;
  categories: TournamentCategory[];
  format: string;
  customFormat?: string;
  startDate?: string;
  endDate?: string;
  dates: string;
  teamFee?: string;
  feeAmount?: number | string;
  feeCurrency?: string;
  feeNote?: string;
  isFeeTba?: boolean;
  slotsFilled?: number;
  totalSlots?: number | string;
  isSlotsTba?: boolean;
  facebookEventUrl?: string;
  isFacebookUrlTba?: boolean;
  preRegUrl?: string;
  isPreRegTba?: boolean;
  imageUrl?: string;
  description?: string;
  status: "Verified" | "Event Not Launched" | "Pending Review" | "Pre-Registration Open" | "Pre-Registration Scheduled" | "Registration Closed";
}

export interface NoticeItem {
  id: string;
  title: string;
  date: string;
  category?: string;
  summary: string;
  fileUrl?: string;
}

export interface ResourceItem {
  id: string;
  title: string;
  category: "Constitution" | "Debate Guidelines" | "Directives & Policies" | "Educational Resources" | string;
  format: "PDF" | "DOCX" | "Link";
  fileUrl?: string;
  fileName?: string;
  description: string;
  updatedAt: string;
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
    logoLight: "/bds-logo-light-trimmed.png",
    logoDark: "/bds-logo-dark-trimmed.png",
    logoFullLight: "/bds-logo-light.png",
    logoFullDark: "/bds-logo-dark.png",
  },

  // Social & Official Channels
  socials: {
    facebook: "https://www.facebook.com/BangladeshDebatersSociety",
    instagram: "https://www.instagram.com/BangladeshDebatersSociety",
    youtube: "https://youtube.com",
    linkedin: "https://linkedin.com",
  },

  // Executive Panel & Contact Coordination
  contact: {
    office: "Digital Channels Nationwide (No Physical Office)",
    phone: "+880 1407-402144 | +880 1534-685138",
    phones: ["01407402144", "01534685138"],
    email: "bddebaterssociety@gmail.com",
    facebook: "https://www.facebook.com/BangladeshDebatersSociety",
    instagram: "https://www.instagram.com/BangladeshDebatersSociety",
  },

  // Navigation Links
  navigation: [
    { id: "home", label: "Home", href: "/" },
    { id: "about", label: "About", href: "/#about" },
    { id: "tournaments", label: "Debate Calendar", href: "/tournaments" },
    { id: "notices", label: "Notices", href: "/notices" },
    { id: "leadership", label: "Leadership", href: "/leadership" },
    { id: "resources", label: "Resources", href: "/resources" },
    { id: "contact", label: "Contact", href: "/contact" },
  ] as NavItem[],

  // Mobile Bottom Dock Items (5 tabs)
  mobileDock: [
    { id: "home", label: "Home", href: "/" },
    { id: "tournaments", label: "Calendar", href: "/tournaments" },
    { id: "notices", label: "Notices", href: "/notices" },
    { id: "resources", label: "Resources", href: "/resources" },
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
      organizer: "Bangladesh Debaters Society",
      locationType: "Offline",
      city: "Dhaka",
      venue: "TSC Auditorium, University of Dhaka",
      venueMapUrl: "https://maps.google.com/?q=TSC+University+of+Dhaka",
      category: "Open",
      categories: ["Open", "IC", "IV"],
      format: "AP",
      startDate: "2026-12-18",
      endDate: "2026-12-20",
      dates: "18–20 Dec 2026",
      teamFee: "BDT 2,500 / Team",
      slotsFilled: 48,
      totalSlots: 64,
      facebookEventUrl: "https://www.facebook.com/BangladeshDebatersSociety",
      imageUrl: "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&auto=format&fit=crop&q=80",
      status: "Pre-Registration Open",
      isSignature: true,
      description:
        "Official Upcoming Event • AP (Asian Parliamentary) • Unique auction-based team builder drafting • Uniting school, college, and open circuit debaters nationwide.",
    },
    {
      id: "bds-national-school-college-2026",
      title: "BDS National School & College Parliamentary 2026",
      organizer: "Bangladesh Debaters Society",
      locationType: "Offline",
      city: "Dhaka",
      venue: "Mirpur Cantonment Campus",
      category: "ISC (Institutional)",
      categories: ["ISC (Institutional)", "ISC (Open)"],
      format: "AP",
      startDate: "2027-01-15",
      endDate: "2027-01-17",
      dates: "15–17 Jan 2027",
      teamFee: "BDT 1,800 / Team",
      slotsFilled: 28,
      totalSlots: 48,
      facebookEventUrl: "https://www.facebook.com/BangladeshDebatersSociety",
      imageUrl: "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=1200&auto=format&fit=crop&q=80",
      status: "Pre-Registration Open",
      isSignature: false,
      description:
        "Inter School & College category • 48 Schools & Colleges competing in dual-bracket national debate stages.",
    },
    {
      id: "bds-inter-school-2027",
      title: "BDS National Inter-School Championship 2027",
      organizer: "Bangladesh Debaters Society",
      locationType: "Hybrid",
      city: "Dhaka",
      venue: "BDS Executive Operations & Online Circuit",
      category: "ISC (Institutional)",
      categories: ["ISC (Institutional)"],
      format: "AP",
      startDate: "2027-02-20",
      endDate: "2027-02-22",
      dates: "20–22 Feb 2027",
      teamFee: "BDT 1,200 / Team",
      slotsFilled: 16,
      totalSlots: 32,
      facebookEventUrl: "https://www.facebook.com/BangladeshDebatersSociety",
      imageUrl: "https://images.unsplash.com/photo-1577962917302-cd874c4e31d2?w=1200&auto=format&fit=crop&q=80",
      status: "Pre-Registration Open",
      isSignature: false,
      description:
        "Inter School category • Exclusively for school debaters with novice speaker awards and workshops.",
    },
    {
      id: "bds-inter-club-2027",
      title: "BDS Inter-Club National Tournament 2027",
      organizer: "Bangladesh Debaters Society",
      locationType: "Online",
      city: "Online Virtual",
      venue: "BDS Official Discord",
      category: "IC",
      categories: ["IC", "Open"],
      format: "BP",
      startDate: "2027-03-12",
      endDate: "2027-03-14",
      dates: "12–14 Mar 2027",
      teamFee: "BDT 2,000 / Team",
      slotsFilled: 0,
      totalSlots: 32,
      facebookEventUrl: "https://www.facebook.com/BangladeshDebatersSociety",
      imageUrl: "https://images.unsplash.com/photo-1511578314322-379afb476865?w=1200&auto=format&fit=crop&q=80",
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
      title: "DUDS National Inter-Versity 2026",
      organizer: "Dhaka University Debating Society (DUDS)",
      locationType: "Offline",
      city: "Dhaka",
      venue: "Curzon Hall, University of Dhaka",
      venueMapUrl: "https://maps.google.com/?q=Curzon+Hall+Dhaka",
      category: "IV",
      categories: ["IV", "Open"],
      format: "AP",
      startDate: "2026-12-05",
      endDate: "2026-12-07",
      dates: "5–7 Dec 2026",
      teamFee: "BDT 2,500 / Team",
      totalSlots: 48,
      preRegUrl: "https://forms.gle/duds-iv-2026",
      facebookEventUrl: "https://www.facebook.com/BangladeshDebatersSociety",
      imageUrl: "https://images.unsplash.com/photo-1541872703-74c5e44368f9?w=1200&auto=format&fit=crop&q=80",
      description: "Premier inter-versity debate championship hosted at University of Dhaka campus.",
      status: "Verified",
    },
    {
      id: "circuit-cu-championship",
      title: "Chittagong Inter-College Debate Festival",
      organizer: "Chittagong University Debating Society (CUDS)",
      locationType: "Offline",
      city: "Chittagong",
      venue: "CUDS Debate Pavilion, CU Campus",
      category: "ISC (Institutional)",
      categories: ["ISC (Institutional)", "ISC (Open)"],
      format: "BP",
      startDate: "2027-01-22",
      endDate: "2027-01-24",
      dates: "22–24 Jan 2027",
      teamFee: "BDT 1,800 / Team",
      totalSlots: 32,
      facebookEventUrl: "https://www.facebook.com/BangladeshDebatersSociety",
      imageUrl: "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1200&auto=format&fit=crop&q=80",
      description: "Regional college parliamentary debate festival in British Parliamentary format.",
      status: "Verified",
    },
    {
      id: "circuit-sust-open",
      title: "SUST National Debating Festival",
      organizer: "Shahjalal University Debating Society",
      locationType: "Offline",
      city: "Sylhet",
      venue: "Central Auditorium, SUST",
      category: "Open",
      categories: ["Open"],
      format: "Australs",
      startDate: "2027-02-05",
      endDate: "2027-02-07",
      dates: "5–7 Feb 2027",
      teamFee: "BDT 2,200 / Team",
      totalSlots: 36,
      facebookEventUrl: "",
      isFacebookUrlTba: true,
      imageUrl: "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=1200&auto=format&fit=crop&q=80",
      status: "Event Not Launched",
    },
  ] as CircuitTournamentItem[],

  // Recent Official Notices (Verified Institutional Gazettes)
  notices: [
    {
      id: "notice-01",
      title: "Official Slogan & Organizational Directive: বিতর্ক হোক সবার জন্য উন্মুক্ত",
      date: "07 Nov 2026",
      category: "Circular",
      summary:
        "The Executive Council formally affirms the national mission that debate must remain open, accessible, and inclusive for all students across Bangladesh.",
      fileUrl: "https://facebook.com/BangladeshDebatersSociety",
    },
    {
      id: "notice-02",
      title: "BDS Invitationals 2026 Pre-Registration Circular & Delegation Quota",
      date: "01 Nov 2026",
      category: "Tournament",
      summary:
        "Pre-registration is now active for institutional delegations. Slots are allocated on a first-verified basis across School, College, and Open pools.",
      fileUrl: "/docs/BDS_Invitationals_2026_PreReg_Circular.pdf",
    },
    {
      id: "notice-03",
      title: "National Adjudication Board: Call for Independent Adjudicators",
      date: "24 Oct 2026",
      category: "Adjudication",
      summary:
        "Applications open for certified adjudicators and subsidized judging panels for the upcoming championship season.",
      fileUrl: "https://facebook.com/BangladeshDebatersSociety",
    },
    {
      id: "notice-04",
      title: "Institutional Club Affiliation & Annual Executive Accreditation 2026–2027",
      date: "15 Oct 2026",
      category: "Circular",
      summary:
        "Annual renewal circular for all university, college, and school debating societies to update executive rosters and voting accreditation.",
      fileUrl: "/docs/BDS_Club_Accreditation_Circular_2026.pdf",
    },
    {
      id: "notice-05",
      title: "Asian Parliamentary & British Parliamentary Motion Archive Compendium",
      date: "05 Oct 2026",
      category: "Tournament",
      summary:
        "Comprehensive compilation of debate motions, info slides, and adjudication guidelines released for debaters and institutional coaches.",
      fileUrl: "/resources",
    },
    {
      id: "notice-06",
      title: "Election Commission Gazette: BDS Executive Council Representation & Tenures",
      date: "20 Sep 2026",
      category: "Election",
      summary:
        "Official circular announcing procedural timelines and nomination guidelines for institutional council representatives.",
      fileUrl: "https://facebook.com/BangladeshDebatersSociety",
    },
  ] as NoticeItem[],

  // Official & Educational Resources
  resources: [
    {
      id: "res-1",
      title: "Organization Constitution & Institutional Bylaws of BDS",
      category: "Constitution",
      format: "PDF",
      fileName: "BDS_Constitution_Charter_v2.pdf",
      fileUrl: "https://bds.org.bd/docs/bds-constitution.pdf",
      description:
        "The founding legal charter, democratic voting rules, district wing mandates, and member rights of the society.",
      updatedAt: "Amended 2026",
    },
    {
      id: "res-2",
      title: "Official Asian Parliamentary (AP) Debate Guidelines & Rulebook",
      category: "Debate Guidelines",
      format: "PDF",
      fileName: "Asian_Parliamentary_Debate_Guidelines_2026.pdf",
      fileUrl: "https://bds.org.bd/docs/ap-rulebook-2026.pdf",
      description:
        "Official speaker roles, points of information (POI), reply speech rules, and national adjudicator guidelines.",
      updatedAt: "Jan 2026",
    },
    {
      id: "res-3",
      title: "National Debate Adjudication Directives & Scoring Rubric",
      category: "Directives & Policies",
      format: "PDF",
      fileName: "National_Adjudication_Directives_2026.pdf",
      fileUrl: "https://bds.org.bd/docs/adjudication-rubric.pdf",
      description:
        "Standard speaker score scale (68–82), matter-manner-method weights, and constructive feedback protocols.",
      updatedAt: "Feb 2026",
    },
    {
      id: "res-4",
      title: "Educational Motion Archive & Preparation Handbook (2020–2026)",
      category: "Educational Resources",
      format: "PDF",
      fileName: "Educational_Motions_Bank_Archive.pdf",
      fileUrl: "https://bds.org.bd/docs/motion-archive.pdf",
      description:
        "Compendium of 400+ categorized motions spanning economics, geopolitics, constitution, technology, and philosophy.",
      updatedAt: "2026",
    },
  ] as ResourceItem[],
};
