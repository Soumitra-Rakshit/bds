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

export type CommitteeType = "executive" | "sub-executive";

export interface LeadershipMember {
  id: string;
  name: string;
  role: string;
  initials: string;
  institution: string;
  tenure: string;
  committeeType?: CommitteeType;
  region?: string;
  bio?: string;
  imageUrl?: string;
}

export function getCommitteeType(
  member?: Pick<LeadershipMember, "committeeType"> | null
): CommitteeType {
  return member?.committeeType === "sub-executive" ? "sub-executive" : "executive";
}

export function isExecutiveMember(
  member?: Pick<LeadershipMember, "committeeType"> | null
): boolean {
  return getCommitteeType(member) === "executive";
}

export function isSubExecutiveMember(
  member?: Pick<LeadershipMember, "committeeType"> | null
): boolean {
  return getCommitteeType(member) === "sub-executive";
}

export function getCommitteeRegion(
  member?: Pick<LeadershipMember, "committeeType" | "region"> | null
): string {
  const clean = member?.region?.trim();
  if (clean) return clean;
  return isSubExecutiveMember(member) ? "Regional Committee" : "Central Executive Committee";
}

export interface LeadershipTenurePanel {
  id: string;
  tenure: string;
  committeeType?: CommitteeType;
  region?: string;
  isLatest?: boolean;
  title?: string;
  photoUrl?: string;
  caption?: string;
  description?: string;
  endingLine?: string;
  updatedAt?: string;
}

export const DEFAULT_LEADERSHIP_TENURE_PANELS: LeadershipTenurePanel[] = [
  {
    id: "2026–2027",
    tenure: "2026–2027",
    committeeType: "executive",
    isLatest: true,
    title: "2026–2027 Executive Committee",
    photoUrl: "/images/bds-executive-committee-2026-27.jpg",
    caption:
      "“Leadership is not a title; it is a responsibility to maintain what has been accomplished, to improve what is already there, and to create what comes next.”",
    description:
      "With that responsibility comes the **Bangladesh Debaters Society Executive Committee for 2026–27**. This team of leaders from different institutions, experiences and backgrounds start the new term with one shared vision: To elevate the bar of arguing in Bangla and English in Bangladesh.\n\nThe next few years require more than ambition. They will want honesty in leadership, fairness in competition, openness in governance and inclusivity in community.\n\nThis Executive Committee continues the work of its predecessors, and leads the Society to a bolder, stronger, and more distinguished future.",
    endingLine: "And the next chapter begins.",
  },
  {
    id: "sub-executive::rangpur-regional-committee::2026–27",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    title: "Rangpur Regional Committee 2026–27",
    photoUrl: "/images/rangpur-regional-committee-2026-27.jpg",
    caption:
      "“Expanding the spirit of open, inclusive parliamentary debate across the Rangpur region.”",
    description:
      "Introducing the **Bangladesh Debaters Society — Rangpur Regional Committee for 2026–27**. Operating as a Sub-Executive Committee of BDS, this regional panel connects debaters across schools, colleges, and universities throughout the Rangpur division.\n\nThrough structured debate development, adjudication standards, outreach partnerships, and capacity-building initiatives, the Rangpur Regional Committee carries forward our shared commitment to making debate accessible and open for all.",
    endingLine: "Rangpur Regional Committee · 2026–27.",
  },
];

export function normalizeTenureKey(tenure: string): string {
  const base = tenure
    .trim()
    .replace(/\s*[-–—]+\s*/g, "–")
    .toLowerCase();
  const shortRange = base.match(/^(\d{2})(\d{2})–(\d{2})$/);
  if (shortRange) {
    return `${shortRange[1]}${shortRange[2]}–${shortRange[1]}${shortRange[3]}`;
  }
  return base;
}

export function sortTenuresDescending(tenures: Iterable<string>): string[] {
  const byKey = new Map<string, string>();
  for (const raw of tenures) {
    const clean = (raw || "").trim();
    if (!clean) continue;
    const key = normalizeTenureKey(clean);
    const existing = byKey.get(key);
    if (!existing || clean.length > existing.length) {
      byKey.set(key, clean);
    }
  }
  return Array.from(byKey.values()).sort((a, b) => {
    const ya = parseInt((a.match(/\d{4}/) || ["0"])[0], 10);
    const yb = parseInt((b.match(/\d{4}/) || ["0"])[0], 10);
    if (yb !== ya) return yb - ya;
    return b.localeCompare(a);
  });
}

export function formatTenureShort(tenure: string): string {
  const clean = tenure.trim();
  const match = clean.match(/^(\d{4})\s*[-–—]+\s*(\d{4})$/);
  if (match) {
    const [, startYear, endYear] = match;
    if (startYear.slice(0, 2) === endYear.slice(0, 2)) {
      return `${startYear}–${endYear.slice(2)}`;
    }
    return `${startYear}–${endYear}`;
  }
  return clean;
}

export function hasTenurePanelContent(panel?: LeadershipTenurePanel | null): boolean {
  if (!panel) return false;
  return Boolean(
    panel.photoUrl?.trim() ||
      panel.caption?.trim() ||
      panel.description?.trim() ||
      panel.endingLine?.trim()
  );
}

