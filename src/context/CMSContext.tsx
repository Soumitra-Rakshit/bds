"use client";

import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  siteContent,
  DEFAULT_LEADERSHIP_TENURE_PANELS,
  TournamentItem,
  CircuitTournamentItem,
  NoticeItem,
  LeadershipMember,
  LeadershipTenurePanel,
  TournamentCategory,
  TournamentFormat,
  EventFormPhase,
  TournamentFormDocument,
  getTournamentCategories,
  formatDateRange,
  normalizeTenureKey,
  sanitizeFeeDisplay,
  getCommitteeType,
  isExecutiveMember,
  mergeSeededSubExecutiveMembers,
} from "@/content/siteContent";
import type { RegistrationRecord } from "@/lib/supabase";
import { ResourceItem } from "@/content/siteContent";
import { HERO_MEMORIES, type HeroMemoryItem } from "@/content/heroMemories";
import { frontendCache, notifyServiceWorkerInvalidateCms } from "@/lib/frontendCache";
import { secureFetch } from "@/lib/securityClient";
import { isAdminHostname } from "@/context/PortalContext";

export type { ResourceItem };

export interface SiteBrand {
  name: string;
  shortName: string;
  sloganBn: string;
  sloganEn: string;
  foundingYear: number;
  tagline: string;
  overview: string;
  logoUrl?: string;
  logoLightUrl?: string;
  logoDarkUrl?: string;
  logoFullLightUrl?: string;
  logoFullDarkUrl?: string;
  logoType?: "svg" | "image";
  crestMotto?: string;
  faviconUrl?: string;
}

export interface SiteContact {
  office: string;
  phone: string;
  phones?: string[];
  email: string;
  facebook?: string;
  instagram?: string;
  officeHours?: string;
}

export interface SiteSocials {
  facebook: string;
  instagram?: string;
  youtube: string;
  linkedin: string;
}

export type AdminRole = "Super Admin" | "Admin" | "Temporary Role";

export type CMSModulePermission =
  | "dashboard"
  | "notices"
  | "tournaments"
  | "registrations"
  | "forms"
  | "circuit"
  | "leadership"
  | "resources"
  | "inquiries"
  | "brand"
  | "settings"
  | "users";

export const DEFAULT_ROLE_PERMISSIONS: Record<AdminRole, CMSModulePermission[]> = {
  "Super Admin": [
    "dashboard",
    "notices",
    "tournaments",
    "registrations",
    "forms",
    "circuit",
    "leadership",
    "resources",
    "inquiries",
    "brand",
    "settings",
    "users",
  ],
  "Admin": [
    "dashboard",
    "notices",
    "tournaments",
    "registrations",
    "forms",
    "circuit",
    "leadership",
    "resources",
    "inquiries",
  ],
  "Temporary Role": [
    "dashboard",
  ],
};

export const MODULE_METADATA: { id: CMSModulePermission; label: string; description: string }[] = [
  { id: "dashboard", label: "Executive Dashboard", description: "Real-time key statistics & fast action shortcuts" },
  { id: "notices", label: "Notices & Circulars", description: "Publish official notices, gazettes, and resolutions" },
  { id: "tournaments", label: "BDS Tournaments", description: "Create and administer official BDS championships" },
  { id: "registrations", label: "Pre-Registrations & Teams", description: "Review and verify participating delegation records" },
  { id: "forms", label: "Form Questions Builder", description: "Customize dynamic questions on public registration forms" },
  { id: "circuit", label: "External Tournaments", description: "Verify external debating tournaments on the national directory" },
  { id: "leadership", label: "Leadership Tenures", description: "Manage executive council members, profiles, and tenures" },
  { id: "resources", label: "Resources & Handbooks", description: "Upload motion banks, guides, and adjudication handbooks" },
  { id: "inquiries", label: "Inquiries & Messages", description: "Review, manage, and respond to official public desk inquiries" },
  { id: "brand", label: "Brand Assets & Logo", description: "Edit official slogans, crest motto, and emblem styling" },
  { id: "settings", label: "System & Supabase Database", description: "Configure system backend parameters and backups" },
];

export function getUserPermissions(user: AdminUser): CMSModulePermission[] {
  if (user.role === "Super Admin") {
    return DEFAULT_ROLE_PERMISSIONS["Super Admin"];
  }
  return user.permissions && user.permissions.length > 0
    ? user.permissions
    : DEFAULT_ROLE_PERMISSIONS[user.role] || ["dashboard"];
}

export function canUserAccessModule(user: AdminUser, module: CMSModulePermission): boolean {
  if (user.role === "Super Admin") return true;
  // Non-super admins are strictly forbidden from user management
  if (module === "users") return false;
  const perms = getUserPermissions(user);
  return perms.includes(module);
}

export interface AdminUser {
  id: string;
  name: string;
  username: string;
  email: string;
  role: AdminRole;
  designation: string;
  status: "Active" | "Inactive";
  lastLogin: string;
  createdAt: string;
  isOnline?: boolean;
  avatarUrl?: string;
  permissions?: CMSModulePermission[];
}

export interface SecurityLogItem {
  id: string;
  timestamp: string;
  event: "LOGIN_SUCCESS" | "LOGIN_FAILED" | "IP_BLOCKED" | "PASSWORD_RESET" | "PASSWORD_CHANGED" | "USER_CREATED" | "IP_UNBLOCKED";
  ipAddress: string;
  targetUser: string;
  status: "SECURE" | "WARNING" | "BLOCKED" | "INFO";
  details: string;
}

export interface FormFieldConfig {
  id: string;
  name: string;
  label: string;
  type: "text" | "email" | "tel" | "select" | "textarea" | "checkbox";
  required: boolean;
  placeholder?: string;
  options?: string[];
  formType: "pre_registration" | "circuit_submission";
  order: number;
  enabled: boolean;
  helpText?: string;
}

export interface CloudIntegrations {
  // Database: Supabase / PostgreSQL
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;

  // Cloudflare CDN & Security
  cloudflareZoneId: string;
  cloudflareApiToken: string;
  turnstileSiteKey: string;
  turnstileSecretKey: string;

  // Storage: Cloudflare R2 / AWS S3
  storageProvider: "cloudflare_r2" | "aws_s3" | "local";
  storageAccountId: string;
  storageAccessKeyId: string;
  storageSecretAccessKey: string;
  storageBucketName: string;
  storagePublicBaseUrl: string;

  // SMTP / Transactional Email
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  smtpSenderEmail: string;
  smtpSenderName: string;
  smtpSecure: boolean;

  // Subdomain & Production Routing
  publicDomain: string;
  adminSubdomain: string;
  enforceSubdomainIsolation: boolean;
}

export interface InquiryRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  inquiryType: string;
  specifyYourQuery?: string;
  subject: string;
  message: string;
  clientIp?: string;
  timestamp: string;
  status: "Unread" | "In Review" | "Resolved" | "Archived";
}

export type SyncState = "idle" | "saving" | "saved" | "error" | "unauthorized";

export type TrashEntityType =
  | "tournament"
  | "circuit"
  | "notice"
  | "resource"
  | "leadership"
  | "registration"
  | "inquiry"
  | "formField"
  | "tournamentForm"
  | "user";

export interface TrashEntry {
  id: string;
  entityType: TrashEntityType;
  item: any;
  deletedAt: number;
  deletedBy: string;
}

const PUBLIC_SYNC_KEYS = ["brand", "contact", "socials", "tournaments", "circuitTournaments", "notices", "leadership", "leadershipTenures", "leadershipTenurePanels", "resources", "heroMemories", "formFields", "tournamentForms"] as const;

interface CMSContextType {
  // Data
  brand: SiteBrand;
  contact: SiteContact;
  socials: SiteSocials;
  tournaments: TournamentItem[];
  circuitTournaments: CircuitTournamentItem[];
  notices: NoticeItem[];
  leadership: LeadershipMember[];
  leadershipTenures: string[];
  leadershipTenurePanels: LeadershipTenurePanel[];
  resources: ResourceItem[];
  heroMemories: HeroMemoryItem[];
  registrations: RegistrationRecord[];
  inquiries: InquiryRecord[];
  users: AdminUser[];
  currentUser: AdminUser;
  formFields: FormFieldConfig[];
  tournamentForms: TournamentFormDocument[];

  // Mutators
  updateBrand: (b: Partial<SiteBrand>) => void;
  updateContact: (c: Partial<SiteContact>) => void;
  updateSocials: (s: Partial<SiteSocials>) => void;

  // Tournaments
  addTournament: (t: Omit<TournamentItem, "id">) => void;
  updateTournament: (id: string, t: Partial<TournamentItem>) => void;
  deleteTournament: (id: string) => void;

  // Circuit Tournaments
  addCircuitTournament: (c: Omit<CircuitTournamentItem, "id"> & { autofillToken?: string }) => Promise<{ autoPublished: boolean; denied?: boolean; verificationReason?: string }>;
  updateCircuitTournament: (id: string, c: Partial<CircuitTournamentItem>) => void;
  deleteCircuitTournament: (id: string) => void;
  approveCircuitTournament: (id: string) => void;

  // Notices
  addNotice: (n: Omit<NoticeItem, "id">) => void;
  updateNotice: (id: string, n: Partial<NoticeItem>) => void;
  deleteNotice: (id: string) => void;

  // Leadership
  addLeadership: (l: Omit<LeadershipMember, "id">) => void;
  updateLeadership: (id: string, l: Partial<LeadershipMember>) => void;
  deleteLeadership: (id: string) => void;
  addLeadershipTenure: (tenure: string) => void;
  upsertLeadershipTenurePanel: (panel: {
    tenure: string;
    committeeType?: "executive" | "sub-executive";
    region?: string;
    isLatest?: boolean;
    photoUrl?: string;
    caption?: string;
    description?: string;
    endingLine?: string;
  }) => void;

  // Resources
  addResource: (r: Omit<ResourceItem, "id">) => void;
  updateResource: (id: string, r: Partial<ResourceItem>) => void;
  deleteResource: (id: string) => void;

  // Hero Memories
  addHeroMemory: (item: Omit<HeroMemoryItem, "id">, prepend?: boolean) => void;
  updateHeroMemory: (id: string, patch: Partial<HeroMemoryItem>) => void;
  deleteHeroMemory: (id: string) => void;
  reorderHeroMemories: (nextOrder: HeroMemoryItem[]) => void;
  resetHeroMemories: () => void;

  // Registrations
  refreshRegistrations: () => Promise<void>;
  changeRegistrationStatus: (id: string, status: RegistrationRecord["status"]) => Promise<void>;
  deleteRegistration: (id: string) => void;

  // Inquiries
  refreshInquiries: () => Promise<void>;
  updateInquiryStatus: (id: string, status: InquiryRecord["status"]) => Promise<void>;
  deleteInquiry: (id: string) => Promise<void>;

  // Users & Access Control
  syncAuthUsers: () => Promise<void>;
  addUser: (u: Omit<AdminUser, "id" | "createdAt">) => Promise<{ success: boolean; error?: string }>;
  updateUser: (id: string, u: Partial<AdminUser>) => Promise<{ success: boolean; error?: string }>;
  deleteUser: (id: string) => Promise<{ success: boolean; error?: string }>;
  updateCurrentUserProfile: (p: Partial<AdminUser>) => Promise<{ success: boolean; error?: string }>;

  // Security & Authentication
  securityLogs: SecurityLogItem[];
  addSecurityLog: (log: Omit<SecurityLogItem, "id" | "timestamp">) => void;
  clearSecurityLogs: () => void;
  verifyLogin: (
    identifier: string,
    passwordAttempt: string,
    rememberMe?: boolean,
    turnstileToken?: string
  ) => Promise<{
    success: boolean;
    user?: AdminUser;
    error?: string;
    isLocked?: boolean;
    requiresOtp?: boolean;
    challengeToken?: string;
    maskedEmail?: string;
    detectedIp?: string;
    cooldownSeconds?: number;
    message?: string;
  }>;
  verifyLoginOtp: (challengeToken: string, code: string) => Promise<{
    success: boolean;
    user?: AdminUser;
    error?: string;
  }>;
  resendLoginOtp: (challengeToken: string) => Promise<{
    success: boolean;
    cooldownSeconds?: number;
    message?: string;
    error?: string;
  }>;
  resetPasswordByEmailOrUsername: (identifier: string, newPass: string, code?: string) => Promise<{ success: boolean; user?: AdminUser; message: string }>;

  // Form Customizer
  addFormField: (f: Omit<FormFieldConfig, "id">) => void;
  updateFormField: (id: string, f: Partial<FormFieldConfig>) => void;
  deleteFormField: (id: string) => void;
  toggleFormField: (id: string, enabled: boolean) => void;

  // Live sync with the server (published content)
  syncState: SyncState;
  syncError: string | null;
  syncNow: () => void;
  flushPushNow: () => Promise<{ success: boolean; error?: string }>;

  // Reset & Snapshot Restore
  resetToDefaults: () => void;
  restoreSnapshot: (snap: Record<string, any>) => Promise<{ success: boolean; error?: string }>;

  // Cloud & Deployment Integrations Vault
  integrations: CloudIntegrations;
  updateIntegrations: (i: Partial<CloudIntegrations>) => void;