export function resolveLeadershipTenurePanel(
  tenure: string,
  panels: LeadershipTenurePanel[],
  options?: { committeeType?: CommitteeType; region?: string }
): LeadershipTenurePanel | null {
  const key = normalizeTenureKey(tenure);
  if (!key) return null;
  const targetType: CommitteeType = options?.committeeType || "executive";
  const targetRegion = (options?.region || "").trim().toLowerCase();

  const matches = (p: LeadershipTenurePanel) => {
    const pType = getCommitteeType(p);
    if (pType !== targetType) return false;
    if (normalizeTenureKey(p.tenure || "") !== key) return false;
    if (targetType === "sub-executive") {
      return (p.region || "").trim().toLowerCase() === targetRegion;
    }
    return true;
  };

  const saved = panels.find(matches);
  if (saved) return saved;
  const fallback = DEFAULT_LEADERSHIP_TENURE_PANELS.find(matches);
  return fallback || null;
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
    full: "Open",
    description: "",
  },
  IC: {
    short: "IC",
    full: "IC (Inter Club)",
    description: "",
  },
  "ISC (Open)": {
    short: "ISC (Open)",
    full: "ISC (Open)",
    description: "",
  },
  "ISC (Institutional)": {
    short: "ISC (Institutional)",
    full: "ISC (Institutional)",
    description: "",
  },
  IV: {
    short: "IV",
    full: "IV (Inter-Versity)",
    description: "",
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
  AP: { short: "AP", full: "Asian Parliamentary" },
  BP: { short: "BP", full: "British Parliamentary" },
  Traditionals: { short: "Traditionals", full: "Bangla Traditional Debate" },
  Australs: { short: "Australs", full: "Australasian Parliamentary" },
};

const SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parseUtcDateParts(raw: string): { day: number; month: string; year: number } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[T\s])/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const monthIdx = Number(isoMatch[2]) - 1;
    const day = Number(isoMatch[3]);
    if (monthIdx >= 0 && monthIdx < 12 && day >= 1 && day <= 31) {
      return { day, month: SHORT_MONTHS[monthIdx], year };
    }
  }
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const parsed = new Date(hasTz ? trimmed : `${trimmed} UTC`);
  const d = Number.isNaN(parsed.getTime()) ? new Date(trimmed) : parsed;
  if (Number.isNaN(d.getTime())) return null;
  return {
    day: d.getUTCDate(),
    month: SHORT_MONTHS[d.getUTCMonth()],
    year: d.getUTCFullYear(),
  };
}

export function formatDateRange(start?: string, end?: string): string {
  if (!start && !end) return "";
  if (start && !end) {
    const s = parseUtcDateParts(start);
    return s ? `${s.day} ${s.month} ${s.year}` : start;
  }
  if (!start && end) {
    const e = parseUtcDateParts(end);
    return e ? `${e.day} ${e.month} ${e.year}` : end;
  }
  const s = parseUtcDateParts(start!);
  const e = parseUtcDateParts(end!);
  if (!s || !e) {
    return `${start} – ${end}`;
  }
  if (s.year === e.year && s.month === e.month) {
    return s.day === e.day
      ? `${s.day} ${s.month} ${s.year}`
      : `${s.day}–${e.day} ${s.month} ${s.year}`;
  }
  if (s.year === e.year) {
    return `${s.day} ${s.month} – ${e.day} ${e.month} ${s.year}`;
  }
  return `${s.day} ${s.month} ${s.year} – ${e.day} ${e.month} ${e.year}`;
}

export function formatTournamentDescription(raw?: string): string {
  if (!raw) return "";
  let text = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  text = text.replace(
    /\s+(?=(?:Event Details|Tournament Details|Date|Dates|Schedule|Format|Category|Categories|Structure|Team Cap|Slot Cap|Total Slots|Slots|Registration Fee|Reg Fee|Team Fee|Fee|Venue|Location|Platform|Eligibility|Registration Deadline|Pre-Registration Deadline|Deadline|Payment|Bkash|Nagad|Registration Form|Pre-Registration Link|Registration Link|Contact|For [Qq]ueries)\s*[:\-–—])/g,
    "\n\n"
  );
  text = text.replace(/\n{3,}/g, "\n\n").trim();
  return text;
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
  return `৳ ${formattedNum} BDT${trimmedNote}`;
}

export function sanitizeFeeDisplay(feeStr?: string): string {
  if (!feeStr || feeStr.trim().toUpperCase() === "TBA") return "TBA";
  const { amount, currency, note, isTba } = parseFeeString(feeStr);
  if (isTba) return "TBA";
  return formatFeeString(amount, currency, note, false);
}

export type PreRegFieldType =
  | "text"
  | "textarea"
  | "radio"
  | "checkbox"
  | "select"
  | "file"
  | "linear_scale"
  | "date"
  | "time"
  | "email"
  | "tel"
  | "number"
  | "url"
  | "section"
  | "title_block"
  | "image_block";

export type PreRegFileCategory =
  | "document"
  | "spreadsheet"
  | "pdf"
  | "video"
  | "presentation"
  | "drawing"
  | "image"
  | "audio";

export const PRE_REG_FILE_TYPE_META: Record<
  PreRegFileCategory,
  { label: string; accept: string; extensions: string[] }
> = {
  document: {
    label: "Document",
    accept: ".doc,.docx,.txt,.rtf,.odt",
    extensions: ["doc", "docx", "txt", "rtf", "odt"],
  },
  spreadsheet: {
    label: "Spreadsheet",
    accept: ".xls,.xlsx,.csv,.ods",
    extensions: ["xls", "xlsx", "csv", "ods"],
  },
  pdf: {
    label: "PDF",
    accept: ".pdf,application/pdf",
    extensions: ["pdf"],
  },
  video: {
    label: "Video",
    accept: "video/*,.mp4,.mov,.webm,.avi",
    extensions: ["mp4", "mov", "webm", "avi", "mkv"],
  },
  presentation: {
    label: "Presentation",
    accept: ".ppt,.pptx,.odp,.key",
    extensions: ["ppt", "pptx", "odp", "key"],
  },
  drawing: {
    label: "Drawing",
    accept: ".svg,.png,.jpg,.jpeg,.webp",
    extensions: ["svg", "png", "jpg", "jpeg", "webp"],
  },
  image: {
    label: "Image",
    accept: "image/*,.png,.jpg,.jpeg,.webp,.gif",
    extensions: ["png", "jpg", "jpeg", "webp", "gif", "heic"],
  },
  audio: {
    label: "Audio",
    accept: "audio/*,.mp3,.wav,.m4a,.ogg",
    extensions: ["mp3", "wav", "m4a", "ogg", "aac"],
  },
};

export type PreRegConditionOperator =
  | "equals"
  | "not_equals"
  | "contains"
  | "is_empty"
  | "is_not_empty";

export interface PreRegFieldCondition {
  fieldId: string;
  operator: PreRegConditionOperator;
  value?: string;
}

export interface PreRegFieldLogic {
  enabled: boolean;
  match: "all" | "any";
  rules: PreRegFieldCondition[];
}

export type EventFormPhase = "pre_registration" | "slot_confirmation" | "adjudicator" | "custom";
export type TournamentFormStatus = "draft" | "published";
export type FormSurfaceTheme = "clean" | "tinted" | "editorial";

export interface PreRegFormField {
  id: string;
  key: string;
  label: string;
  type: PreRegFieldType;
  required: boolean;
  placeholder?: string;
  helpText?: string;
  options?: string[];
  enabled: boolean;
  imageUrl?: string;
  allowOther?: boolean;
  fileRestrictTypes?: boolean;
  allowedFileTypes?: PreRegFileCategory[];
  maxFiles?: 1 | 5 | 10;
  maxFileSizeMb?: 1 | 10 | 25 | 50 | 100;
  scaleMin?: number;
  scaleMax?: number;
  scaleMinLabel?: string;
  scaleMaxLabel?: string;
  condition?: PreRegFieldLogic;
}

export interface PreRegFormConfig {
  title: string;
  description?: string;
  headerImageUrl?: string;
  accentColor?: string;
  surfaceTheme?: FormSurfaceTheme;
  ctaLabel?: string;
  submitLabel?: string;
  fields: PreRegFormField[];
}

export interface FormSheetSyncConfig {
  enabled: boolean;
  mode?: "oauth" | "webhook";
  spreadsheetId?: string;
  sheetUrl: string;
  webhookUrl: string;
  sheetTabName: string;
  webhookSecret: string;
  autoCreateSummary: boolean;
}

export interface TournamentFormDocument {
  id: string;
  name: string;
  kind: EventFormPhase;
  status: TournamentFormStatus;
  config: PreRegFormConfig;
  sheetSync?: FormSheetSyncConfig;
  createdAt: string;
  updatedAt: string;
}

export function createDefaultPreRegForm(categories?: TournamentCategory[]): PreRegFormConfig {
  const divOptions =
    categories && categories.length > 0 ? [...categories] : [...TOURNAMENT_CATEGORIES];

  return {
    title: "Pre-Registration Form",
    description: "",
    headerImageUrl: "",
    accentColor: "#4374DA",
    ctaLabel: "Confirm your slot",
    submitLabel: "Submit",
    fields: [
      {
        id: "pr-team-name",
        key: "teamName",
        label: "Team Name",
        type: "text",
        required: true,
        placeholder: "e.g. DUDS Alpha",
        enabled: true,
      },
      {
        id: "pr-institution",
        key: "institution",
        label: "Institution / Club",
        type: "text",
        required: true,
        placeholder: "School, College, or University",
        enabled: true,
      },
      {
        id: "pr-division",
        key: "division",
        label: "Category / Division",
        type: "select",
        required: true,
        options: divOptions,
        enabled: true,
      },
      {
        id: "pr-leader-name",
        key: "teamLeaderName",
        label: "Team Leader Name",
        type: "text",
        required: true,
        placeholder: "Full name of primary contact",
        enabled: true,
      },
      {
        id: "pr-leader-phone",
        key: "leaderPhone",
        label: "Phone / WhatsApp",
        type: "tel",
        required: true,
        placeholder: "+880 1XXX-XXXXXX",
        enabled: true,
      },
      {
        id: "pr-leader-email",
        key: "leaderEmail",
        label: "Email Address",
        type: "email",
        required: true,
        placeholder: "name@example.com",
        enabled: true,
      },
      {
        id: "pr-speaker-2",
        key: "speaker2Name",
        label: "Speaker 2 Name",
        type: "text",
        required: true,
        placeholder: "Full name",
        enabled: true,
      },
      {
        id: "pr-speaker-3",
        key: "speaker3Name",
        label: "Speaker 3 Name",
        type: "text",
        required: true,
        placeholder: "Full name",
        enabled: true,
      },
      {
        id: "pr-adjudicator",
        key: "adjudicatorName",
        label: "Adjudicator Name",
        type: "text",
        required: false,
        placeholder: "Optional",
        enabled: true,
      },
    ],
  };
}