  // Pre-Registration Modal State (Universal BDS Event Trigger)
  isPreRegisterModalOpen: boolean;
  preRegisterTournamentTitle: string;
  preRegisterTournament: TournamentItem | null;
  preRegisterForcedPhase: EventFormPhase | null;
  preRegisterForcedFormId: string | null;
  openPreRegisterModal: (titleOrId?: string, phaseOrFormId?: string) => void;
  closePreRegisterModal: () => void;

  // Tournament Forms (BDS Form Builder Hub)
  addTournamentForm: (doc: Omit<TournamentFormDocument, "id" | "createdAt" | "updatedAt">) => TournamentFormDocument;
  updateTournamentForm: (id: string, patch: Partial<TournamentFormDocument>) => void;
  duplicateTournamentForm: (id: string) => TournamentFormDocument | null;
  deleteTournamentForm: (id: string) => void;

  // Trash & Auto-Purge
  trash: TrashEntry[];
  trashRetentionDays: number;
  setTrashRetentionDays: (days: number) => void;
  restoreFromTrash: (trashId: string) => Promise<void>;
  permanentlyDeleteFromTrash: (trashId: string) => void;
  emptyTrash: (entityType?: TrashEntityType) => void;
  bulkDeleteToTrash: (entityType: TrashEntityType, ids: string[]) => Promise<number>;
  bulkRestoreFromTrash: (trashIds: string[]) => Promise<number>;
  bulkPermanentlyDeleteFromTrash: (trashIds: string[]) => number;
}

const STORAGE_KEY = "bds_cms_master_data_v5";

export const initialIntegrations: CloudIntegrations = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || "https://bds-pg-cluster.supabase.co",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.bds-anon-public-key",
  supabaseServiceRoleKey: "",

  cloudflareZoneId: "cf-zone-bds-org-bd",
  cloudflareApiToken: "",
  turnstileSiteKey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "0x4AAAAAAAbdsTurnstileKey",
  turnstileSecretKey: "",

  storageProvider: "cloudflare_r2",
  storageAccountId: "cf-acc-bds-bangladesh",
  storageAccessKeyId: "",
  storageSecretAccessKey: "",
  storageBucketName: "bds-media-archives",
  storagePublicBaseUrl: "https://media.bds.org.bd",

  smtpHost: "smtp.mailgun.org",
  smtpPort: 587,
  smtpUser: "postmaster@bds.org.bd",
  smtpPass: "",
  smtpSenderEmail: "bddebaterssociety@gmail.com",
  smtpSenderName: "Bangladesh Debaters Society Desk",
  smtpSecure: true,

  publicDomain: "bds.org.bd",
  adminSubdomain: "",
  enforceSubdomainIsolation: true,
};

const initialUsers: AdminUser[] = [
  {
    id: "usr-1",
    name: "Zaman Apple",
    username: "chairman",
    email: "chairman@bds.org.bd",
    role: "Super Admin",
    designation: "Chairman, Bangladesh Debaters Society",
    status: "Active",
    lastLogin: "Today, 05:30 AM",
    createdAt: "2026-01-01",
  },
  {
    id: "usr-2",
    name: "Soumitra Rakshit",
    username: "deputy",
    email: "deputy@bds.org.bd",
    role: "Super Admin",
    designation: "Deputy Chairman, Bangladesh Debaters Society",
    status: "Active",
    lastLogin: "Today, 05:15 AM",
    createdAt: "2024-01-10",
  },
  {
    id: "usr-3",
    name: "Executive Administrator",
    username: "admin",
    email: "admin@bds.org.bd",
    role: "Admin",
    designation: "Executive Operations Director",
    status: "Active",
    lastLogin: "Yesterday, 06:40 PM",
    createdAt: "2025-06-01",
    permissions: ["dashboard", "tournaments", "circuit", "registrations", "forms"],
  },
];

const initialSecurityLogs: SecurityLogItem[] = [
  {
    id: "sec-1",
    timestamp: "Today, 05:30 AM",
    event: "LOGIN_SUCCESS",
    ipAddress: "192.168.1.104",
    targetUser: "chairman@bds.org.bd",
    status: "SECURE",
    details: "Authenticated successfully to Executive CMS.",
  },
  {
    id: "sec-2",
    timestamp: "Today, 05:15 AM",
    event: "LOGIN_SUCCESS",
    ipAddress: "192.168.1.104",
    targetUser: "deputy@bds.org.bd",
    status: "SECURE",
    details: "Executive admin session initialized.",
  },
  {
    id: "sec-3",
    timestamp: "Yesterday, 11:42 PM",
    event: "LOGIN_FAILED",
    ipAddress: "103.205.132.88",
    targetUser: "root",
    status: "WARNING",
    details: "Unauthorized probe blocked by perimeter firewall.",
  },
];

const initialFormFields: FormFieldConfig[] = [
  {
    id: "fld-1",
    name: "teamName",
    label: "Team Name",
    type: "text",
    required: true,
    placeholder: "e.g. DUDS Alpha, NDDC Prime",
    formType: "pre_registration",
    order: 1,
    enabled: true,
  },
  {
    id: "fld-2",
    name: "institution",
    label: "Institution / Club",
    type: "text",
    required: true,
    placeholder: "School, College, or University Name",
    formType: "pre_registration",
    order: 2,
    enabled: true,
  },
  {
    id: "fld-3",
    name: "division",
    label: "Category / Division",
    type: "select",
    required: true,
    options: ["Open", "IC", "ISC (Open)", "ISC (Institutional)", "IV"],
    formType: "pre_registration",
    order: 3,
    enabled: true,
  },
  {
    id: "fld-4",
    name: "teamLeaderName",
    label: "Team Leader Name",
    type: "text",
    required: true,
    placeholder: "Full Name of Contact Person",
    formType: "pre_registration",
    order: 4,
    enabled: true,
  },
  {
    id: "fld-5",
    name: "leaderPhone",
    label: "Phone / WhatsApp",
    type: "tel",
    required: true,
    placeholder: "+880 17... / +880 18...",
    formType: "pre_registration",
    order: 5,
    enabled: true,
  },
  {
    id: "fld-6",
    name: "leaderEmail",
    label: "Email Address",
    type: "email",
    required: true,
    placeholder: "name@example.com",
    formType: "pre_registration",
    order: 6,
    enabled: true,
  },
  {
    id: "fld-7",
    name: "speaker2Name",
    label: "Speaker 2 Name",
    type: "text",
    required: true,
    placeholder: "Full Name",
    formType: "pre_registration",
    order: 7,
    enabled: true,
  },
  {
    id: "fld-8",
    name: "speaker3Name",
    label: "Speaker 3 Name",
    type: "text",
    required: true,
    placeholder: "Full Name",
    formType: "pre_registration",
    order: 8,
    enabled: true,
  },
  {
    id: "fld-9",
    name: "adjudicatorName",
    label: "Adjudicator Name",
    type: "text",
    required: false,
    placeholder: "Name of adjudicator (optional)",
    formType: "pre_registration",
    order: 9,
    enabled: true,
  },
];

const initialResources: ResourceItem[] = siteContent.resources || [
  {
    id: "res-1",
    title: "Organization Constitution & Institutional Bylaws of BDS",
    category: "Constitution",
    format: "PDF",
    fileName: "BDS_Constitution_Charter_v2.pdf",
    fileUrl: "https://bds.org.bd/docs/bds-constitution.pdf",
    description: "The founding legal charter, democratic voting rules, district wing mandates, and member rights of the society.",
    updatedAt: "Amended 2026",
  },
  {
    id: "res-2",
    title: "Official Asian Parliamentary (AP) Debate Guidelines & Rulebook",
    category: "Debate Guidelines",
    format: "PDF",
    fileName: "Asian_Parliamentary_Debate_Guidelines_2026.pdf",
    fileUrl: "https://bds.org.bd/docs/ap-rulebook-2026.pdf",
    description: "Official speaker roles, points of information (POI), reply speech rules, and national adjudicator guidelines.",
    updatedAt: "Jan 2026",
  },
  {
    id: "res-3",
    title: "National Debate Adjudication Directives & Scoring Rubric",
    category: "Directives & Policies",
    format: "PDF",
    fileName: "National_Adjudication_Directives_2026.pdf",
    fileUrl: "https://bds.org.bd/docs/adjudication-rubric.pdf",
    description: "Standard speaker score scale (68–82), matter-manner-method weights, and constructive feedback protocols.",
    updatedAt: "Feb 2026",
  },
  {
    id: "res-4",
    title: "Educational Motion Archive & Preparation Handbook (2020–2026)",
    category: "Educational Resources",
    format: "PDF",
    fileName: "Educational_Motions_Bank_Archive.pdf",
    fileUrl: "https://bds.org.bd/docs/motion-archive.pdf",
    description: "Compendium of 400+ categorized motions spanning economics, geopolitics, constitution, technology, and philosophy.",
    updatedAt: "2026",
  },
];

export interface InitialCmsData {
  brand?: Partial<SiteBrand>;
  contact?: Partial<SiteContact>;
  tournaments?: TournamentItem[];
  circuitTournaments?: CircuitTournamentItem[];
  notices?: NoticeItem[];
  resources?: ResourceItem[];
  leadership?: LeadershipMember[];
  leadershipTenures?: string[];
  leadershipTenurePanels?: LeadershipTenurePanel[];
  heroMemories?: HeroMemoryItem[];
}

const CMSContext = createContext<CMSContextType | undefined>(undefined);