export function createDefaultSlotConfirmationForm(categories?: TournamentCategory[]): PreRegFormConfig {
  const divOptions =
    categories && categories.length > 0 ? [...categories] : [...TOURNAMENT_CATEGORIES];

  return {
    title: "Slot Confirmation & Payment Form",
    description: "Confirm your team's slot by submitting your payment details.",
    headerImageUrl: "",
    accentColor: "#059669",
    ctaLabel: "Confirm Your Slot",
    submitLabel: "Confirm Slot",
    fields: [
      {
        id: "sc-team-name",
        key: "teamName",
        label: "Team Name",
        type: "text",
        required: true,
        placeholder: "e.g. DUDS Alpha",
        enabled: true,
      },
      {
        id: "sc-ref-code",
        key: "referenceCode",
        label: "Pre-Registration Reference Code",
        type: "text",
        required: true,
        placeholder: "e.g. BDS-INV26-1234",
        enabled: true,
      },
      {
        id: "sc-institution",
        key: "institution",
        label: "Institution / Club",
        type: "text",
        required: true,
        placeholder: "School, College, or University",
        enabled: true,
      },
      {
        id: "sc-division",
        key: "division",
        label: "Category / Division",
        type: "select",
        required: true,
        options: divOptions,
        enabled: true,
      },
      {
        id: "sc-payment-method",
        key: "paymentMethod",
        label: "Payment Method",
        type: "radio",
        required: true,
        options: ["bKash", "Nagad", "Rocket", "Bank Transfer"],
        enabled: true,
      },
      {
        id: "sc-trx-id",
        key: "transactionId",
        label: "Transaction ID",
        type: "text",
        required: true,
        placeholder: "Enter payment transaction ID",
        enabled: true,
      },
      {
        id: "sc-payment-slip",
        key: "paymentSlip",
        label: "Payment Screenshot / Receipt",
        type: "file",
        required: true,
        fileRestrictTypes: true,
        allowedFileTypes: ["image", "pdf"],
        maxFiles: 1,
        maxFileSizeMb: 10,
        enabled: true,
      },
      {
        id: "sc-leader-phone",
        key: "leaderPhone",
        label: "Contact Phone / WhatsApp",
        type: "tel",
        required: true,
        placeholder: "+880 1XXX-XXXXXX",
        enabled: true,
      },
    ],
  };
}

export function createBlankTournamentForm(): PreRegFormConfig {
  return {
    title: "Untitled Form",
    description: "",
    headerImageUrl: "",
    accentColor: "#4374DA",
    surfaceTheme: "clean",
    ctaLabel: "Register",
    submitLabel: "Submit",
    fields: [
      {
        id: `pr-${Date.now()}`,
        key: "question_1",
        label: "Untitled Question",
        type: "text",
        required: true,
        enabled: true,
      },
    ],
  };
}