export function CMSProvider({
  children,
  initialData,
}: {
  children: React.ReactNode;
  initialData?: InitialCmsData;
}) {
  const [brand, setBrand] = useState<SiteBrand>({
    ...siteContent.brand,
    crestMotto: "জ্ঞানই আলো • যুক্তিই শক্তি",
    logoType: "svg",
    ...(initialData?.brand || {}),
  });
  const [contact, setContact] = useState<SiteContact>({
    ...siteContent.contact,
    ...(initialData?.contact || {}),
  });
  const [socials, setSocials] = useState<SiteSocials>(siteContent.socials);
  const [tournaments, setTournaments] = useState<TournamentItem[]>(
    Array.isArray(initialData?.tournaments) ? initialData.tournaments : siteContent.tournaments
  );
  const [circuitTournaments, setCircuitTournaments] = useState<CircuitTournamentItem[]>(
    Array.isArray(initialData?.circuitTournaments)
      ? initialData.circuitTournaments
      : siteContent.circuitTournaments
  );
  const [notices, setNotices] = useState<NoticeItem[]>(
    Array.isArray(initialData?.notices) ? initialData.notices : siteContent.notices
  );
  const [leadership, setLeadership] = useState<LeadershipMember[]>(() =>
    mergeSeededSubExecutiveMembers(
      Array.isArray(initialData?.leadership) ? initialData.leadership : siteContent.leadership
    )
  );
  const [leadershipTenures, setLeadershipTenures] = useState<string[]>(() => {
    const set = new Set<string>();
    (initialData?.leadershipTenures || []).forEach((t) => {
      if (t && t.trim()) set.add(t.trim());
    });
    (Array.isArray(initialData?.leadership) ? initialData.leadership : siteContent.leadership).forEach((l) => {
      if (isExecutiveMember(l) && l.tenure && l.tenure.trim()) set.add(l.tenure.trim());
    });
    (initialData?.leadershipTenurePanels || []).forEach((p) => {
      if (p?.tenure && p.tenure.trim()) set.add(p.tenure.trim());
    });
    return Array.from(set);
  });
  const [leadershipTenurePanels, setLeadershipTenurePanels] = useState<LeadershipTenurePanel[]>(
    Array.isArray(initialData?.leadershipTenurePanels)
      ? initialData.leadershipTenurePanels
      : DEFAULT_LEADERSHIP_TENURE_PANELS
  );
  const [resources, setResources] = useState<ResourceItem[]>(
    Array.isArray(initialData?.resources) ? initialData.resources : initialResources
  );
  const [heroMemories, setHeroMemories] = useState<HeroMemoryItem[]>(
    Array.isArray(initialData?.heroMemories) && initialData.heroMemories.length > 0
      ? initialData.heroMemories
      : HERO_MEMORIES
  );
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [users, setUsers] = useState<AdminUser[]>(initialUsers);
  const [currentUser, setCurrentUser] = useState<AdminUser>(initialUsers[0]);
  const [formFields, setFormFields] = useState<FormFieldConfig[]>(initialFormFields);
  const [tournamentForms, setTournamentForms] = useState<TournamentFormDocument[]>([]);
  const [securityLogs, setSecurityLogs] = useState<SecurityLogItem[]>(initialSecurityLogs);
  const [integrations, setIntegrations] = useState<CloudIntegrations>(initialIntegrations);
  const [trash, setTrash] = useState<TrashEntry[]>([]);
  const [trashRetentionDays, setTrashRetentionDaysState] = useState<number>(30);

  const pruneExpiredTrash = (entries: TrashEntry[], days: number): TrashEntry[] => {
    const safeDays = Math.min(365, Math.max(1, Number(days) || 30));
    const cutoff = Date.now() - safeDays * 86_400_000;
    return entries.filter((e) => typeof e?.deletedAt === "number" && e.deletedAt > cutoff);
  };

  // Pre-Registration Modal State
  const [isPreRegisterModalOpen, setIsPreRegisterModalOpen] = useState(false);
  const [preRegisterTournamentTitle, setPreRegisterTournamentTitle] = useState("BDS Invitationals 2026");
  const [preRegisterForcedPhase, setPreRegisterForcedPhase] = useState<EventFormPhase | null>(null);
  const [preRegisterForcedFormId, setPreRegisterForcedFormId] = useState<string | null>(null);

  const preRegisterTournament = useMemo(() => {
    const norm = preRegisterTournamentTitle.trim().toLowerCase();
    return (
      tournaments.find((t) => t.id.trim().toLowerCase() === norm || t.title.trim().toLowerCase() === norm) ||
      tournaments.find((t) => t.status === "Pre-Registration Open") ||
      tournaments[0] ||
      null
    );
  }, [tournaments, preRegisterTournamentTitle]);

  const openPreRegisterModal = (titleOrId?: string, phaseOrFormId?: string) => {
    if (titleOrId) setPreRegisterTournamentTitle(titleOrId);
    if (phaseOrFormId === "pre_registration" || phaseOrFormId === "slot_confirmation") {
      setPreRegisterForcedPhase(phaseOrFormId);
      setPreRegisterForcedFormId(null);
    } else if (phaseOrFormId) {
      setPreRegisterForcedPhase(null);
      setPreRegisterForcedFormId(phaseOrFormId);
    } else {
      setPreRegisterForcedPhase(null);
      setPreRegisterForcedFormId(null);
    }
    setIsPreRegisterModalOpen(true);
  };

  const closePreRegisterModal = () => {
    setIsPreRegisterModalOpen(false);
    setPreRegisterForcedPhase(null);
    setPreRegisterForcedFormId(null);
  };

  // Apply a stored / server snapshot onto React state (same normalisation for both sources)
  const applyData = (parsed: any, authoritative = false) => {
      if (!parsed || typeof parsed !== "object") return;
      if (parsed.brand && typeof parsed.brand === "object") setBrand(parsed.brand);
      if (parsed.contact && typeof parsed.contact === "object") {
        setContact({ ...parsed.contact, email: "bddebaterssociety@gmail.com" });
      }
      if (parsed.socials && typeof parsed.socials === "object") setSocials(parsed.socials);
      if (parsed.integrations && typeof parsed.integrations === "object") {
        setIntegrations({ ...initialIntegrations, ...parsed.integrations });
      }
      if (Array.isArray(parsed.tournaments)) {
        setTournaments(
          parsed.tournaments.map((t: TournamentItem) => ({
            ...t,
            teamFee: sanitizeFeeDisplay(t.teamFee),
            categories: getTournamentCategories(t),
            format: t.format || "AP",
          }))
        );
      }
      if (Array.isArray(parsed.circuitTournaments)) {
        const seenIds = new Set<string>();
        const uniqueCircuit = parsed.circuitTournaments.filter((c: CircuitTournamentItem) => {
          if (!c?.id || seenIds.has(c.id)) return false;
          seenIds.add(c.id);
          return true;
        });
        setCircuitTournaments(
          uniqueCircuit.map((c: CircuitTournamentItem) => {
            const hasEventLink = Boolean(
              c.facebookEventUrl &&
              !c.isFacebookUrlTba &&
              c.facebookEventUrl.trim() !== "" &&
              c.facebookEventUrl.trim().toUpperCase() !== "TBA"
            );
            return {
              ...c,
              title: c.title?.replace(/Inter-Varsity/gi, "Inter-Versity") || c.title,
              description: c.description?.replace(/inter-varsity/gi, "inter-versity") || c.description,
              teamFee: sanitizeFeeDisplay(c.teamFee),
              categories: getTournamentCategories(c),
              format: c.format || "AP",
              status: (c.status === "Pending Review" ? "Pending Review" : hasEventLink ? "Verified" : "Event Not Launched") as CircuitTournamentItem["status"],
            };
          })
        );
      }
      if (Array.isArray(parsed.notices)) {
        setNotices(parsed.notices);
      }
      if (Array.isArray(parsed.leadership)) {
        const trashList = Array.isArray(parsed.trash) ? parsed.trash : trash;
        setLeadership(mergeSeededSubExecutiveMembers(parsed.leadership, trashList));
      }
      if (Array.isArray(parsed.leadershipTenures)) setLeadershipTenures(parsed.leadershipTenures);
      if (Array.isArray(parsed.leadershipTenurePanels)) {
        setLeadershipTenurePanels(parsed.leadershipTenurePanels);
      }
      if (Array.isArray(parsed.heroMemories) && parsed.heroMemories.length > 0) {
        setHeroMemories(
          parsed.heroMemories.map((m: HeroMemoryItem) =>
            m.id === "rc-munim-mushfirat"
              ? {
                  ...m,
                  alt: (m.alt || "").replace(/Munim Mushfirat/g, "Munim Musfirat"),
                  subtitle: (m.subtitle || "").replace(/Munim Mushfirat/g, "Munim Musfirat"),
                }
              : m
          )
        );
      }
      if (Array.isArray(parsed.resources)) {
        setResources(
          parsed.resources.map((r: ResourceItem) => ({
            ...r,
            category: r.category === "Official Documents" ? "Directives & Policies" : r.category,
          }))
        );
      }
      if (Array.isArray(parsed.formFields)) setFormFields(parsed.formFields);
      if (Array.isArray(parsed.tournamentForms)) setTournamentForms(parsed.tournamentForms);
      if (Array.isArray(parsed.securityLogs)) setSecurityLogs(parsed.securityLogs);
      if (typeof parsed.trashRetentionDays === "number") {
        setTrashRetentionDaysState(Math.min(365, Math.max(1, parsed.trashRetentionDays)));
      }
      if (Array.isArray(parsed.trash)) {
        const days = typeof parsed.trashRetentionDays === "number" ? parsed.trashRetentionDays : 30;
        setTrash(pruneExpiredTrash(parsed.trash, days));
      }
  };

  const latestRef = useRef<Record<string, any>>({});
  const pathname = usePathname();
  const lastVersionRef = useRef(0);
  const lastEtagRef = useRef<string | null>(null);
  const serverHydratedRef = useRef(false);
  const canEditRef = useRef(false);
  const pushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirtyKeysRef = useRef<Set<string>>(new Set());
  const dirtyTrashRef = useRef(false);
  const lastLocalMutationAtRef = useRef(0);
  const hasPendingTimerRef = useRef(false);
  const inFlightPushCountRef = useRef(0);
  const inFlightPromiseRef = useRef<Promise<{ success: boolean; error?: string }> | null>(null);
  const pushRetryCountRef = useRef(0);
  const isPushPending = () =>
    hasPendingTimerRef.current ||
    inFlightPushCountRef.current > 0 ||
    dirtyKeysRef.current.size > 0 ||
    dirtyTrashRef.current;
  const channelRef = useRef<BroadcastChannel | null>(null);
  const syncRef = useRef<() => Promise<void>>(async () => {});
  const [syncState, setSyncState] = useState<SyncState>("idle");
  const [syncError, setSyncError] = useState<string | null>(null);

  if (!isPushPending()) {
    latestRef.current = {
      brand, contact, socials, tournaments, circuitTournaments, notices, leadership, leadershipTenures, leadershipTenurePanels, resources, heroMemories,
      users, currentUser, formFields, tournamentForms, securityLogs, integrations, trash, trashRetentionDays,
    };
  }

  const adminDataLoadedRef = useRef(false);

  const isAdminPortalContext = (): boolean => {
    if (typeof window === "undefined") return false;
    return (
      window.location.pathname.startsWith("/admin") ||
      isAdminHostname(window.location.hostname)
    );
  };

  const syncFromServer = async () => {
    try {
      const fetchStartedAt = Date.now();
      const adminCtx = isAdminPortalContext() || canEditRef.current;
      if (adminCtx) {
        lastEtagRef.current = null;
      }
      const fetchCms = async () => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), adminCtx ? 45000 : 20000);
        const url = adminCtx ? `/api/cms?_t=${Date.now()}` : "/api/cms";
        const reqHeaders: Record<string, string> = {};
        if (adminCtx) {
          reqHeaders["Cache-Control"] = "no-cache";
          reqHeaders["Pragma"] = "no-cache";
        } else if (lastEtagRef.current) {
          reqHeaders["If-None-Match"] = lastEtagRef.current;
        }
        const res = await fetch(url, {
          credentials: adminCtx ? "same-origin" : "omit",
          cache: adminCtx ? "no-store" : "default",
          headers: reqHeaders,
          signal: controller.signal,
        }).finally(() => clearTimeout(timeoutId));
        if (res.status === 304) {
          return { notModified: true as const };
        }
        if (!res.ok) return null;
        const etag = res.headers.get("etag");
        if (!adminCtx && etag) {
          lastEtagRef.current = etag;
        }
        return res.json();
      };
      const j = adminCtx
        ? await fetchCms()
        : await frontendCache.dedupe("cms:fetch", fetchCms);
      if (!j) return;
      serverHydratedRef.current = true;
      if (j.notModified) return;
      canEditRef.current = Boolean(j.canEdit);

      if (
        j.data &&
        (!adminCtx || lastVersionRef.current === 0 || j.version > lastVersionRef.current) &&
        !isPushPending() &&
        lastLocalMutationAtRef.current <= fetchStartedAt
      ) {
        lastVersionRef.current = j.version;
        applyData(j.data, true);
        latestRef.current = { ...latestRef.current, ...j.data };
        if (!j.canEdit && !adminCtx) {
          void frontendCache.set("cms:snapshot", j.data, {
            version: j.version,
            ttlMs: 30_000,
            swrMs: 7 * 24 * 60 * 60 * 1000,
            persistToIdb: true,
          });
          // Visitors: keep a local copy for a synchronous flash-free first paint
          try {
            const prev = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...prev, ...j.data }));
          } catch {}
        }
      }

      if (j.canEdit) {
        if (typeof j.trashRetentionDays === "number") {
          const clamped = Math.min(365, Math.max(1, j.trashRetentionDays));
          setTrashRetentionDaysState(clamped);
          latestRef.current.trashRetentionDays = clamped;
        }
        if (Array.isArray(j.trash) && !isPushPending()) {
          const days = typeof j.trashRetentionDays === "number" ? j.trashRetentionDays : latestRef.current.trashRetentionDays || 30;
          const pruned = pruneExpiredTrash(j.trash, days);
          setTrash(pruned);
          latestRef.current.trash = pruned;
        }
        if (!adminDataLoadedRef.current) {
          adminDataLoadedRef.current = true;
          void import("@/lib/supabase").then((m) => m.getRegistrations()).then(setRegistrations);
          refreshInquiries();
        }
        const subs: CircuitTournamentItem[] = Array.isArray(j.submissions) ? j.submissions : [];
        if (subs.length > 0) {
          const known = new Set((latestRef.current.circuitTournaments as CircuitTournamentItem[]).map((c) => c.id));
          const fresh = subs.filter((x) => !known.has(x.id));
          if (fresh.length > 0) {
            const updated = [...fresh, ...(latestRef.current.circuitTournaments as CircuitTournamentItem[])];
            setCircuitTournaments(updated);
            saveAll({ circuitTournaments: updated });
          }
        } else if (!j.data) {
          // First run against an empty server store: publish what this browser already has
          saveAll({});
        }
        void syncAuthUsers();
        if (
          (dirtyKeysRef.current.size > 0 || dirtyTrashRef.current) &&
          !hasPendingTimerRef.current &&
          inFlightPushCountRef.current === 0
        ) {
          schedulePush();
        }
      }
    } catch {
      /* offline: stay on cached content */
    }
  };
  syncRef.current = syncFromServer;

  // Initialize from LocalStorage, then follow the server
  useEffect(() => {
    const adminRoute = isAdminPortalContext();
    if (!adminRoute) {
      if (!initialData) {
        try {
          const stored = localStorage.getItem(STORAGE_KEY);
          if (stored) applyData(JSON.parse(stored));
        } catch (e) {
          console.warn("Could not load stored CMS data:", e);
        }
      }

      // L2 IndexedDB fast hydration (in case localStorage was cleared or IDB holds a newer snapshot)
      void frontendCache.getFromIdb<Record<string, unknown>>("cms:snapshot").then((entry) => {
        if (!entry?.value || serverHydratedRef.current) return;
        const entryVersion = typeof entry.version === "number" ? entry.version : 0;
        if (entryVersion > lastVersionRef.current) {
          lastVersionRef.current = entryVersion;
          applyData(entry.value, true);
        }
      });
    }

    const isAdminRoute = adminRoute;

    if (isAdminRoute) {
      adminDataLoadedRef.current = true;
      void import("@/lib/supabase").then((m) => m.getRegistrations()).then(setRegistrations);
      refreshInquiries();
    }

    // Live sync: instant across tabs of this browser, adaptive polling across devices
    try {
      channelRef.current = new BroadcastChannel("bds-cms");
      channelRef.current.onmessage = () => syncRef.current();
    } catch {}

    let pollTimer: NodeJS.Timeout | null = null;
    let initialSyncTimer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;

    const scheduleNextPoll = () => {
      if (disposed) return;
      const delay = canEditRef.current || isAdminRoute ? 6000 : 60000;
      pollTimer = setTimeout(async () => {
        if (document.visibilityState === "visible") {
          await syncRef.current();
        }
        scheduleNextPoll();
      }, delay);
    };

    const tick = () => {
      if (document.visibilityState === "visible") void syncRef.current();
    };
    const handleUnload = (e?: Event) => {
      if (isAdminPortalContext() && isPushPending() && e && "returnValue" in e) {
        e.preventDefault();
        (e as BeforeUnloadEvent).returnValue = "";
      }
      if (
        hasPendingTimerRef.current ||
        dirtyKeysRef.current.size > 0 ||
        dirtyTrashRef.current
      ) {
        if (pushTimerRef.current) {
          clearTimeout(pushTimerRef.current);
          pushTimerRef.current = null;
        }
        hasPendingTimerRef.current = false;
        void executePush(true);
      }
    };

    const needsFullCircuitNow =
      typeof window !== "undefined" &&
      (window.location.pathname.startsWith("/tournaments") ||
        window.location.pathname.startsWith("/events"));
    if (isAdminRoute || !initialData || needsFullCircuitNow) {
      void syncRef.current();
    }
    scheduleNextPoll();
    document.addEventListener("visibilitychange", tick);
    window.addEventListener("focus", tick);
    window.addEventListener("pagehide", handleUnload);
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      disposed = true;
      if (initialSyncTimer) clearTimeout(initialSyncTimer);
      if (pollTimer) clearTimeout(pollTimer);
      document.removeEventListener("visibilitychange", tick);
      window.removeEventListener("focus", tick);
      window.removeEventListener("pagehide", handleUnload);
      window.removeEventListener("beforeunload", handleUnload);
      channelRef.current?.close();
    };
  }, []);

  useEffect(() => {
    if (serverHydratedRef.current) {
      void syncRef.current();
    }
  }, [pathname]);

  const executePush = async (
    useKeepalive = false
  ): Promise<{ success: boolean; error?: string }> => {
    if (!canEditRef.current) {
      setSyncState("unauthorized");
      setSyncError("Session expired. Please sign in again.");
      return { success: false, error: "Session expired. Please sign in again." };
    }
    const keysToSend = Array.from(dirtyKeysRef.current);
    const sendTrash = dirtyTrashRef.current;
    if (keysToSend.length === 0 && !sendTrash) {
      return { success: true };
    }

    if (isAdminPortalContext() && !serverHydratedRef.current) {
      void syncFromServer();
      return {
        success: false,
        error: "Still loading latest data from server. Please wait a moment and try again.",
      };
    }

    dirtyKeysRef.current.clear();
    dirtyTrashRef.current = false;
    inFlightPushCountRef.current += 1;
    setSyncState("saving");
    setSyncError(null);

    const payload: Record<string, unknown> = {};
    for (const k of keysToSend) payload[k] = latestRef.current[k];

    const bodyObj: Record<string, unknown> = { data: payload };
    if (sendTrash) {
      bodyObj.trash = latestRef.current.trash || [];
      bodyObj.trashRetentionDays = latestRef.current.trashRetentionDays || 30;
    }

    let result: { success: boolean; error?: string } = { success: false, error: "Could not save." };

    const run = async () => {
      try {
        const res = await secureFetch("/api/cms", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(bodyObj),
          keepalive: useKeepalive,
        });
        if (res.status === 401) {
          canEditRef.current = false;
          for (const k of keysToSend) dirtyKeysRef.current.add(k);
          if (sendTrash) dirtyTrashRef.current = true;
          const msg = "Session expired. Please sign in again.";
          setSyncState("unauthorized");
          setSyncError(msg);
          result = { success: false, error: msg };
        } else if (!res.ok) {
          const errJson = await res.json().catch(() => null);
          const msg = errJson?.error || `Server error (${res.status}). Please retry.`;
          for (const k of keysToSend) dirtyKeysRef.current.add(k);
          if (sendTrash) dirtyTrashRef.current = true;
          pushRetryCountRef.current += 1;
          setSyncState("error");
          setSyncError(msg);
          result = { success: false, error: msg };
        } else {
          const j = await res.json();
          if (j.success) {
            pushRetryCountRef.current = 0;
            lastVersionRef.current = Math.max(lastVersionRef.current, Number(j.version) || 0);
            setSyncError(null);
            if (
              !hasPendingTimerRef.current &&
              dirtyKeysRef.current.size === 0 &&
              !dirtyTrashRef.current
            ) {
              setSyncState("saved");
            }
            if (!isAdminPortalContext()) {
              const fullPayload: Record<string, unknown> = {};
              for (const k of PUBLIC_SYNC_KEYS) fullPayload[k] = latestRef.current[k];
              void frontendCache.set("cms:snapshot", fullPayload, {
                version: j.version,
                ttlMs: 30_000,
                swrMs: 7 * 24 * 60 * 60 * 1000,
                persistToIdb: true,
              });
            }
            lastEtagRef.current = null;
            notifyServiceWorkerInvalidateCms();
            void fetch("/api/revalidate", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ keys: keysToSend }),
              keepalive: useKeepalive,
            }).catch(() => {});
            try { channelRef.current?.postMessage("changed"); } catch {}
            result = { success: true };
          } else {
            const msg = j.error || "Could not save content.";
            for (const k of keysToSend) dirtyKeysRef.current.add(k);
            if (sendTrash) dirtyTrashRef.current = true;
            pushRetryCountRef.current += 1;
            setSyncState("error");
            setSyncError(msg);
            result = { success: false, error: msg };
          }
        }
      } catch {
        const msg = "Network error while saving. Will retry.";
        for (const k of keysToSend) dirtyKeysRef.current.add(k);
        if (sendTrash) dirtyTrashRef.current = true;
        pushRetryCountRef.current += 1;
        setSyncState("error");
        setSyncError(msg);
        result = { success: false, error: msg };
      } finally {
        inFlightPushCountRef.current = Math.max(0, inFlightPushCountRef.current - 1);
        if (
          (dirtyKeysRef.current.size > 0 || dirtyTrashRef.current) &&
          !hasPendingTimerRef.current &&
          canEditRef.current
        ) {
          const BACKOFF_MS = [1000, 2000, 4000, 8000, 15000];
          if (pushRetryCountRef.current === 0) {
            schedulePush(350);
          } else if (pushRetryCountRef.current <= 6) {
            const delay = BACKOFF_MS[Math.min(pushRetryCountRef.current - 1, BACKOFF_MS.length - 1)];
            schedulePush(delay);
          }
        }
      }
      return result;
    };

    const p = run();
    inFlightPromiseRef.current = p;
    try {
      return await p;
    } finally {
      if (inFlightPromiseRef.current === p) {
        inFlightPromiseRef.current = null;
      }
    }
  };

  const schedulePush = (delayMs = 900) => {
    if (!canEditRef.current) {
      setSyncState("unauthorized");
      return;
    }
    hasPendingTimerRef.current = true;
    setSyncState("saving");
    if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
    pushTimerRef.current = setTimeout(() => {
      pushTimerRef.current = null;
      hasPendingTimerRef.current = false;
      void executePush(false);
    }, delayMs);
  };

  const flushPushNow = async (): Promise<{ success: boolean; error?: string }> => {
    if (pushTimerRef.current) {
      clearTimeout(pushTimerRef.current);
      pushTimerRef.current = null;
    }
    hasPendingTimerRef.current = false;

    if (inFlightPromiseRef.current) {
      await inFlightPromiseRef.current;
    }

    if (dirtyKeysRef.current.size > 0 || dirtyTrashRef.current) {
      return executePush(false);
    }

    if (syncState === "unauthorized") {
      return { success: false, error: "Session expired. Please sign in again." };
    }
    if (syncState === "error") {
      return { success: false, error: syncError || "Save failed. Please retry." };
    }
    return { success: true };
  };

  const saveAll = (data: {
    brand?: SiteBrand;
    contact?: SiteContact;
    socials?: SiteSocials;
    tournaments?: TournamentItem[];
    circuitTournaments?: CircuitTournamentItem[];
    notices?: NoticeItem[];
    leadership?: LeadershipMember[];
    leadershipTenures?: string[];
    leadershipTenurePanels?: LeadershipTenurePanel[];
    resources?: ResourceItem[];
    heroMemories?: HeroMemoryItem[];
    users?: AdminUser[];
    currentUser?: AdminUser;
    formFields?: FormFieldConfig[];
    tournamentForms?: TournamentFormDocument[];
    securityLogs?: SecurityLogItem[];
    integrations?: CloudIntegrations;
    trash?: TrashEntry[];
    trashRetentionDays?: number;
  }) => {
    try {
      const base = latestRef.current;
      const current = {
        brand: data.brand !== undefined ? data.brand : base.brand,
        contact: data.contact !== undefined ? data.contact : base.contact,
        socials: data.socials !== undefined ? data.socials : base.socials,
        tournaments: data.tournaments !== undefined ? data.tournaments : base.tournaments,
        circuitTournaments: data.circuitTournaments !== undefined ? data.circuitTournaments : base.circuitTournaments,
        notices: data.notices !== undefined ? data.notices : base.notices,
        leadership: data.leadership !== undefined ? data.leadership : base.leadership,
        leadershipTenures: data.leadershipTenures !== undefined ? data.leadershipTenures : base.leadershipTenures,
        leadershipTenurePanels:
          data.leadershipTenurePanels !== undefined
            ? data.leadershipTenurePanels
            : base.leadershipTenurePanels,
        resources: data.resources !== undefined ? data.resources : base.resources,
        heroMemories: data.heroMemories !== undefined ? data.heroMemories : base.heroMemories,
        users: data.users !== undefined ? data.users : base.users,
        currentUser: data.currentUser !== undefined ? data.currentUser : base.currentUser,
        formFields: data.formFields !== undefined ? data.formFields : base.formFields,
        tournamentForms: data.tournamentForms !== undefined ? data.tournamentForms : base.tournamentForms,
        securityLogs: data.securityLogs !== undefined ? data.securityLogs : base.securityLogs,
        integrations: data.integrations !== undefined ? data.integrations : base.integrations,
        trash: data.trash !== undefined ? data.trash : base.trash,
        trashRetentionDays: data.trashRetentionDays !== undefined ? data.trashRetentionDays : base.trashRetentionDays,
      };
      latestRef.current = current;
      lastLocalMutationAtRef.current = Date.now();
      if (!isAdminPortalContext()) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      }

      let hasPublicOrTrashChange = false;
      for (const k of PUBLIC_SYNC_KEYS) {
        if ((data as Record<string, unknown>)[k] !== undefined) {
          dirtyKeysRef.current.add(k);
          hasPublicOrTrashChange = true;
        }
      }
      if (data.trash !== undefined || data.trashRetentionDays !== undefined) {
        dirtyTrashRef.current = true;
        hasPublicOrTrashChange = true;
      }

      if (hasPublicOrTrashChange) {
        pushRetryCountRef.current = 0;
        schedulePush();
      }
    } catch (e) {
      console.warn("Failed to persist CMS data to localStorage:", e);
    }
  };

  // Mutators
  const updateBrand = (b: Partial<SiteBrand>) => {
    const prev = (latestRef.current.brand as SiteBrand) || brand;
    const updated = { ...prev, ...b };
    setBrand(updated);
    saveAll({ brand: updated });
  };

  const updateContact = (c: Partial<SiteContact>) => {
    const prev = (latestRef.current.contact as SiteContact) || contact;
    const updated = { ...prev, ...c };
    setContact(updated);
    saveAll({ contact: updated });
  };

  const updateSocials = (s: Partial<SiteSocials>) => {
    const prev = (latestRef.current.socials as SiteSocials) || socials;
    const updated = { ...prev, ...s };
    setSocials(updated);
    saveAll({ socials: updated });
  };

  // Tournaments
  const addTournament = (t: Omit<TournamentItem, "id">) => {
    const cats = t.categories && t.categories.length > 0 ? t.categories : getTournamentCategories(t);
    const dates = (t.startDate || t.endDate) ? formatDateRange(t.startDate, t.endDate) : (t.dates || "");
    const newTournament: TournamentItem = {
      ...t,
      teamFee: sanitizeFeeDisplay(t.teamFee),
      id: `tourn-${Date.now()}`,
      categories: cats,
      category: cats.join(", "),
      dates,
      format: t.format || "AP",
      organizer: t.organizer || "Bangladesh Debaters Society",
      city: t.city || "Dhaka",
      imageUrl: t.imageUrl || "/images/bds-default-cover.jpg",
    };
    const prev = (latestRef.current.tournaments as TournamentItem[]) || tournaments;
    const updated = [newTournament, ...prev];
    setTournaments(updated);
    saveAll({ tournaments: updated });
  };

  const updateTournament = (id: string, t: Partial<TournamentItem>) => {
    const prev = (latestRef.current.tournaments as TournamentItem[]) || tournaments;
    const updated = prev.map((item) => {
      if (item.id !== id) return item;
      const merged = { ...item, ...t };
      const cats = merged.categories && merged.categories.length > 0 ? merged.categories : getTournamentCategories(merged);
      const dates = (merged.startDate || merged.endDate) ? formatDateRange(merged.startDate, merged.endDate) : (merged.dates || "");
      return {
        ...merged,
        teamFee: sanitizeFeeDisplay(merged.teamFee),
        categories: cats,
        category: cats.join(", "),
        dates,
      };
    });
    setTournaments(updated);
    saveAll({ tournaments: updated });
  };

  const makeTrashEntry = (entityType: TrashEntityType, item: any): TrashEntry => ({
    id: `trash-${entityType}-${item.id || Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    entityType,
    item,
    deletedAt: Date.now(),
    deletedBy: latestRef.current.currentUser?.name || "Admin",
  });

  const moveToTrash = (entityType: TrashEntityType, item: any) => {
    if (!item) return;
    const entry = makeTrashEntry(entityType, item);
    const prevTrash = (latestRef.current.trash as TrashEntry[]) || trash;
    const updated = [entry, ...prevTrash];
    setTrash(updated);
    saveAll({ trash: updated });
  };

  const deleteTournament = (id: string) => {
    const prev = (latestRef.current.tournaments as TournamentItem[]) || tournaments;
    const target = prev.find((item) => item.id === id);
    const updated = prev.filter((item) => item.id !== id);
    setTournaments(updated);
    if (target) {
      const nextTrash = [makeTrashEntry("tournament", target), ...((latestRef.current.trash as TrashEntry[]) || trash)];
      setTrash(nextTrash);
      saveAll({ tournaments: updated, trash: nextTrash });
    } else {
      saveAll({ tournaments: updated });
    }
  };

  // Circuit Tournaments
  const addCircuitTournament = async (
    c: Omit<CircuitTournamentItem, "id"> & { autofillToken?: string }
  ): Promise<{ autoPublished: boolean; denied?: boolean; verificationReason?: string }> => {
    const cats = c.categories && c.categories.length > 0 ? c.categories : getTournamentCategories(c);
    const dates = (c.startDate || c.endDate) ? formatDateRange(c.startDate, c.endDate) : (c.dates || "");
    const hasEventLink = Boolean(
      c.facebookEventUrl &&
      !c.isFacebookUrlTba &&
      c.facebookEventUrl.trim() !== "" &&
      c.facebookEventUrl.trim().toUpperCase() !== "TBA"
    );
    const isPending = c.status === "Pending Review";
    const effectiveStatus: CircuitTournamentItem["status"] = isPending ? "Pending Review" : hasEventLink ? "Verified" : "Event Not Launched";
    const newCircuit: CircuitTournamentItem = {
      ...c,
      teamFee: sanitizeFeeDisplay(c.teamFee),
      id: `circuit-${Date.now()}`,
      categories: cats,
      category: cats.join(", "),
      dates,
      format: c.format || "AP",
      city: c.city || "Dhaka",
      imageUrl: c.imageUrl || "/images/bds-default-cover.jpg",
      status: effectiveStatus,
    };
    const addLocal = () =>
      setCircuitTournaments((prev) => {
        const updated = [newCircuit, ...prev];
        saveAll({ circuitTournaments: updated });
        return updated;
      });
    if (isPending) {
      // Public submissions go to backend AI verification: auto-published if matching official FB event, otherwise queued
      const { id: _drop, ...item } = newCircuit;
      try {
        const res = await fetch("/api/cms/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ item, autofillToken: c.autofillToken }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json?.denied || json?.success === false) {
          return {
            autoPublished: false,
            denied: true,
            verificationReason:
              json?.error ||
              json?.verificationReason ||
              "Submission denied: details did not match the official Facebook event.",
          };
        }
        if (json?.autoPublished) {
          setCircuitTournaments((prev) => [
            { ...newCircuit, id: json.id || newCircuit.id, status: "Verified" },
            ...prev,
          ]);
          return {
            autoPublished: true,
            denied: false,
            verificationReason: json.verificationReason,
          };
        }
        if (json?.success && json?.status === "Pending Review") {
          return {
            autoPublished: false,
            denied: false,
            verificationReason: json.verificationReason,
          };
        }
        return {
          autoPublished: false,
          denied: true,
          verificationReason:
            json?.error ||
            json?.verificationReason ||
            "Submission denied: could not verify against Facebook event.",
        };
      } catch {
        return {
          autoPublished: false,
          denied: true,
          verificationReason: "Network error while verifying Facebook event. Please try again.",
        };
      }
    }
    addLocal();
    return { autoPublished: true };
  };

  const updateCircuitTournament = (id: string, c: Partial<CircuitTournamentItem>) => {
    const prev = (latestRef.current.circuitTournaments as CircuitTournamentItem[]) || circuitTournaments;
    const updated = prev.map((item) => {
      if (item.id !== id) return item;
      const merged = { ...item, ...c };
      const cats = merged.categories && merged.categories.length > 0 ? merged.categories : getTournamentCategories(merged);
      const dates = (merged.startDate || merged.endDate) ? formatDateRange(merged.startDate, merged.endDate) : (merged.dates || "");
      const hasEventLink = Boolean(
        merged.facebookEventUrl &&
        !merged.isFacebookUrlTba &&
        merged.facebookEventUrl.trim() !== "" &&
        merged.facebookEventUrl.trim().toUpperCase() !== "TBA"
      );
      const effectiveStatus: CircuitTournamentItem["status"] =
        merged.status === "Pending Review" ? "Pending Review" : hasEventLink ? "Verified" : "Event Not Launched";
      return {
        ...merged,
        teamFee: sanitizeFeeDisplay(merged.teamFee),
        categories: cats,
        category: cats.join(", "),
        dates,
        status: effectiveStatus,
      };
    });
    setCircuitTournaments(updated);
    saveAll({ circuitTournaments: updated });
  };

  const deleteCircuitTournament = (id: string) => {
    const prev = (latestRef.current.circuitTournaments as CircuitTournamentItem[]) || circuitTournaments;
    const target = prev.find((item) => item.id === id);
    const updated = prev.filter((item) => item.id !== id);
    setCircuitTournaments(updated);
    if (target) {
      const nextTrash = [makeTrashEntry("circuit", target), ...((latestRef.current.trash as TrashEntry[]) || trash)];
      setTrash(nextTrash);
      saveAll({ circuitTournaments: updated, trash: nextTrash });
    } else {
      saveAll({ circuitTournaments: updated });
    }
  };

  const approveCircuitTournament = (id: string) => {
    updateCircuitTournament(id, { status: "Verified" });
  };

  // Notices
  const addNotice = (n: Omit<NoticeItem, "id">) => {
    const newNotice: NoticeItem = {
      ...n,
      id: `notice-${Date.now()}`,
    };
    const prev = (latestRef.current.notices as NoticeItem[]) || notices;
    const updated = [newNotice, ...prev];
    setNotices(updated);
    saveAll({ notices: updated });
  };

  const updateNotice = (id: string, n: Partial<NoticeItem>) => {
    const prev = (latestRef.current.notices as NoticeItem[]) || notices;
    const updated = prev.map((item) => (item.id === id ? { ...item, ...n } : item));
    setNotices(updated);
    saveAll({ notices: updated });
  };

  const deleteNotice = (id: string) => {
    const prev = (latestRef.current.notices as NoticeItem[]) || notices;
    const target = prev.find((item) => item.id === id);
    const updated = prev.filter((item) => item.id !== id);
    setNotices(updated);
    if (target) {
      const nextTrash = [makeTrashEntry("notice", target), ...((latestRef.current.trash as TrashEntry[]) || trash)];
      setTrash(nextTrash);
      saveAll({ notices: updated, trash: nextTrash });
    } else {
      saveAll({ notices: updated });
    }
  };

  // Leadership
  const addLeadership = (l: Omit<LeadershipMember, "id">) => {
    const newLeader: LeadershipMember = {
      ...l,
      id: `leader-${Date.now()}`,
    };
    const prev = (latestRef.current.leadership as LeadershipMember[]) || leadership;
    const updated = [...prev, newLeader];
    setLeadership(updated);
    const tenure = l.tenure?.trim();
    const prevTenures = (latestRef.current.leadershipTenures as string[]) || leadershipTenures;
    if (getCommitteeType(newLeader) === "executive" && tenure && !prevTenures.includes(tenure)) {
      const nextTenures = [tenure, ...prevTenures];
      setLeadershipTenures(nextTenures);
      saveAll({ leadership: updated, leadershipTenures: nextTenures });
    } else {
      saveAll({ leadership: updated });
    }
  };

  const updateLeadership = (id: string, l: Partial<LeadershipMember>) => {
    const prev = (latestRef.current.leadership as LeadershipMember[]) || leadership;
    const updated = prev.map((item) => (item.id === id ? { ...item, ...l } : item));
    setLeadership(updated);
    saveAll({ leadership: updated });
  };

  const deleteLeadership = (id: string) => {
    const prev = (latestRef.current.leadership as LeadershipMember[]) || leadership;
    const target = prev.find((item) => item.id === id);
    const updated = prev.filter((item) => item.id !== id);
    setLeadership(updated);
    if (target) {
      const nextTrash = [makeTrashEntry("leadership", target), ...((latestRef.current.trash as TrashEntry[]) || trash)];
      setTrash(nextTrash);
      saveAll({ leadership: updated, trash: nextTrash });
    } else {
      saveAll({ leadership: updated });
    }
  };

  const addLeadershipTenure = (tenure: string) => {
    const clean = tenure.trim();
    if (!clean) return;
    const prevTenures = (latestRef.current.leadershipTenures as string[]) || leadershipTenures;
    if (prevTenures.includes(clean)) return;
    const updated = [clean, ...prevTenures];
    setLeadershipTenures(updated);
    saveAll({ leadershipTenures: updated });
  };

  const upsertLeadershipTenurePanel = (panel: {
    tenure: string;
    committeeType?: "executive" | "sub-executive";
    region?: string;
    isLatest?: boolean;
    photoUrl?: string;
    caption?: string;
    description?: string;
    endingLine?: string;
  }) => {
    const cleanTenure = panel.tenure.trim();
    if (!cleanTenure) return;
    const committeeType = panel.committeeType === "sub-executive" ? "sub-executive" : "executive";
    const cleanRegion = committeeType === "sub-executive" ? (panel.region || "").trim() : undefined;
    const key = normalizeTenureKey(cleanTenure);
    const regionKey = (cleanRegion || "").toLowerCase();
    const prevPanels =
      (latestRef.current.leadershipTenurePanels as LeadershipTenurePanel[]) ||
      leadershipTenurePanels;
    const nextEntry: LeadershipTenurePanel = {
      id:
        committeeType === "sub-executive" && cleanRegion
          ? `sub-executive::${cleanRegion.toLowerCase().replace(/\s+/g, "-")}::${cleanTenure}`
          : cleanTenure,
      tenure: cleanTenure,
      committeeType,
      region: cleanRegion,
      isLatest: panel.isLatest,
      title:
        committeeType === "sub-executive" && cleanRegion
          ? `${cleanRegion} ${cleanTenure}`
          : `${cleanTenure} Executive Committee`,
      photoUrl: panel.photoUrl?.trim() || "",
      caption: panel.caption?.trim() || "",
      description: panel.description?.trim() || "",
      endingLine: panel.endingLine?.trim() || "",
      updatedAt: new Date().toISOString(),
    };
    const idx = prevPanels.findIndex((p) => {
      const pType = getCommitteeType(p);
      if (pType !== committeeType) return false;
      if (normalizeTenureKey(p.tenure || "") !== key) return false;
      if (committeeType === "sub-executive") {
        return (p.region || "").trim().toLowerCase() === regionKey;
      }
      return true;
    });
    let updatedPanels =
      idx >= 0
        ? prevPanels.map((p, i) => (i === idx ? nextEntry : p))
        : [nextEntry, ...prevPanels];
    if (panel.isLatest === true) {
      updatedPanels = updatedPanels.map((p) =>
        p.id === nextEntry.id ? { ...p, isLatest: true } : { ...p, isLatest: false }
      );
    }
    setLeadershipTenurePanels(updatedPanels);

    const prevTenures = (latestRef.current.leadershipTenures as string[]) || leadershipTenures;
    const hasTenure = prevTenures.some((t) => normalizeTenureKey(t) === key);
    if (committeeType === "executive" && !hasTenure) {
      const nextTenures = [cleanTenure, ...prevTenures];
      setLeadershipTenures(nextTenures);
      saveAll({ leadershipTenurePanels: updatedPanels, leadershipTenures: nextTenures });
    } else {
      saveAll({ leadershipTenurePanels: updatedPanels });
    }
  };

  // Hero Memories
  const addHeroMemory = (item: Omit<HeroMemoryItem, "id">, prepend = true) => {
    const prev = (latestRef.current.heroMemories as HeroMemoryItem[]) || heroMemories;
    const nextItem: HeroMemoryItem = {
      ...item,
      id: `hero-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    const updated = prepend ? [nextItem, ...prev] : [...prev, nextItem];
    setHeroMemories(updated);
    saveAll({ heroMemories: updated });
  };

  const updateHeroMemory = (id: string, patch: Partial<HeroMemoryItem>) => {
    const prev = (latestRef.current.heroMemories as HeroMemoryItem[]) || heroMemories;
    const updated = prev.map((m) => (m.id === id ? { ...m, ...patch } : m));
    setHeroMemories(updated);
    saveAll({ heroMemories: updated });
  };

  const deleteHeroMemory = (id: string) => {
    const prev = (latestRef.current.heroMemories as HeroMemoryItem[]) || heroMemories;
    const updated = prev.filter((m) => m.id !== id);
    setHeroMemories(updated);
    saveAll({ heroMemories: updated });
  };

  const reorderHeroMemories = (nextOrder: HeroMemoryItem[]) => {
    setHeroMemories(nextOrder);
    saveAll({ heroMemories: nextOrder });
  };

  const resetHeroMemories = () => {
    setHeroMemories(HERO_MEMORIES);
    saveAll({ heroMemories: HERO_MEMORIES });
  };

  // Resources
  const addResource = (r: Omit<ResourceItem, "id">) => {
    const newRes: ResourceItem = {
      ...r,
      id: `res-${Date.now()}`,
    };
    const prev = (latestRef.current.resources as ResourceItem[]) || resources;
    const updated = [newRes, ...prev];
    setResources(updated);
    saveAll({ resources: updated });
  };

  const updateResource = (id: string, r: Partial<ResourceItem>) => {
    const prev = (latestRef.current.resources as ResourceItem[]) || resources;
    const updated = prev.map((item) => (item.id === id ? { ...item, ...r } : item));
    setResources(updated);
    saveAll({ resources: updated });
  };

  const deleteResource = (id: string) => {
    const prev = (latestRef.current.resources as ResourceItem[]) || resources;
    const target = prev.find((item) => item.id === id);
    const updated = prev.filter((item) => item.id !== id);
    setResources(updated);
    if (target) {
      const nextTrash = [makeTrashEntry("resource", target), ...((latestRef.current.trash as TrashEntry[]) || trash)];
      setTrash(nextTrash);
      saveAll({ resources: updated, trash: nextTrash });
    } else {
      saveAll({ resources: updated });
    }
  };

  // Registrations
  const refreshRegistrations = async () => {
    const { getRegistrations } = await import("@/lib/supabase");
    const data = await getRegistrations();
    setRegistrations(data);
  };

  const changeRegistrationStatus = async (id: string, status: RegistrationRecord["status"]) => {
    const { updateRegistrationStatus } = await import("@/lib/supabase");
    await updateRegistrationStatus(id, status);
    setRegistrations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r))
    );
  };

  const deleteRegistration = (id: string) => {
    setRegistrations((prev) => {
      const target = prev.find((r) => r.id === id);
      if (target) moveToTrash("registration", target);
      return prev.filter((r) => r.id !== id);
    });
    secureFetch("/api/registrations", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    }).catch((e) => console.warn("Failed to delete registration on server:", e));
  };

  // Inquiries
  const refreshInquiries = async () => {
    try {
      const res = await secureFetch("/api/contact?admin=true");
      const data = await res.json();
      if (data.success && Array.isArray(data.inquiries)) {
        setInquiries(
          data.inquiries.map((inq: any) => ({
            ...inq,
            status: inq.status || "Unread",
          }))
        );
      }
    } catch (e) {
      console.warn("Could not load inquiries:", e);
    }
  };

  const updateInquiryStatus = async (id: string, status: InquiryRecord["status"]) => {
    try {
      setInquiries((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status } : item))
      );
      await secureFetch("/api/contact", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
    } catch (e) {
      console.warn("Failed to update inquiry status:", e);
    }
  };

  const deleteInquiry = async (id: string) => {
    try {
      setInquiries((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target) moveToTrash("inquiry", target);
        return prev.filter((item) => item.id !== id);
      });
      await secureFetch(`/api/contact?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
    } catch (e) {
      console.warn("Failed to delete inquiry:", e);
    }
  };

  // Users & Access Control (persisted on Rust backend via /api/auth/users & /api/auth/profile)
  const syncAuthUsers = async () => {
    try {
      const res = await fetch(`/api/auth/users?_t=${Date.now()}`, {
        credentials: "same-origin",
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache",
          Pragma: "no-cache",
        },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success && Array.isArray(data.users)) {
        setUsers(data.users);
        latestRef.current.users = data.users;
        if (data.currentUser) {
          setCurrentUser(data.currentUser);
          latestRef.current.currentUser = data.currentUser;
        }
      }
    } catch {
      // ignore offline
    }
  };

  const addUser = async (
    u: Omit<AdminUser, "id" | "createdAt">
  ): Promise<{ success: boolean; error?: string }> => {
    const newUser: AdminUser = {
      ...u,
      id: `usr-${Date.now()}`,
      createdAt: new Date().toISOString().split("T")[0],
    };
    setUsers((prev) => [...prev, newUser]);
    try {
      const r = await secureFetch("/api/auth/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(u),
      });
      const data = await r.json().catch(() => null);
      if (r.ok && data?.success) {
        if (Array.isArray(data.users)) {
          setUsers(data.users);
          latestRef.current.users = data.users;
        }
        return { success: true };
      }
      return { success: false, error: data?.error || "Failed to create user on server." };
    } catch {
      return { success: false, error: "Could not reach server." };
    }
  };

  const updateUser = async (
    id: string,
    u: Partial<AdminUser>
  ): Promise<{ success: boolean; error?: string }> => {
    setUsers((prev) => prev.map((item) => (item.id === id ? { ...item, ...u } : item)));
    try {
      const r = await secureFetch("/api/auth/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...u }),
      });
      const data = await r.json().catch(() => null);
      if (r.ok && data?.success) {
        if (Array.isArray(data.users)) {
          setUsers(data.users);
          latestRef.current.users = data.users;
        }
        if (data.user && (data.user.id === latestRef.current.currentUser?.id || id === latestRef.current.currentUser?.id)) {
          setCurrentUser(data.user);
          latestRef.current.currentUser = data.user;
        }
        return { success: true };
      }
      void syncAuthUsers();
      return { success: false, error: data?.error || "Failed to update user on server." };
    } catch {
      void syncAuthUsers();
      return { success: false, error: "Could not reach server." };
    }
  };

  const deleteUser = async (id: string): Promise<{ success: boolean; error?: string }> => {
    const currentList = (latestRef.current.users as AdminUser[]) || users;
    const target = currentList.find((item) => item.id === id);
    try {
      const r = await secureFetch("/api/auth/users", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await r.json().catch(() => null);
      if (r.ok && data?.success) {
        if (Array.isArray(data.users)) {
          setUsers(data.users);
          latestRef.current.users = data.users;
        } else {
          setUsers((prev) => {
            const next = prev.filter((item) => item.id !== id);
            latestRef.current.users = next;
            return next;
          });
        }
        if (target) moveToTrash("user", target);
        return { success: true };
      }
      return { success: false, error: data?.error || "Failed to delete user on server." };
    } catch {
      return { success: false, error: "Could not reach server." };
    }
  };

  const updateCurrentUserProfile = async (
    p: Partial<AdminUser>
  ): Promise<{ success: boolean; error?: string }> => {
    setCurrentUser((prev) => {
      const updated = { ...prev, ...p };
      const currentUsers = (latestRef.current.users as AdminUser[]) || users;
      const updatedUsers = currentUsers.map((u) =>
        u.id === updated.id || u.email.toLowerCase() === prev.email.toLowerCase()
          ? { ...u, ...p }
          : u
      );
      setUsers(updatedUsers);
      latestRef.current.currentUser = updated;
      latestRef.current.users = updatedUsers;
      return updated;
    });
    try {
      const r = await secureFetch("/api/auth/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(p),
      });
      const data = await r.json().catch(() => null);
      if (r.ok && data?.success) {
        if (data.user) {
          setCurrentUser(data.user);
          latestRef.current.currentUser = data.user;
        }
        if (Array.isArray(data.users)) {
          setUsers(data.users);
          latestRef.current.users = data.users;
        }
        return { success: true };
      }
      return { success: false, error: data?.error || "Failed to save profile on server." };
    } catch {
      return { success: false, error: "Could not reach server." };
    }
  };

  // Security & Authentication Handlers
  const addSecurityLog = (log: Omit<SecurityLogItem, "id" | "timestamp">) => {
    const newLog: SecurityLogItem = {
      ...log,
      id: `sec-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }),
    };
    setSecurityLogs((prev) => {
      const updated = [newLog, ...prev.slice(0, 49)];
      saveAll({ securityLogs: updated });
      return updated;
    });
  };

  const clearSecurityLogs = () => {
    setSecurityLogs([]);
    saveAll({ securityLogs: [] });
  };

  const verifyLogin = async (
    identifier: string,
    passwordAttempt: string,
    rememberMe?: boolean,
    turnstileToken?: string
  ): Promise<{
    success: boolean;
    user?: AdminUser;
    error?: string;
    isLocked?: boolean;
    requiresOtp?: boolean;
    challengeToken?: string;
    maskedEmail?: string;
    detectedIp?: string;
    cooldownSeconds?: number;
    message?: string;
  }> => {
    const attemptLogin = async (attempt: number): Promise<Response> => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20_000);
      try {
        const res = await secureFetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            identifier,
            password: passwordAttempt,
            rememberMe: Boolean(rememberMe),
            turnstileToken: turnstileToken || undefined,
          }),
        });
        if (attempt === 0 && (res.status === 502 || res.status === 503 || res.status === 504)) {
          await new Promise((r) => setTimeout(r, 2000));
          return attemptLogin(1);
        }
        return res;
      } finally {
        clearTimeout(timer);
      }
    };

    try {
      const res = await attemptLogin(0);
      const data = await res.json().catch(() => null);
      if (!data || typeof data !== "object") {
        return {
          success: false,
          error:
            res.status >= 500
              ? "Server is temporarily restarting or waking up. Please wait a few seconds and try again."
              : "Unexpected response from authentication server. Please try again.",
        };
      }
      if (res.ok && data.requiresOtp && data.challengeToken) {
        return {
          success: false,
          requiresOtp: true,
          challengeToken: data.challengeToken,
          maskedEmail: data.maskedEmail,
          detectedIp: data.detectedIp,
          cooldownSeconds: data.cooldownSeconds,
          message: data.message,
        };
      }
      if (res.ok && data.success && data.user) {
        canEditRef.current = true;
        const storedUsers = (latestRef.current.users as AdminUser[]) || users;
        const storedMatch = storedUsers.find(
          (u) => u.id === data.user.id || u.email.toLowerCase() === String(data.user.email || "").toLowerCase()
        );
        const hydratedUser: AdminUser = {
          ...data.user,
          ...(storedMatch?.avatarUrl ? { avatarUrl: storedMatch.avatarUrl } : {}),
        };
        setCurrentUser(hydratedUser);
        latestRef.current.currentUser = hydratedUser;
        void (async () => {
          try {
            if (dirtyKeysRef.current.size > 0 || dirtyTrashRef.current) {
              await executePush(false);
            }
            await Promise.all([syncRef.current(), syncAuthUsers()]);
          } catch {
            // Background sync errors are already handled by CMSContext
          }
        })();
        addSecurityLog({
          event: "LOGIN_SUCCESS",
          ipAddress: "127.0.0.1",
          targetUser: hydratedUser.email,
          status: "SECURE",
          details: `User "${hydratedUser.name}" authenticated via secure server token.`,
        });
        return { success: true, user: hydratedUser };
      }
      addSecurityLog({
        event: data.isLocked ? "IP_BLOCKED" : "LOGIN_FAILED",
        ipAddress: "127.0.0.1",
        targetUser: identifier || "Unknown",
        status: data.isLocked ? "BLOCKED" : "WARNING",
        details: data.error || "Authentication failure.",
      });
      return { success: false, error: data.error, isLocked: data.isLocked };
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "AbortError";
      return {
        success: false,
        error: isTimeout
          ? "Login request timed out. The server may be waking up — please try again."
          : "Authentication server unavailable.",
      };
    }
  };

  const verifyLoginOtp = async (
    challengeToken: string,
    code: string
  ): Promise<{ success: boolean; user?: AdminUser; error?: string }> => {
    try {
      const res = await secureFetch("/api/auth/verify-login-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken, code, action: "VERIFY" }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.user) {
        canEditRef.current = true;
        const storedUsers = (latestRef.current.users as AdminUser[]) || users;
        const storedMatch = storedUsers.find(
          (u) => u.id === data.user.id || u.email.toLowerCase() === String(data.user.email || "").toLowerCase()
        );
        const hydratedUser: AdminUser = {
          ...data.user,
          ...(storedMatch?.avatarUrl ? { avatarUrl: storedMatch.avatarUrl } : {}),
        };
        setCurrentUser(hydratedUser);
        latestRef.current.currentUser = hydratedUser;
        void (async () => {
          try {
            if (dirtyKeysRef.current.size > 0 || dirtyTrashRef.current) {
              await executePush(false);
            }
            await Promise.all([syncRef.current(), syncAuthUsers()]);
          } catch {
            // Background sync errors are already handled by CMSContext
          }
        })();
        return { success: true, user: hydratedUser };
      }
      return { success: false, error: data.error || "Invalid or expired verification code." };
    } catch {
      return { success: false, error: "Verification service unavailable." };
    }
  };

  const resendLoginOtp = async (
    challengeToken: string
  ): Promise<{ success: boolean; cooldownSeconds?: number; message?: string; error?: string }> => {
    try {
      const res = await secureFetch("/api/auth/verify-login-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeToken, action: "RESEND" }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        return {
          success: true,
          cooldownSeconds: data.cooldownSeconds,
          message: data.message,
        };
      }
      return { success: false, error: data.error || "Could not resend verification code." };
    } catch {
      return { success: false, error: "Verification service unavailable." };
    }
  };

  const resetPasswordByEmailOrUsername = async (
    identifier: string,
    newPass: string,
    code?: string
  ): Promise<{ success: boolean; user?: AdminUser; message: string }> => {
    try {
      const res = await secureFetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, action: "RESET_PASSWORD", code, newPassword: newPass }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        const idClean = identifier.trim().toLowerCase();
        const matched =
          users.find(
            (u) =>
              u.email.toLowerCase() === idClean ||
              (u.username && u.username.toLowerCase() === idClean)
          ) || users[0];

        addSecurityLog({
          event: "PASSWORD_RESET",
          ipAddress: "127.0.0.1",
          targetUser: matched?.email || identifier,
          status: "SECURE",
          details: `Password reset completed for account ${matched?.name || identifier}.`,
        });
        return { success: true, user: matched, message: "Password updated successfully." };
      }
      return { success: false, message: data.error || "Failed to update password." };
    } catch {
      return { success: false, message: "Failed to connect to reset service." };
    }
  };

  // Form Fields
  const addFormField = (f: Omit<FormFieldConfig, "id">) => {
    const newField: FormFieldConfig = {
      ...f,
      id: `fld-${Date.now()}`,
    };
    const prev = (latestRef.current.formFields as FormFieldConfig[]) || formFields;
    const updated = [...prev, newField];
    setFormFields(updated);
    saveAll({ formFields: updated });
  };

  const updateFormField = (id: string, f: Partial<FormFieldConfig>) => {
    const prev = (latestRef.current.formFields as FormFieldConfig[]) || formFields;
    const updated = prev.map((item) => (item.id === id ? { ...item, ...f } : item));
    setFormFields(updated);
    saveAll({ formFields: updated });
  };

  const deleteFormField = (id: string) => {
    const prev = (latestRef.current.formFields as FormFieldConfig[]) || formFields;
    const target = prev.find((item) => item.id === id);
    const updated = prev.filter((item) => item.id !== id);
    setFormFields(updated);
    if (target) {
      const nextTrash = [makeTrashEntry("formField", target), ...((latestRef.current.trash as TrashEntry[]) || trash)];
      setTrash(nextTrash);
      saveAll({ formFields: updated, trash: nextTrash });
    } else {
      saveAll({ formFields: updated });
    }
  };

  const toggleFormField = (id: string, enabled: boolean) => {
    updateFormField(id, { enabled });
  };

  const addTournamentForm = (
    doc: Omit<TournamentFormDocument, "id" | "createdAt" | "updatedAt">
  ): TournamentFormDocument => {
    const nowIso = new Date().toISOString();
    const created: TournamentFormDocument = {
      ...doc,
      id: `tf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const prevForms = (latestRef.current.tournamentForms as TournamentFormDocument[]) || tournamentForms;
    const updated = [created, ...prevForms];
    setTournamentForms(updated);
    saveAll({ tournamentForms: updated });
    return created;
  };

  const updateTournamentForm = (id: string, patch: Partial<TournamentFormDocument>) => {
    const nowIso = new Date().toISOString();
    const prevForms = (latestRef.current.tournamentForms as TournamentFormDocument[]) || tournamentForms;
    const updated = prevForms.map((f) =>
      f.id === id ? { ...f, ...patch, updatedAt: nowIso } : f
    );
    setTournamentForms(updated);
    saveAll({ tournamentForms: updated });
  };

  const duplicateTournamentForm = (id: string): TournamentFormDocument | null => {
    const prevForms = (latestRef.current.tournamentForms as TournamentFormDocument[]) || tournamentForms;
    const src = prevForms.find((f) => f.id === id);
    if (!src) return null;
    const nowIso = new Date().toISOString();
    const copy: TournamentFormDocument = {
      ...src,
      id: `tf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${src.name} (Copy)`,
      status: "draft",
      config: {
        ...src.config,
        title: `${src.config.title} (Copy)`,
        fields: src.config.fields.map((fld) => ({
          ...fld,
          options: fld.options ? [...fld.options] : undefined,
          allowedFileTypes: fld.allowedFileTypes ? [...fld.allowedFileTypes] : undefined,
        })),
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    const updated = [copy, ...prevForms];
    setTournamentForms(updated);
    saveAll({ tournamentForms: updated });
    return copy;
  };

  const deleteTournamentForm = (id: string) => {
    const prevForms = (latestRef.current.tournamentForms as TournamentFormDocument[]) || tournamentForms;
    const target = prevForms.find((item) => item.id === id);
    const updated = prevForms.filter((item) => item.id !== id);
    setTournamentForms(updated);
    if (target) {
      const entry: TrashEntry = {
        id: `trash-tournamentForm-${target.id || Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        entityType: "tournamentForm",
        item: target,
        deletedAt: Date.now(),
        deletedBy: latestRef.current.currentUser?.name || "Admin",
      };
      const nextTrash = [entry, ...((latestRef.current.trash as TrashEntry[]) || trash)];
      setTrash(nextTrash);
      saveAll({ tournamentForms: updated, trash: nextTrash });
    } else {
      saveAll({ tournamentForms: updated });
    }
  };

  const setTrashRetentionDays = (days: number) => {
    const clamped = Math.min(365, Math.max(1, Math.round(Number(days) || 30)));
    setTrashRetentionDaysState(clamped);
    const prev = (latestRef.current.trash as TrashEntry[]) || trash;
    const pruned = pruneExpiredTrash(prev, clamped);
    setTrash(pruned);
    saveAll({ trash: pruned, trashRetentionDays: clamped });
  };

  const restoreFromTrash = async (trashId: string) => {
    const entry = (latestRef.current.trash as TrashEntry[] | undefined)?.find((t) => t.id === trashId)
      || trash.find((t) => t.id === trashId);
    if (!entry) return;

    const remainingTrash = (latestRef.current.trash as TrashEntry[] || trash).filter((t) => t.id !== trashId);
    setTrash(remainingTrash);

    const item = entry.item;
    switch (entry.entityType) {
      case "tournament":
        setTournaments((prev) => {
          const updated = [item, ...prev.filter((x) => x.id !== item.id)];
          saveAll({ tournaments: updated, trash: remainingTrash });
          return updated;
        });
        break;
      case "circuit":
        setCircuitTournaments((prev) => {
          const updated = [item, ...prev.filter((x) => x.id !== item.id)];
          saveAll({ circuitTournaments: updated, trash: remainingTrash });
          return updated;
        });
        break;
      case "notice":
        setNotices((prev) => {
          const updated = [item, ...prev.filter((x) => x.id !== item.id)];
          saveAll({ notices: updated, trash: remainingTrash });
          return updated;
        });
        break;
      case "resource":
        setResources((prev) => {
          const updated = [item, ...prev.filter((x) => x.id !== item.id)];
          saveAll({ resources: updated, trash: remainingTrash });
          return updated;
        });
        break;
      case "leadership":
        setLeadership((prev) => {
          const updated = [item, ...prev.filter((x) => x.id !== item.id)];
          saveAll({ leadership: updated, trash: remainingTrash });
          return updated;
        });
        break;
      case "registration":
        setRegistrations((prev) => [item, ...prev.filter((x) => x.id !== item.id)]);
        saveAll({ trash: remainingTrash });
        try {
          await secureFetch("/api/registrations", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "restore", record: item }),
          });
        } catch (e) {
          console.warn("Failed to restore registration on server:", e);
        }
        break;
      case "inquiry":
        setInquiries((prev) => [item, ...prev.filter((x) => x.id !== item.id)]);
        saveAll({ trash: remainingTrash });
        try {
          await secureFetch("/api/contact", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "restore", inquiry: item }),
          });
        } catch (e) {
          console.warn("Failed to restore inquiry on server:", e);
        }
        break;
      case "formField":
        setFormFields((prev) => {
          const updated = [...prev.filter((x) => x.id !== item.id), item];
          saveAll({ formFields: updated, trash: remainingTrash });
          return updated;
        });
        break;
      case "tournamentForm":
        setTournamentForms((prev) => {
          const updated = [item, ...prev.filter((x) => x.id !== item.id)];
          saveAll({ tournamentForms: updated, trash: remainingTrash });
          return updated;
        });
        break;
      case "user":
        setUsers((prev) => {
          const updated = [...prev.filter((x) => x.id !== item.id), item];
          saveAll({ users: updated, trash: remainingTrash });
          return updated;
        });
        break;
    }
  };

  const permanentlyDeleteFromTrash = (trashId: string) => {
    const prev = (latestRef.current.trash as TrashEntry[]) || trash;
    const updated = prev.filter((t) => t.id !== trashId);
    setTrash(updated);
    saveAll({ trash: updated });
  };

  const emptyTrash = (entityType?: TrashEntityType) => {
    const prev = (latestRef.current.trash as TrashEntry[]) || trash;
    const updated = entityType ? prev.filter((t) => t.entityType !== entityType) : [];
    setTrash(updated);
    saveAll({ trash: updated });
  };

  const bulkDeleteToTrash = async (entityType: TrashEntityType, ids: string[]): Promise<number> => {
    const idSet = new Set(ids.filter(Boolean));
    if (idSet.size === 0) return 0;

    const deletedBy = latestRef.current.currentUser?.name || "Admin";
    const now = Date.now();
    const makeEntries = (items: any[]): TrashEntry[] =>
      items.map((item, idx) => ({
        id: `trash-${entityType}-${item.id || now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
        entityType,
        item,
        deletedAt: now,
        deletedBy,
      }));

    let removedCount = 0;
    let newEntries: TrashEntry[] = [];

    switch (entityType) {
      case "tournament": {
        const current = (latestRef.current.tournaments as TournamentItem[]) || tournaments;
        const targets = current.filter((x) => idSet.has(x.id));
        removedCount = targets.length;
        newEntries = makeEntries(targets);
        const updated = current.filter((x) => !idSet.has(x.id));
        const nextTrash = [...newEntries, ...((latestRef.current.trash as TrashEntry[]) || trash)];
        setTournaments(updated);
        setTrash(nextTrash);
        saveAll({ tournaments: updated, trash: nextTrash });
        break;
      }
      case "circuit": {
        const current = (latestRef.current.circuitTournaments as CircuitTournamentItem[]) || circuitTournaments;
        const targets = current.filter((x) => idSet.has(x.id));
        removedCount = targets.length;
        newEntries = makeEntries(targets);
        const updated = current.filter((x) => !idSet.has(x.id));
        const nextTrash = [...newEntries, ...((latestRef.current.trash as TrashEntry[]) || trash)];
        setCircuitTournaments(updated);
        setTrash(nextTrash);
        saveAll({ circuitTournaments: updated, trash: nextTrash });
        break;
      }
      case "notice": {
        const current = (latestRef.current.notices as NoticeItem[]) || notices;
        const targets = current.filter((x) => idSet.has(x.id));
        removedCount = targets.length;
        newEntries = makeEntries(targets);
        const updated = current.filter((x) => !idSet.has(x.id));
        const nextTrash = [...newEntries, ...((latestRef.current.trash as TrashEntry[]) || trash)];
        setNotices(updated);
        setTrash(nextTrash);
        saveAll({ notices: updated, trash: nextTrash });
        break;
      }
      case "resource": {
        const current = (latestRef.current.resources as ResourceItem[]) || resources;
        const targets = current.filter((x) => idSet.has(x.id));
        removedCount = targets.length;
        newEntries = makeEntries(targets);
        const updated = current.filter((x) => !idSet.has(x.id));
        const nextTrash = [...newEntries, ...((latestRef.current.trash as TrashEntry[]) || trash)];
        setResources(updated);
        setTrash(nextTrash);
        saveAll({ resources: updated, trash: nextTrash });
        break;
      }
      case "leadership": {
        const current = (latestRef.current.leadership as LeadershipMember[]) || leadership;
        const targets = current.filter((x) => idSet.has(x.id));
        removedCount = targets.length;
        newEntries = makeEntries(targets);
        const updated = current.filter((x) => !idSet.has(x.id));
        const nextTrash = [...newEntries, ...((latestRef.current.trash as TrashEntry[]) || trash)];
        setLeadership(updated);
        setTrash(nextTrash);
        saveAll({ leadership: updated, trash: nextTrash });
        break;
      }
      case "formField": {
        const current = (latestRef.current.formFields as FormFieldConfig[]) || formFields;
        const targets = current.filter((x) => idSet.has(x.id));
        removedCount = targets.length;
        newEntries = makeEntries(targets);
        const updated = current.filter((x) => !idSet.has(x.id));
        const nextTrash = [...newEntries, ...((latestRef.current.trash as TrashEntry[]) || trash)];
        setFormFields(updated);
        setTrash(nextTrash);
        saveAll({ formFields: updated, trash: nextTrash });
        break;
      }
      case "tournamentForm": {
        const current = (latestRef.current.tournamentForms as TournamentFormDocument[]) || tournamentForms;
        const targets = current.filter((x) => idSet.has(x.id));
        removedCount = targets.length;
        newEntries = makeEntries(targets);
        const updated = current.filter((x) => !idSet.has(x.id));
        const nextTrash = [...newEntries, ...((latestRef.current.trash as TrashEntry[]) || trash)];
        setTournamentForms(updated);
        setTrash(nextTrash);
        saveAll({ tournamentForms: updated, trash: nextTrash });
        break;
      }
      case "registration": {
        const targets = registrations.filter((r) => (r.id ? idSet.has(r.id) : idSet.has(r.reference_code)));
        removedCount = targets.length;
        newEntries = makeEntries(targets);
        setRegistrations((prev) => prev.filter((r) => !(r.id ? idSet.has(r.id) : idSet.has(r.reference_code))));
        const nextTrash = [...newEntries, ...((latestRef.current.trash as TrashEntry[]) || trash)];
        setTrash(nextTrash);
        saveAll({ trash: nextTrash });
        await Promise.all(
          targets
            .filter((t) => t.id)
            .map((t) =>
              secureFetch("/api/registrations", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id: t.id }),
              }).catch(() => {})
            )
        );
        break;
      }
      case "inquiry": {
        const targets = inquiries.filter((inq) => idSet.has(inq.id));
        removedCount = targets.length;
        newEntries = makeEntries(targets);
        setInquiries((prev) => prev.filter((inq) => !idSet.has(inq.id)));
        const nextTrash = [...newEntries, ...((latestRef.current.trash as TrashEntry[]) || trash)];
        setTrash(nextTrash);
        saveAll({ trash: nextTrash });
        await Promise.all(
          targets.map((t) =>
            secureFetch(`/api/contact?id=${encodeURIComponent(t.id)}`, { method: "DELETE" }).catch(() => {})
          )
        );
        break;
      }
      case "user": {
        const selfId = latestRef.current.currentUser?.id;
        const current = (latestRef.current.users as AdminUser[]) || users;
        const targets = current.filter((u) => idSet.has(u.id) && u.id !== selfId);
        const deletedTargets: AdminUser[] = [];
        let latestServerUsers: AdminUser[] | null = null;
        for (const t of targets) {
          try {
            const r = await secureFetch("/api/auth/users", {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ id: t.id }),
            });
            const data = await r.json().catch(() => null);
            if (r.ok && data?.success) {
              deletedTargets.push(t);
              if (Array.isArray(data.users)) {
                latestServerUsers = data.users;
              }
            }
          } catch {
            // skip failed delete
          }
        }
        removedCount = deletedTargets.length;
        if (deletedTargets.length > 0) {
          const deletedIds = new Set(deletedTargets.map((t) => t.id));
          const updatedUsers =
            latestServerUsers ?? current.filter((u) => !deletedIds.has(u.id));
          setUsers(updatedUsers);
          latestRef.current.users = updatedUsers;
          newEntries = makeEntries(deletedTargets);
          const nextTrash = [
            ...newEntries,
            ...((latestRef.current.trash as TrashEntry[]) || trash),
          ];
          setTrash(nextTrash);
          saveAll({ trash: nextTrash });
        }
        break;
      }
      default:
        break;
    }

    return removedCount;
  };

  const bulkRestoreFromTrash = async (trashIds: string[]): Promise<number> => {
    const idSet = new Set(trashIds.filter(Boolean));
    if (idSet.size === 0) return 0;

    const currentTrash = (latestRef.current.trash as TrashEntry[]) || trash;
    const entries = currentTrash.filter((t) => idSet.has(t.id));
    if (entries.length === 0) return 0;

    const remainingTrash = currentTrash.filter((t) => !idSet.has(t.id));
    const patch: Record<string, any> = { trash: remainingTrash };

    const byType = new Map<TrashEntityType, any[]>();
    entries.forEach((e) => {
      const list = byType.get(e.entityType) || [];
      list.push(e.item);
      byType.set(e.entityType, list);
    });

    if (byType.has("tournament")) {
      const items = byType.get("tournament")!;
      const ids = new Set(items.map((x) => x.id));
      const updated = [...items, ...((latestRef.current.tournaments as TournamentItem[]) || tournaments).filter((x) => !ids.has(x.id))];
      setTournaments(updated);
      patch.tournaments = updated;
    }
    if (byType.has("circuit")) {
      const items = byType.get("circuit")!;
      const ids = new Set(items.map((x) => x.id));
      const updated = [...items, ...((latestRef.current.circuitTournaments as CircuitTournamentItem[]) || circuitTournaments).filter((x) => !ids.has(x.id))];
      setCircuitTournaments(updated);
      patch.circuitTournaments = updated;
    }
    if (byType.has("notice")) {
      const items = byType.get("notice")!;
      const ids = new Set(items.map((x) => x.id));
      const updated = [...items, ...((latestRef.current.notices as NoticeItem[]) || notices).filter((x) => !ids.has(x.id))];
      setNotices(updated);
      patch.notices = updated;
    }
    if (byType.has("resource")) {
      const items = byType.get("resource")!;
      const ids = new Set(items.map((x) => x.id));
      const updated = [...items, ...((latestRef.current.resources as ResourceItem[]) || resources).filter((x) => !ids.has(x.id))];
      setResources(updated);
      patch.resources = updated;
    }
    if (byType.has("leadership")) {
      const items = byType.get("leadership")!;
      const ids = new Set(items.map((x) => x.id));
      const updated = [...items, ...((latestRef.current.leadership as LeadershipMember[]) || leadership).filter((x) => !ids.has(x.id))];
      setLeadership(updated);
      patch.leadership = updated;
    }
    if (byType.has("tournamentForm")) {
      const items = byType.get("tournamentForm")!;
      const ids = new Set(items.map((x) => x.id));
      const updated = [...items, ...((latestRef.current.tournamentForms as TournamentFormDocument[]) || tournamentForms).filter((x) => !ids.has(x.id))];
      setTournamentForms(updated);
      patch.tournamentForms = updated;
    }
    if (byType.has("registration")) {
      const items = byType.get("registration")!;
      const ids = new Set(items.map((x) => x.id));
      setRegistrations((prev) => [...items, ...prev.filter((x) => !ids.has(x.id))]);
      await Promise.all(
        items.map((item) =>
          secureFetch("/api/registrations", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "restore", record: item }),
          }).catch(() => {})
        )
      );
    }
    if (byType.has("inquiry")) {
      const items = byType.get("inquiry")!;
      const ids = new Set(items.map((x) => x.id));
      setInquiries((prev) => [...items, ...prev.filter((x) => !ids.has(x.id))]);
      await Promise.all(
        items.map((item) =>
          secureFetch("/api/contact", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "restore", inquiry: item }),
          }).catch(() => {})
        )
      );
    }
    if (byType.has("formField")) {
      const items = byType.get("formField")!;
      const ids = new Set(items.map((x) => x.id));
      const updated = [...((latestRef.current.formFields as FormFieldConfig[]) || formFields).filter((x) => !ids.has(x.id)), ...items];
      setFormFields(updated);
      patch.formFields = updated;
    }
    if (byType.has("user")) {
      const items = byType.get("user")!;
      const ids = new Set(items.map((x) => x.id));
      const updated = [...((latestRef.current.users as AdminUser[]) || users).filter((x) => !ids.has(x.id)), ...items];
      setUsers(updated);
      patch.users = updated;
    }

    setTrash(remainingTrash);
    saveAll(patch);
    return entries.length;
  };

  const bulkPermanentlyDeleteFromTrash = (trashIds: string[]): number => {
    const idSet = new Set(trashIds.filter(Boolean));
    if (idSet.size === 0) return 0;
    const currentTrash = (latestRef.current.trash as TrashEntry[]) || trash;
    const updated = currentTrash.filter((t) => !idSet.has(t.id));
    const removed = currentTrash.length - updated.length;
    setTrash(updated);
    saveAll({ trash: updated });
    return removed;
  };

  const updateIntegrations = (i: Partial<CloudIntegrations>) => {
    setIntegrations((prev) => {
      const updated = { ...prev, ...i };
      saveAll({ integrations: updated });
      return updated;
    });
  };

  const resetToDefaults = () => {
    if (confirm("Reset all CMS content to original BDS defaults? This will restore original settings.")) {
      localStorage.removeItem(STORAGE_KEY);
      setBrand({ ...siteContent.brand, crestMotto: "জ্ঞানই আলো • যুক্তিই শক্তি", logoType: "svg" });
      setContact(siteContent.contact);
      setSocials(siteContent.socials);
      setTournaments(siteContent.tournaments);
      setCircuitTournaments(siteContent.circuitTournaments);
      setNotices(siteContent.notices);
      setLeadership(siteContent.leadership);
      setLeadershipTenurePanels(DEFAULT_LEADERSHIP_TENURE_PANELS);
      setHeroMemories(HERO_MEMORIES);
      setResources(initialResources);
      setUsers(initialUsers);
      setCurrentUser(initialUsers[0]);
      setFormFields(initialFormFields);
      setSecurityLogs(initialSecurityLogs);
      setIntegrations(initialIntegrations);
    }
  };

  const restoreSnapshot = async (
    snap: Record<string, any>
  ): Promise<{ success: boolean; error?: string }> => {
    const patch: Record<string, any> = {};
    if (snap.brand && typeof snap.brand === "object") {
      setBrand(snap.brand);
      patch.brand = snap.brand;
    }
    if (snap.contact && typeof snap.contact === "object") {
      setContact(snap.contact);
      patch.contact = snap.contact;
    }
    if (snap.socials && typeof snap.socials === "object") {
      setSocials(snap.socials);
      patch.socials = snap.socials;
    }
    if (Array.isArray(snap.tournaments)) {
      setTournaments(snap.tournaments);
      patch.tournaments = snap.tournaments;
    }
    if (Array.isArray(snap.circuitTournaments)) {
      setCircuitTournaments(snap.circuitTournaments);
      patch.circuitTournaments = snap.circuitTournaments;
    }
    if (Array.isArray(snap.notices)) {
      setNotices(snap.notices);
      patch.notices = snap.notices;
    }
    if (Array.isArray(snap.leadership)) {
      setLeadership(snap.leadership);
      patch.leadership = snap.leadership;
    }
    if (Array.isArray(snap.heroMemories)) {
      setHeroMemories(snap.heroMemories);
      patch.heroMemories = snap.heroMemories;
    }
    if (Array.isArray(snap.leadershipTenures)) {
      setLeadershipTenures(snap.leadershipTenures);
      patch.leadershipTenures = snap.leadershipTenures;
    }
    if (Array.isArray(snap.leadershipTenurePanels)) {
      setLeadershipTenurePanels(snap.leadershipTenurePanels);
      patch.leadershipTenurePanels = snap.leadershipTenurePanels;
    }
    if (Array.isArray(snap.resources)) {
      setResources(snap.resources);
      patch.resources = snap.resources;
    }
    if (Array.isArray(snap.formFields)) {
      setFormFields(snap.formFields);
      patch.formFields = snap.formFields;
    }
    if (Array.isArray(snap.tournamentForms)) {
      setTournamentForms(snap.tournamentForms);
      patch.tournamentForms = snap.tournamentForms;
    }
    if (Array.isArray(snap.trash)) {
      setTrash(snap.trash);
      patch.trash = snap.trash;
    }
    saveAll(patch);
    return flushPushNow();
  };

  const contextValue = useMemo(() => ({
    brand,
    contact,
    socials,
    tournaments,
    circuitTournaments,
    notices,
    leadership,
    leadershipTenures,
    leadershipTenurePanels,
    resources,
    heroMemories,
    registrations,
    inquiries,
    users,
    currentUser,
    formFields,
    securityLogs,
    integrations,

    updateBrand,
    updateContact,
    updateSocials,

    addTournament,
    updateTournament,
    deleteTournament,

    addCircuitTournament,
    updateCircuitTournament,
    deleteCircuitTournament,
    approveCircuitTournament,

    addNotice,
    updateNotice,
    deleteNotice,

    addLeadership,
    updateLeadership,
    deleteLeadership,
    addLeadershipTenure,
    upsertLeadershipTenurePanel,

    addResource,
    updateResource,
    deleteResource,

    addHeroMemory,
    updateHeroMemory,
    deleteHeroMemory,
    reorderHeroMemories,
    resetHeroMemories,

    refreshRegistrations,
    changeRegistrationStatus,
    deleteRegistration,

    refreshInquiries,
    updateInquiryStatus,
    deleteInquiry,

    syncAuthUsers,
    addUser,
    updateUser,
    deleteUser,
    updateCurrentUserProfile,

    addSecurityLog,
    clearSecurityLogs,
    verifyLogin,
    verifyLoginOtp,
    resendLoginOtp,
    resetPasswordByEmailOrUsername,

    addFormField,
    updateFormField,
    deleteFormField,
    toggleFormField,

    updateIntegrations,
    resetToDefaults,
    restoreSnapshot,
    syncState,
    syncError,
    syncNow: () => syncRef.current(),
    flushPushNow,

    isPreRegisterModalOpen,
    preRegisterTournamentTitle,
    preRegisterTournament,
    preRegisterForcedPhase,
    preRegisterForcedFormId,
    openPreRegisterModal,
    closePreRegisterModal,

    tournamentForms,
    addTournamentForm,
    updateTournamentForm,
    duplicateTournamentForm,
    deleteTournamentForm,

    trash,
    trashRetentionDays,
    setTrashRetentionDays,
    restoreFromTrash,
    permanentlyDeleteFromTrash,
    emptyTrash,
    bulkDeleteToTrash,
    bulkRestoreFromTrash,
    bulkPermanentlyDeleteFromTrash,
  }), [
    syncState,
    brand,
    contact,
    socials,
    tournaments,
    circuitTournaments,
    notices,
    leadership,
    leadershipTenures,
    leadershipTenurePanels,
    resources,
    heroMemories,
    registrations,
    inquiries,
    users,
    currentUser,
    formFields,
    securityLogs,
    integrations,
    trash,
    trashRetentionDays,
    isPreRegisterModalOpen,
    preRegisterTournamentTitle,
  ]);

  return (
    <CMSContext.Provider value={contextValue}>
      {children}
    </CMSContext.Provider>
  );
}

export function useCMS() {
  const context = useContext(CMSContext);
  if (!context) {
    throw new Error("useCMS must be used within a CMSProvider");
  }
  return context;
}