export function createDefaultAdjudicatorForm(): PreRegFormConfig {
  return {
    title: "Adjudicator Information Form",
    description: "Submit your adjudicator details for tabbing and tournament logistics.",
    headerImageUrl: "",
    accentColor: "#4F46E5",
    surfaceTheme: "clean",
    ctaLabel: "Register as Adjudicator",
    submitLabel: "Submit Adjudicator Info",
    fields: [
      {
        id: "adj-role",
        key: "adjudicatorRole",
        label: "Adjudicator Category",
        type: "radio",
        required: true,
        options: [
          "Core Adjudicator",
          "Deputy Core Adjudicator",
          "Invited Adjudicator",
          "Independent Adjudicator",
        ],
        enabled: true,
      },
      {
        id: "adj-name",
        key: "teamLeaderName",
        label: "Full Name (for Tab)",
        type: "text",
        required: true,
        placeholder: "Your full name as it should appear on Tab",
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "is_not_empty" }],
        },
      },
      {
        id: "adj-photo",
        key: "adjudicatorPhoto",
        label: "Portrait / ID Photo",
        type: "file",
        required: true,
        fileRestrictTypes: true,
        allowedFileTypes: ["image"],
        maxFiles: 1,
        maxFileSizeMb: 10,
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "is_not_empty" }],
        },
      },
      {
        id: "adj-phone",
        key: "leaderPhone",
        label: "Phone / WhatsApp Number",
        type: "tel",
        required: true,
        placeholder: "+880 1XXX-XXXXXX",
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "is_not_empty" }],
        },
      },
      {
        id: "adj-email",
        key: "leaderEmail",
        label: "Email Address (for Tabbycat / Tab)",
        type: "email",
        required: true,
        placeholder: "name@example.com",
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "is_not_empty" }],
        },
      },
      {
        id: "adj-institution",
        key: "institution",
        label: "Primary Institution / Club Affiliation",
        type: "text",
        required: true,
        placeholder: "School, College, University, or Club",
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "is_not_empty" }],
        },
      },
      {
        id: "adj-clashes",
        key: "tabClashes",
        label: "Institutional / Personal Clashes (for Tab)",
        type: "textarea",
        required: false,
        placeholder: "List any teams, speakers, or institutions you cannot judge",
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "is_not_empty" }],
        },
      },
      {
        id: "adj-portfolio",
        key: "adjPortfolio",
        label: "Core Portfolio / Designation",
        type: "text",
        required: false,
        placeholder: "e.g. Chief Adjudicator, Equity, Motion Committee",
        enabled: true,
        condition: {
          enabled: true,
          match: "any",
          rules: [
            { fieldId: "adj-role", operator: "equals", value: "Core Adjudicator" },
            { fieldId: "adj-role", operator: "equals", value: "Deputy Core Adjudicator" },
          ],
        },
      },
      {
        id: "adj-bio",
        key: "adjBio",
        label: "Short Bio (for Announcement)",
        type: "textarea",
        required: false,
        placeholder: "Brief debating & adjudication bio",
        enabled: true,
        condition: {
          enabled: true,
          match: "any",
          rules: [
            { fieldId: "adj-role", operator: "equals", value: "Core Adjudicator" },
            { fieldId: "adj-role", operator: "equals", value: "Deputy Core Adjudicator" },
          ],
        },
      },
      {
        id: "adj-invited-by",
        key: "invitingAuthority",
        label: "Invited By / Reference",
        type: "text",
        required: false,
        placeholder: "Name of Core / Organizing Committee contact",
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "equals", value: "Invited Adjudicator" }],
        },
      },
      {
        id: "adj-invited-creds",
        key: "judgingCredentials",
        label: "Past Major Judging Credentials",
        type: "textarea",
        required: false,
        placeholder: "Notable breaks, finals judged, or CAP roles",
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "equals", value: "Invited Adjudicator" }],
        },
      },
      {
        id: "adj-invited-avail",
        key: "availability",
        label: "Round / Day Availability",
        type: "text",
        required: false,
        placeholder: "e.g. All rounds, or Day 1 & Day 2 only",
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "equals", value: "Invited Adjudicator" }],
        },
      },
      {
        id: "adj-ia-cv",
        key: "adjudicationCv",
        label: "Debate & Adjudication CV / Past Breaks",
        type: "textarea",
        required: true,
        placeholder: "List your debating & adjudication experience for accreditation",
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "equals", value: "Independent Adjudicator" }],
        },
      },
      {
        id: "adj-ia-div",
        key: "division",
        label: "Preferred Judging Division",
        type: "select",
        required: false,
        options: [...TOURNAMENT_CATEGORIES],
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "equals", value: "Independent Adjudicator" }],
        },
      },
      {
        id: "adj-ia-avail",
        key: "availability",
        label: "Round / Day Availability",
        type: "text",
        required: false,
        placeholder: "e.g. All rounds, or Day 1 & Day 2 only",
        enabled: true,
        condition: {
          enabled: true,
          match: "all",
          rules: [{ fieldId: "adj-role", operator: "equals", value: "Independent Adjudicator" }],
        },
      },
    ],
  };
}

function defaultCtaForKind(kind: EventFormPhase): string {
  switch (kind) {
    case "pre_registration":
      return "Confirm your slot";
    case "slot_confirmation":
      return "Confirm Your Slot";
    case "adjudicator":
      return "Register as Adjudicator";
    default:
      return "Register";
  }
}

export function slugifyUrlSegment(raw: string, maxLen = 40): string {
  const clean = (raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (clean.length <= maxLen) return clean;
  return clean.slice(0, maxLen).replace(/-+$/g, "");
}

export function getEventSlug(t: Pick<TournamentItem, "id" | "title">): string {
  return slugifyUrlSegment(t.title, 44) || t.id;
}

export function getFormSlug(
  form: Pick<TournamentFormDocument, "id" | "name" | "kind" | "config">
): string {
  if (form.kind === "pre_registration") return "pre-reg";
  if (form.kind === "slot_confirmation") return "slot-confirmation";
  if (form.kind === "adjudicator") return "adjudicator";
  return slugifyUrlSegment(form.config?.title || form.name || form.id, 28) || form.id;
}

export function findTournamentBySlug(
  tournaments: TournamentItem[],
  slug: string
): TournamentItem | null {
  const clean = decodeURIComponent(slug || "").trim().toLowerCase();
  if (!clean) return null;
  return (
    tournaments.find(
      (t) => getEventSlug(t).toLowerCase() === clean || t.id.toLowerCase() === clean
    ) || null
  );
}

export function findFormBySlug(
  tournamentForms: TournamentFormDocument[],
  formSlug: string,
  preferredIds?: string[]
): TournamentFormDocument | null {
  const clean = decodeURIComponent(formSlug || "").trim().toLowerCase();
  if (!clean) return null;
  const preferredSet = new Set((preferredIds || []).filter(Boolean));
  const preferred = preferredSet.size > 0
    ? tournamentForms.filter((f) => preferredSet.has(f.id))
    : [];
  const matchFn = (f: TournamentFormDocument) =>
    getFormSlug(f).toLowerCase() === clean ||
    f.id.toLowerCase() === clean ||
    f.kind.toLowerCase() === clean;
  return preferred.find(matchFn) || tournamentForms.find(matchFn) || null;
}

export function getActiveEventForm(
  tournament?: TournamentItem | null,
  tournamentForms?: TournamentFormDocument[]
): {
  phase: EventFormPhase;
  config: PreRegFormConfig;
  ctaLabel: string;
  formId?: string;
} {
  const cats = tournament ? getTournamentCategories(tournament) : undefined;

  if (tournament?.activeFormId && Array.isArray(tournamentForms) && tournamentForms.length > 0) {
    const publishedMatch = tournamentForms.find(
      (f) => f.id === tournament.activeFormId && f.status === "published"
    );
    const anyMatch = publishedMatch || tournamentForms.find((f) => f.id === tournament.activeFormId);
    if (anyMatch) {
      return {
        phase: anyMatch.kind,
        config: anyMatch.config,
        ctaLabel: anyMatch.config.ctaLabel?.trim() || defaultCtaForKind(anyMatch.kind),
        formId: anyMatch.id,
      };
    }
  }

  const phase: EventFormPhase =
    tournament?.activeFormType === "slot_confirmation" ? "slot_confirmation" : "pre_registration";

  if (phase === "slot_confirmation") {
    const config = tournament?.slotConfirmationForm?.fields
      ? tournament.slotConfirmationForm
      : createDefaultSlotConfirmationForm(cats);
    return {
      phase,
      config,
      ctaLabel: config.ctaLabel?.trim() || "Confirm Your Slot",
    };
  }

  const config = tournament?.preRegForm?.fields
    ? tournament.preRegForm
    : createDefaultPreRegForm(cats);
  const rawCta = config.ctaLabel?.trim();
  return {
    phase,
    config,
    ctaLabel: !rawCta || rawCta === "Pre-Register" ? "Confirm your slot" : rawCta,
  };
}

export function getActiveEventForms(
  tournament?: TournamentItem | null,
  tournamentForms?: TournamentFormDocument[]
): {
  phase: EventFormPhase;
  config: PreRegFormConfig;
  ctaLabel: string;
  formId?: string;
}[] {
  const primary = getActiveEventForm(tournament, tournamentForms);
  const results = [primary];

  if (
    Array.isArray(tournament?.attachedFormIds) &&
    tournament.attachedFormIds.length > 0 &&
    Array.isArray(tournamentForms) &&
    tournamentForms.length > 0
  ) {
    for (const fid of tournament.attachedFormIds) {
      if (!fid || fid === primary.formId) continue;
      const publishedMatch = tournamentForms.find(
        (f) => f.id === fid && f.status === "published"
      );
      const anyMatch = publishedMatch || tournamentForms.find((f) => f.id === fid);
      if (anyMatch) {
        results.push({
          phase: anyMatch.kind,
          config: anyMatch.config,
          ctaLabel: anyMatch.config.ctaLabel?.trim() || defaultCtaForKind(anyMatch.kind),
          formId: anyMatch.id,
        });
        if (results.length >= 2) break;
      }
    }
  }

  return results;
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
  description: string;
  activeFormId?: string;
  attachedFormIds?: string[];
  activeFormType?: EventFormPhase;
  preRegForm?: PreRegFormConfig;
  slotConfirmationForm?: PreRegFormConfig;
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

export const RANGPUR_SUB_EXECUTIVE_2026_27: LeadershipMember[] = [
  {
    id: "rangpur-2026-27-1-munaim-mushfirat",
    name: "Munim Musfirat",
    role: "Strategic Advisor",
    initials: "MM",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/munaim-mushfirat.png",
  },
  {
    id: "rangpur-2026-27-2-faiyaz-ahnaf",
    name: "Faiyaz Ahnaf",
    role: "Director, Rangpur Region",
    initials: "FA",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/faiyaz-ahnaf.png",
  },
  {
    id: "rangpur-2026-27-3-redowan-hossain-rishad",
    name: "Redowan Hossain Rishad",
    role: "Deputy Director",
    initials: "RR",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/redowan-hossain-rishad.png",
  },
  {
    id: "rangpur-2026-27-4-anas-mahmud",
    name: "Anas Mahmud",
    role: "Treasurer",
    initials: "AM",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/anas-mahmud.png",
  },
  {
    id: "rangpur-2026-27-5-pk-progga-roy",
    name: "P. K. Progga Roy",
    role: "Head of Debate Development",
    initials: "PR",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/pk-progga-roy.png",
  },
  {
    id: "rangpur-2026-27-6-samiul-islam",
    name: "Samiul Islam",
    role: "Head of Outreach & Partnership",
    initials: "SI",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/samiul-islam.png",
  },
  {
    id: "rangpur-2026-27-7-sadman-saifi",
    name: "Sadman Saife",
    role: "Head of Training & Capacity Building",
    initials: "SS",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/sadman-saifi.png",
  },
  {
    id: "rangpur-2026-27-8-mahir-abrar-rahman",
    name: "Mahir Abrar Rahman",
    role: "Head of Media & Communications",
    initials: "MR",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/mahir-abrar-rahman.png",
  },
  {
    id: "rangpur-2026-27-9-mahfuz-ahmed",
    name: "Mahfuz Ahmed",
    role: "Office Secretary",
    initials: "MA",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/mahfuz-ahmed.png",
  },
  {
    id: "rangpur-2026-27-10-syeda-mahia-jannat",
    name: "Syeda Mahia Jannat",
    role: "Head of Adjudication & Tabulation",
    initials: "MJ",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/syeda-mahia-jannat.png",
  },
  {
    id: "rangpur-2026-27-11-faiza-afrin",
    name: "Faiza Afrin",
    role: "Head of Membership Affairs",
    initials: "FA",
    institution: "Rangpur Regional Committee, Bangladesh Debaters Society",
    tenure: "2026–27",
    committeeType: "sub-executive",
    region: "Rangpur Regional Committee",
    imageUrl: "/uploads/faiza-afrin.png",
  },
];

export function mergeSeededSubExecutiveMembers(
  members: LeadershipMember[],
  trashItems?: { entityType?: string; item?: { id?: string } }[]
): LeadershipMember[] {
  const normalizeNames = (list: LeadershipMember[]) =>
    list.map((m) => {
      if (m.id === "rangpur-2026-27-1-munaim-mushfirat" && m.name === "Munaim Mushfirat") {
        return { ...m, name: "Munim Musfirat" };
      }
      if (m.id === "rangpur-2026-27-7-sadman-saifi" && m.name === "Sadman Saifi") {
        return { ...m, name: "Sadman Saife" };
      }
      return m;
    });

  const hasAnySubExec = members.some(
    (m) => m.committeeType === "sub-executive" || (m.id || "").startsWith("rangpur-2026-27-")
  );
  if (hasAnySubExec) return normalizeNames(members);

  const hasTrashedSeed = (trashItems || []).some(
    (t) =>
      t.entityType === "leadership" &&
      typeof t.item?.id === "string" &&
      t.item.id.startsWith("rangpur-2026-27-")
  );
  if (hasTrashedSeed) return normalizeNames(members);

  return normalizeNames([...members, ...RANGPUR_SUB_EXECUTIVE_2026_27]);
}

export const siteContent = {
  // Brand & Identity
  brand: {
    name: "Bangladesh Debaters Society",
    shortName: "BDS",
    sloganBn: "বিতর্ক হোক সবার জন্য উন্মুক্ত",
    sloganEn: "Debate Belongs to Everyone",
    foundingYear: 2026,
    tagline: "Where ideas collide, understanding begins.",
    overview:
      "Since 2026, the Bangladesh Debaters Society (BDS) has been working to strengthen debating culture across Bangladesh. By connecting students from schools, colleges, and universities across the country, BDS aims to make debate more accessible and inclusive while encouraging critical thinking, confident expression, and the free exchange of ideas.",
    logoLight: "/bds-logo-light-trimmed.png",
    logoDark: "/bds-logo-dark-trimmed.png",
    logoFullLight: "/bds-logo-light.png",
    logoFullDark: "/bds-logo-dark.png",
    defaultCover: "/images/bds-default-cover.jpg",
    executiveBanner: "/images/bds-executive-committee-2026-27.jpg",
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

  // Executive Leadership (Confirmed 2026–27 Executive Committee Roster)
  leadership: [
    {
      id: "chairman",
      name: "Zaman Apple",
      role: "Chairman",
      initials: "ZA",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Leading national debate development, parliamentary tournaments, and institutional circuit expansion across Bangladesh.",
    },
    {
      id: "deputy-chairman",
      name: "Soumitra Rakshit",
      role: "Deputy Chairman",
      initials: "SR",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Coordinating national invitationals, adjudication standards, digital innovation, and competitive debate excellence.",
    },
    {
      id: "co-chairman",
      name: "Hasibur Rahman",
      role: "Co Chairman",
      initials: "HR",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Overseeing strategic tournament partnerships, inter-institutional outreach, and governance coordination.",
    },
    {
      id: "treasurer",
      name: "Md Munzurul Hasan",
      role: "Treasurer",
      initials: "MH",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Managing institutional finances, tournament grants, delegation registration accounts, and fiscal transparency.",
    },
    {
      id: "organizing-director",
      name: "Md. Yakub Hossain",
      role: "Organizing Director",
      initials: "YH",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Directing end-to-end tournament logistics, venue operations, and national championship execution.",
    },
    {
      id: "assistant-organizing-2",
      name: "Sabiha Faiza Nuha",
      role: "Assistant Organizing Director",
      initials: "SN",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Coordinating school and college debating divisions, team onboarding, and hospitality.",
    },
    {
      id: "pr-partnership-director",
      name: "Nahian Kabir Tamim",
      role: "PR & Partnership Director",
      initials: "NT",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Forging institutional alliances, media partnerships, and sponsor relations across the national circuit.",
    },
    {
      id: "media-communication-director",
      name: "Rumi Akter",
      role: "Media & Communication Director",
      initials: "RA",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Leading official publications, press releases, visual branding, and public communications.",
    },
    {
      id: "member-affairs-director",
      name: "Md Rafi",
      role: "Member & Affairs Director",
      initials: "MR",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Managing debater relations, club affiliations, and community engagement across institutions.",
    },
    {
      id: "training-development-director",
      name: "Tasmiya Tabassum Orpita",
      role: "Training & Development Director",
      initials: "TO",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Designing debate workshops, novice bootcamps, and adjudication training curricula.",
    },
    {
      id: "executive-officer-1",
      name: "Hameem Ur Rahman Khan Prottoy",
      role: "Executive Officer",
      initials: "HP",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Executing core administrative operations and inter-wing coordination.",
    },
    {
      id: "executive-officer-2",
      name: "Maniul Islam Mahin",
      role: "Executive Officer",
      initials: "MM",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Supporting national tournament outreach and organizational initiatives.",
    },
    {
      id: "executive-officer-3",
      name: "Khadimul Islam Selim",
      role: "Executive Officer",
      initials: "KS",
      institution: "Executive Committee, Bangladesh Debaters Society",
      tenure: "2026–2027",
      bio: "Assisting in tournament logistics, documentation, and member services.",
    },
    ...RANGPUR_SUB_EXECUTIVE_2026_27,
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
      imageUrl: "/images/bds-invitationals-2026.jpg",
      status: "Pre-Registration Open",
      description:
        "Signature BDS Championship • AP (Asian Parliamentary 3v3) • Unique auction-based team builder pool drafting across school, college, and open circuits.",
    },
    {
      id: "bds-nationals-2026",
      title: "1st BDS Nationals 2026",
      organizer: "Bangladesh Debaters Society",
      locationType: "Online",
      city: "Online Virtual",
      venue: "BDS Official Discord",
      category: "Open",
      categories: ["Open", "IC", "ISC (Open)"],
      format: "AP",
      startDate: "2026-12-26",
      endDate: "2026-12-28",
      dates: "26–28 Dec 2026",
      teamFee: "BDT 1,500 / Team",
      slotsFilled: 36,
      totalSlots: 48,
      facebookEventUrl: "https://www.facebook.com/BangladeshDebatersSociety",
      imageUrl: "/images/bds-nationals-2026.jpg",
      status: "Pre-Registration Open",
      description:
        "The Stage. The Glory. The Legacy. Flagship national championship uniting premier debaters and adjudicators across Bangladesh.",
    },
    {
      id: "bds-national-school-college-2026",
      title: "BDS National School & College Parliamentary 2027",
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
      imageUrl: "/images/bds-default-cover.jpg",
      status: "Pre-Registration Open",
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
      imageUrl: "/images/bds-default-cover.jpg",
      status: "Pre-Registration Open",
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
      imageUrl: "/images/bds-default-cover.jpg",
      status: "Pre-Registration Scheduled",
      description:
        "Inter Club category • Premier club-vs-club national invitational tournament in BP format.",
    },
  ] as TournamentItem[],

  // External Circuit Tournaments
  circuitTournaments: [
    {
      id: "circuit-du-iv",
      title: "DUDS National Inter-Versity 2027",
      organizer: "Dhaka University Debating Society (DUDS)",
      locationType: "Offline",
      city: "Dhaka",
      venue: "Curzon Hall, University of Dhaka",
      venueMapUrl: "https://maps.google.com/?q=Curzon+Hall+Dhaka",
      category: "IV",
      categories: ["IV", "Open"],
      format: "AP",
      startDate: "2027-01-20",
      endDate: "2027-01-22",
      dates: "20–22 Jan 2027",
      teamFee: "BDT 2,500 / Team",
      totalSlots: 48,
      preRegUrl: "https://forms.gle/duds-iv-2026",
      facebookEventUrl: "https://www.facebook.com/BangladeshDebatersSociety",
      imageUrl: "/images/bds-default-cover.jpg",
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
      startDate: "2027-01-28",
      endDate: "2027-01-30",
      dates: "28–30 Jan 2027",
      teamFee: "BDT 1,800 / Team",
      totalSlots: 32,
      facebookEventUrl: "https://www.facebook.com/BangladeshDebatersSociety",
      imageUrl: "/images/bds-default-cover.jpg",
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
      imageUrl: "/images/bds-default-cover.jpg",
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
      title: "Executive Committee 2026–27 Official Roster & Portfolio Gazette",
      date: "15 Oct 2026",
      category: "Circular",
      summary:
        "Official announcement of the 2026–27 Bangladesh Debaters Society Executive Committee, led by Chairman Zaman Apple and Deputy Chairman Soumitra Rakshit.",
      fileUrl: "/leadership",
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
      title: "1st BDS Nationals 2026: Official Tournament Format & Equity Briefing",
      date: "20 Sep 2026",
      category: "Tournament",
      summary:
        "Official circular announcing the schedule, tabbing standards, and equity guidelines for the 1st BDS Nationals.",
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
        "The founding legal charter, governance structure, executive mandates, and member rights of the society.",
      updatedAt: "2026",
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
      title: "Educational Motion Archive & Preparation Handbook",
      category: "Educational Resources",
      format: "PDF",
      fileName: "Educational_Motions_Bank_Archive.pdf",
      fileUrl: "https://bds.org.bd/docs/motion-archive.pdf",
      description:
        "Compendium of categorized motions spanning economics, geopolitics, law, technology, and philosophy.",
      updatedAt: "2026",
    },
  ] as ResourceItem[],
};
