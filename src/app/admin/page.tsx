"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Image from "next/image";
import "./admin-theme.css";
import { AdminLoginVault } from "./modules/AdminLoginVault";
import BDSBrandLogo from "@/components/BDSBrandLogo";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import {
  AdminBulkBar,
  AdminExpandableSearch,
  AdminMainScroller,
  AdminThemeToggle,
  AdminToast,
  AdminViewsBar,
  useSidebarGlider,
} from "./components/AdminPolish";

const NoticesManager = dynamic(() => import("./modules/ContentManagers").then((m) => m.NoticesManager), { ssr: false });
const ResourcesManager = dynamic(() => import("./modules/ContentManagers").then((m) => m.ResourcesManager), { ssr: false });
const EventsManager = dynamic(() => import("./modules/ContentManagers").then((m) => m.EventsManager), { ssr: false });
const LeadershipManager = dynamic(() => import("./modules/ContentManagers").then((m) => m.LeadershipManager), { ssr: false });
const DashboardHome = dynamic(() => import("./modules/Dashboard").then((m) => m.DashboardHome), { ssr: false });
const GlobalTrashManager = dynamic(() => import("./modules/TrashManager").then((m) => m.GlobalTrashManager), { ssr: false });
const TrashSection = dynamic(() => import("./modules/TrashManager").then((m) => m.TrashSection), { ssr: false });
const AgentsManager = dynamic(() => import("./modules/AgentsManager").then((m) => m.AgentsManager), { ssr: false });
const GoogleSheetsSyncPanel = dynamic(() => import("./modules/GoogleSheetsSyncPanel").then((m) => m.GoogleSheetsSyncPanel), { ssr: false });
const AuditHistoryManager = dynamic(() => import("./modules/AuditHistoryManager").then((m) => m.AuditHistoryManager), { ssr: false });
import { usePortal } from "@/context/PortalContext";
import {
  useCMS,
  ResourceItem,
  AdminUser,
  AdminRole,
  FormFieldConfig,
  CMSModulePermission,
  MODULE_METADATA,
  DEFAULT_ROLE_PERMISSIONS,
  canUserAccessModule,
  getUserPermissions,
} from "@/context/CMSContext";
import {
  TournamentItem,
  CircuitTournamentItem,
  NoticeItem,
  LeadershipMember,
  TournamentCategory,
  TournamentFormat,
  TOURNAMENT_CATEGORIES,
  TOURNAMENT_FORMATS,
  TOURNAMENT_CATEGORY_META,
  TOURNAMENT_FORMAT_META,
  getTournamentCategories,
  formatDateRange,
  BANGLADESH_DIVISIONS,
  LocationType,
  SUPPORTED_CURRENCIES,
  formatFeeString,
  parseFeeString,
  sanitizeFeeDisplay,
} from "@/content/siteContent";
import { RegistrationRecord, isSupabaseConfigured } from "@/lib/supabase";
import { uploadWithLosslessCompression, formatBytes } from "@/lib/clientCompression";
import { haptics } from "@/lib/haptics";
import {
  Lock,
  LayoutGrid,
  Trophy,
  FileText,
  Users,
  UsersRound,
  Compass,
  BookOpen,
  FolderKanban,
  Settings,
  SlidersHorizontal,
  Plus,
  Trash2,
  Edit3,
  ExternalLink,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  Download,
  Database,
  ArrowLeft,
  X,
  FileUp,
  RotateCcw,
  Shield,
  Eye,
  EyeOff,
  Check,
  Building,
  Mail,
  Phone,
  Tag,
  Paperclip,
  UserCheck,
  UserPlus,
  Sliders,
  Image as ImageIcon,
  KeyRound,
  CheckSquare,
  Square,
  HelpCircle,
  LogOut,
  ChevronRight,
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  Send,
  AlertCircle,
  Server,
  Activity,
  MapPin,
  Globe,
  Globe2,
  Newspaper,
  Radio,
  Inbox,
  ClipboardList,
  MessageSquare,
  MessageSquareMore,
  Calendar,
  Filter,
  BarChart3,
  TrendingUp,
  Smartphone,
  Monitor,
  Tablet,
  CornerDownLeft,
  Menu,
  ChevronDown,
  Layers,
  Cloud,
  HardDrive,
  Zap,
  Sparkles,
  Key,
  Cpu,
  History,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { getTrafficAnalytics, fetchTrafficAnalytics, TrafficSummary } from "@/lib/trafficAnalytics";
import { performAdminAISearch, SearchResultItem, SearchCategory } from "@/lib/adminSearchEngine";
import { secureFetch } from "@/lib/securityClient";

type CMSTab =
  | "dashboard"
  | "traffic"
  | "tournaments"
  | "notices"
  | "registrations"
  | "inquiries"
  | "forms"
  | "users"
  | "circuit"
  | "leadership"
  | "resources"
  | "brand"
  | "settings"
  | "agents"
  | "audit"
  | "trash";

export default function AdminPage() {
  const cms = useCMS();
  const { setIsAdminPortal } = usePortal();

  React.useEffect(() => {
    setIsAdminPortal(true);
    return () => setIsAdminPortal(false);
  }, [setIsAdminPortal]);

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authView, setAuthView] = useState<"login" | "lost_password" | "reset_password">("login");
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authShakeCount, setAuthShakeCount] = useState(0);
  const [isUnlocking, setIsUnlocking] = useState(false);

  // Security & IP Lockout State
  const CLIENT_IP = "192.168.1.104";
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [ipLockoutUntil, setIpLockoutUntil] = useState<number | null>(null);
  const [lockoutRemainingSeconds, setLockoutRemainingSeconds] = useState(0);

  // Password Reset / Email Integration State
  const [resetIdentifier, setResetIdentifier] = useState("");
  const [generatedResetCode, setGeneratedResetCode] = useState("");
  const [inputResetCode, setInputResetCode] = useState("");
  const [newResetPassword, setNewResetPassword] = useState("");
  const [confirmResetPassword, setConfirmResetPassword] = useState("");
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
  const [dispatchedEmail, setDispatchedEmail] = useState<any>(null);

  // User Management Sub-Tab
  const [userSubTab, setUserSubTab] = useState<"accounts" | "security" | "trash">("accounts");
  const [regView, setRegView] = useState<"active" | "sheets" | "trash">("active");
  const [inquiryView, setInquiryView] = useState<"active" | "trash">("active");
  const [formsView, setFormsView] = useState<"active" | "trash">("active");

  const [activeTab, setActiveTab] = useState<CMSTab>("dashboard");
  const [createReq, setCreateReq] = useState<{ tab: string; n: number }>({ tab: "", n: 0 });
  const goTo = (tab: string, create?: boolean) => {
    setActiveTab(tab as CMSTab);
    if (create) setCreateReq((r) => ({ tab, n: r.n + 1 }));
  };
  const [notification, setNotification] = useState("");

  // Traffic Analytics State (Live server telemetry)
  const [trafficRange, setTrafficRange] = useState<"today" | "7d" | "30d" | "all">("7d");
  const [trafficData, setTrafficData] = useState<TrafficSummary>(() => getTrafficAnalytics("7d"));
  const [isTrafficLoading, setIsTrafficLoading] = useState(false);

  const loadTrafficData = React.useCallback(async (range: "today" | "7d" | "30d" | "all") => {
    try {
      setIsTrafficLoading(true);
      const data = await fetchTrafficAnalytics(range);
      setTrafficData(data);
    } catch (e) {
      console.error("Failed to load traffic stats:", e);
    } finally {
      setIsTrafficLoading(false);
    }
  }, []);

  // Mobile Navigation Drawer & Simple Live Search State
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [isSearchingAjax, setIsSearchingAjax] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isRefreshingRegs, setIsRefreshingRegs] = useState(false);
  const [isRefreshingInq, setIsRefreshingInq] = useState(false);
  const [selectedRegIds, setSelectedRegIds] = useState<string[]>([]);
  const [selectedInquiryIds, setSelectedInquiryIds] = useState<string[]>([]);
  const [selectedFieldIds, setSelectedFieldIds] = useState<string[]>([]);
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const [isOnlineExpanded, setIsOnlineExpanded] = useState(false);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const searchBoxRef = React.useRef<HTMLDivElement>(null);
  const mainRef = React.useRef<HTMLElement>(null);
  const headerRef = React.useRef<HTMLElement>(null);
  const sideNavRef = React.useRef<HTMLElement>(null);
  const sidebarGlider = useSidebarGlider(sideNavRef, activeTab, isSidebarCollapsed);

  // Flexible draggable selector state for desktop sidebar (matches Header & Mobile dock)
  const [isSideDragging, setIsSideDragging] = useState(false);
  const [sideDragGlider, setSideDragGlider] = useState<{ top: number; height: number } | null>(null);
  const [sidePreviewTab, setSidePreviewTab] = useState<CMSTab | null>(null);
  const sidePointerDownRef = React.useRef(false);
  const sideHasDraggedRef = React.useRef(false);
  const sideSuppressClickRef = React.useRef(false);
  const sideStartYRef = React.useRef(0);
  const sideGrabOffsetYRef = React.useRef(0);
  const sideNavTopRef = React.useRef(0);
  const sidePreviewRef = React.useRef<CMSTab | null>(null);
  const sideItemsRectsRef = React.useRef<{ tab: CMSTab; top: number; height: number; center: number }[]>([]);

  const handleSidePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !sideNavRef.current) return;
    const navEl = sideNavRef.current;
    const navRect = navEl.getBoundingClientRect();
    const btns = Array.from(navEl.querySelectorAll<HTMLElement>("[data-nav-tab]"));
    if (btns.length === 0) return;

    sideItemsRectsRef.current = btns.map((btn) => {
      const bRect = btn.getBoundingClientRect();
      const top = bRect.top - navRect.top + navEl.scrollTop;
      return {
        tab: btn.dataset.navTab as CMSTab,
        top,
        height: bRect.height,
        center: top + bRect.height / 2,
      };
    });

    const pointerYInNav = e.clientY - navRect.top + navEl.scrollTop;
    const insideActive =
      pointerYInNav >= sidebarGlider.top &&
      pointerYInNav <= sidebarGlider.top + sidebarGlider.height;
    sideGrabOffsetYRef.current = insideActive
      ? pointerYInNav - sidebarGlider.top
      : (sidebarGlider.height || 36) / 2;

    sidePointerDownRef.current = true;
    sideHasDraggedRef.current = false;
    sideStartYRef.current = e.clientY;
    sideNavTopRef.current = navRect.top;
    sidePreviewRef.current = activeTab;
    setSidePreviewTab(activeTab);
  };

  const handleSidePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!sidePointerDownRef.current || !sideNavRef.current) return;
    const dy = e.clientY - sideStartYRef.current;
    if (!sideHasDraggedRef.current && Math.abs(dy) > 4) {
      sideHasDraggedRef.current = true;
      setIsSideDragging(true);
      try {
        sideNavRef.current.setPointerCapture(e.pointerId);
      } catch {}
    }
    if (!sideHasDraggedRef.current) return;

    const items = sideItemsRectsRef.current;
    if (!items.length) return;
    const firstTop = items[0].top;
    const last = items[items.length - 1];
    const lastBottom = last.top + last.height;

    const pointerYInNav = e.clientY - sideNavTopRef.current + sideNavRef.current.scrollTop;
    let closest = items[0];
    let minDist = Infinity;
    for (const item of items) {
      const d = Math.abs(pointerYInNav - item.center);
      if (d < minDist) {
        minDist = d;
        closest = item;
      }
    }

    const rawTop = pointerYInNav - sideGrabOffsetYRef.current;
    const clampedTop = Math.max(firstTop, Math.min(lastBottom - closest.height, rawTop));
    setSideDragGlider({ top: clampedTop, height: closest.height });

    if (closest.tab !== sidePreviewRef.current) {
      sidePreviewRef.current = closest.tab;
      setSidePreviewTab(closest.tab);
      haptics.selection();
    }
  };

  const handleSidePointerUp = (e: React.PointerEvent<HTMLElement>) => {
    if (!sidePointerDownRef.current) return;
    sidePointerDownRef.current = false;
    if (sideNavRef.current && sideHasDraggedRef.current) {
      try {
        sideNavRef.current.releasePointerCapture(e.pointerId);
      } catch {}
    }

    const didDrag = sideHasDraggedRef.current;
    const targetTab = sidePreviewRef.current;
    setIsSideDragging(false);
    setSideDragGlider(null);
    setSidePreviewTab(null);

    if (didDrag && targetTab) {
      sideSuppressClickRef.current = true;
      window.setTimeout(() => {
        sideSuppressClickRef.current = false;
      }, 150);
      haptics.light();
      setActiveTab(targetTab);
    }
  };

  // Fetch real traffic telemetry when authenticated and range changes, polling every 20s
  React.useEffect(() => {
    if (!isAuthenticated) return;
    loadTrafficData(trafficRange);
    const timer = setInterval(() => {
      loadTrafficData(trafficRange);
    }, 20000);
    return () => clearInterval(timer);
  }, [isAuthenticated, trafficRange, loadTrafficData]);

  // Global Keyboard Shortcut: Ctrl+K or Cmd+K to focus inline search
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen(true);
        setTimeout(() => searchInputRef.current?.focus(), 0);
      } else if (e.key === "Escape") {
        setIsSearchOpen(false);
        setIsMobileMenuOpen(false);
        searchInputRef.current?.blur();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Live AJAX Search across CMS & synchronized registrations/inquiries
  React.useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      setIsSearchingAjax(false);
      return;
    }
    let cancelled = false;
    setIsSearchingAjax(true);
    const timer = setTimeout(async () => {
      try {
        const localResults = performAdminAISearch(
          trimmed,
          {
            tournaments: cms.tournaments,
            circuitTournaments: cms.circuitTournaments,
            notices: cms.notices,
            registrations: cms.registrations,
            leadership: cms.leadership,
            resources: cms.resources,
            inquiries: cms.inquiries,
            users: cms.users,
          },
          "all"
        );
        if (!cancelled) {
          setSearchResults(localResults.slice(0, 10));
        }
      } finally {
        if (!cancelled) setIsSearchingAjax(false);
      }
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, cms]);

  // Clear bulk selection whenever active tab or filters change
  React.useEffect(() => {
    setSelectedRegIds([]);
    setSelectedInquiryIds([]);
    setSelectedFieldIds([]);
  }, [activeTab]);

  // Role-Based Privilege & Visibility Enforcement
  const isSuperAdmin = cms.currentUser.role === "Super Admin";

  const canAccess = (module: CMSModulePermission): boolean => {
    return canUserAccessModule(cms.currentUser, module);
  };

  // Strictly redirect if activeTab is not permitted for the logged-in administrator
  React.useEffect(() => {
    if (activeTab === "audit" && !isSuperAdmin) {
      setActiveTab("dashboard");
      return;
    }
    const effectivePerm = activeTab === "agents" ? "settings" : activeTab;
    if (activeTab !== "trash" && activeTab !== "audit" && !canAccess(effectivePerm as CMSModulePermission)) {
      setActiveTab("dashboard");
    }
  }, [cms.currentUser, activeTab, isSuperAdmin]);

  // Search and Filter States
  const [regFilter, setRegFilter] = useState<"ALL" | RegistrationRecord["status"]>("ALL");
  const [regSearch, setRegSearch] = useState("");
  const [regTournamentFilter, setRegTournamentFilter] = useState("ALL");
  const [viewingReg, setViewingReg] = useState<RegistrationRecord | null>(null);

  // Inquiries Search & Filter States
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<"ALL" | "Unread" | "In Review" | "Resolved" | "Archived">("ALL");
  const [inquirySearch, setInquirySearch] = useState("");
  const [inquiryTypeFilter, setInquiryTypeFilter] = useState("ALL");
  const [viewingInquiry, setViewingInquiry] = useState<any | null>(null);

  // Notices Search & Filter States
  const [noticeSearch, setNoticeSearch] = useState("");
  const [noticeCategoryFilter, setNoticeCategoryFilter] = useState("ALL");

  // Tournaments Search & Filter States
  const [tournamentSearch, setTournamentSearch] = useState("");
  const [tournamentStatusFilter, setTournamentStatusFilter] = useState("ALL");

  // External Tournaments (Circuit) Search & Filter States
  const [circuitSearch, setCircuitSearch] = useState("");
  const [circuitStatusFilter, setCircuitStatusFilter] = useState("ALL");

  // Resources Search & Filter States
  const [resourceSearch, setResourceSearch] = useState("");
  const [resourceCategoryFilter, setResourceCategoryFilter] = useState("ALL");

  // Leadership Search & Filter States
  const [leadershipSearch, setLeadershipSearch] = useState("");
  const [leadershipTenureFilter, setLeadershipTenureFilter] = useState("ALL");
  const [userSearch, setUserSearch] = useState("");

  // Profile Modal State
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [profileFormData, setProfileFormData] = useState({
    name: cms.currentUser.name,
    email: cms.currentUser.email,
    designation: cms.currentUser.designation,
    avatarUrl: cms.currentUser.avatarUrl || "",
    newPassword: "",
  });

  // User Management Modal State
  const [isUserModalOpen, setIsUserModalOpen] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [userFormData, setUserFormData] = useState<Omit<AdminUser, "id" | "createdAt"> & { password?: string }>({
    name: "",
    username: "",
    email: "",
    role: "Tournament Director",
    designation: "Executive Officer",
    status: "Active",
    lastLogin: "Never",
    avatarUrl: "",
    password: "",
    permissions: DEFAULT_ROLE_PERMISSIONS["Tournament Director"],
  });

  // Form Field Customizer Modal State
  const [isFieldModalOpen, setIsFieldModalOpen] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [fieldFormData, setFieldFormData] = useState<Omit<FormFieldConfig, "id">>({
    name: "",
    label: "",
    type: "text",
    required: true,
    placeholder: "",
    options: [],
    formType: "pre_registration",
    order: cms.formFields.length + 1,
    enabled: true,
    helpText: "",
  });
  const [fieldOptionsText, setFieldOptionsText] = useState("");

  // Notice Modal State
  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeFormData, setNoticeFormData] = useState<Omit<NoticeItem, "id">>({
    title: "",
    category: "Circular",
    date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    summary: "",
    fileUrl: "",
  });

  // Tournament Modal State
  const [isTournamentModalOpen, setIsTournamentModalOpen] = useState(false);
  const [editingTournamentId, setEditingTournamentId] = useState<string | null>(null);
  const [tournamentFormData, setTournamentFormData] = useState<Omit<TournamentItem, "id">>({
    title: "",
    organizer: "Bangladesh Debaters Society",
    locationType: "Offline",
    city: "Dhaka",
    venue: "Dhaka University Campus",
    venueMapUrl: "",
    isLocationTba: false,
    category: "Open",
    categories: ["Open"],
    format: "AP",
    customFormat: "",
    startDate: "",
    endDate: "",
    dates: "",
    teamFee: "BDT 2,500 / Team",
    isFeeTba: false,
    slotsFilled: 0,
    totalSlots: 64,
    isSlotsTba: false,
    facebookEventUrl: "",
    isFacebookUrlTba: false,
    preRegUrl: "",
    isPreRegTba: false,
    imageUrl: "",
    status: "Pre-Registration Open",
    isSignature: false,
    description: "",
  });

  // Circuit Modal State
  const [isCircuitModalOpen, setIsCircuitModalOpen] = useState(false);
  const [editingCircuitId, setEditingCircuitId] = useState<string | null>(null);
  const [circuitFormData, setCircuitFormData] = useState<Omit<CircuitTournamentItem, "id">>({
    title: "",
    organizer: "",
    locationType: "Offline",
    city: "Dhaka",
    venue: "",
    venueMapUrl: "",
    isLocationTba: false,
    category: "Open",
    categories: ["Open"],
    format: "AP",
    customFormat: "",
    startDate: "",
    endDate: "",
    dates: "",
    teamFee: "BDT 2,000 / Team",
    isFeeTba: false,
    slotsFilled: 0,
    totalSlots: 32,
    isSlotsTba: false,
    facebookEventUrl: "",
    isFacebookUrlTba: false,
    preRegUrl: "",
    isPreRegTba: false,
    imageUrl: "",
    description: "",
    status: "Verified",
  });

  // Leadership Modal State
  const [isLeaderModalOpen, setIsLeaderModalOpen] = useState(false);
  const [editingLeaderId, setEditingLeaderId] = useState<string | null>(null);
  const [leaderFormData, setLeaderFormData] = useState<Omit<LeadershipMember, "id">>({
    name: "",
    role: "",
    initials: "",
    institution: "",
    tenure: "2025–2026",
    bio: "",
  });

  // Resource Modal State
  const [isResourceModalOpen, setIsResourceModalOpen] = useState(false);
  const [editingResourceId, setEditingResourceId] = useState<string | null>(null);
  const [resourceFormData, setResourceFormData] = useState<Omit<ResourceItem, "id">>({
    title: "",
    category: "Debate Guidelines",
    format: "PDF",
    fileName: "",
    fileUrl: "",
    description: "",
    updatedAt: "2026",
  });

  const notify = React.useCallback((msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(""), 3000);
  }, []);

  // Load saved session / lockout state
  React.useEffect(() => {
    try {
      const savedAuth = localStorage.getItem("bds_cms_authenticated");
      if (savedAuth === "true") {
        // Only restore when the user opted into "Remember Me" AND the server
        // still holds a valid session cookie. Never trust localStorage alone.
        fetch("/api/cms", { credentials: "same-origin", cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => {
            if (j && j.canEdit) {
              setIsAuthenticated(true);
            } else {
              localStorage.removeItem("bds_cms_authenticated");
            }
          })
          .catch(() => localStorage.removeItem("bds_cms_authenticated"));
      }
      const savedLockout = localStorage.getItem("bds_cms_ip_lockout_until");
      if (savedLockout) {
        const lockoutTime = parseInt(savedLockout, 10);
        if (lockoutTime > Date.now()) {
          setIpLockoutUntil(lockoutTime);
        } else {
          localStorage.removeItem("bds_cms_ip_lockout_until");
          localStorage.removeItem("bds_cms_failed_attempts");
        }
      }
      const savedAttempts = localStorage.getItem("bds_cms_failed_attempts");
      if (savedAttempts) {
        setFailedAttempts(parseInt(savedAttempts, 10));
      }
    } catch (e) {
      console.warn("Storage check error:", e);
    }
  }, []);

  // IP Lockout interval ticker
  React.useEffect(() => {
    if (!ipLockoutUntil) {
      setLockoutRemainingSeconds(0);
      return;
    }

    const updateRemaining = () => {
      const remaining = Math.max(0, Math.ceil((ipLockoutUntil - Date.now()) / 1000));
      setLockoutRemainingSeconds(remaining);
      if (remaining <= 0) {
        setIpLockoutUntil(null);
        setFailedAttempts(0);
        localStorage.removeItem("bds_cms_ip_lockout_until");
        localStorage.removeItem("bds_cms_failed_attempts");
        setAuthNotice("IP lockout period has expired. You may attempt to sign in again.");
        setAuthError("");
      }
    };

    updateRemaining();
    const interval = setInterval(updateRemaining, 1000);
    return () => clearInterval(interval);
  }, [ipLockoutUntil]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setAuthSuccess("");

    if (ipLockoutUntil && ipLockoutUntil > Date.now()) {
      setAuthError(`SECURITY LOCKOUT: This IP (${CLIENT_IP}) is temporarily blocked. Please wait.`);
      setAuthShakeCount((c) => c + 1);
      return;
    }

    if (!usernameOrEmail.trim() || !loginPassword.trim()) {
      setAuthError("ERROR: Please enter both username/email and password.");
      setAuthShakeCount((c) => c + 1);
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await cms.verifyLogin(usernameOrEmail, loginPassword);

      if (result.success) {
        setFailedAttempts(0);
        localStorage.removeItem("bds_cms_failed_attempts");
        localStorage.removeItem("bds_cms_ip_lockout_until");
        if (rememberMe) {
          localStorage.setItem("bds_cms_authenticated", "true");
        }
        setAuthError("");
        setAuthSuccess("Authentication confirmed. Access granted to Executive CMS.");
        setIsUnlocking(true);
        setTimeout(() => {
          setIsAuthenticated(true);
          setIsUnlocking(false);
        }, 420);
      } else {
        if (result.isLocked) {
          const lockUntil = Date.now() + 15 * 60 * 1000;
          setIpLockoutUntil(lockUntil);
          localStorage.setItem("bds_cms_ip_lockout_until", lockUntil.toString());
        }
        setAuthError(result.error || "Invalid username, email, or password.");
        setAuthShakeCount((c) => c + 1);
      }
    } catch {
      setAuthError("Authentication service connection failed. Please try again.");
      setAuthShakeCount((c) => c + 1);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setAuthSuccess("");

    if (!resetIdentifier.trim()) {
      setAuthError("ERROR: Please enter your username or registered email address.");
      setAuthShakeCount((c) => c + 1);
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await secureFetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: resetIdentifier.trim(), action: "request" }),
      });
      const data = await res.json();

      if (data.success) {
        setAuthNotice(data.message || "If an executive account matches that identifier, a 6-digit verification code has been dispatched.");
        setAuthView("reset_password");
      } else {
        setAuthError(data.error || "Unable to process password reset request.");
        setAuthShakeCount((c) => c + 1);
      }
    } catch {
      setAuthError("Password reset service unavailable. Please try again later.");
      setAuthShakeCount((c) => c + 1);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");

    if (!inputResetCode.trim() || inputResetCode.trim().length !== 6) {
      setAuthError("ERROR: Please enter the 6-digit verification code.");
      setAuthShakeCount((c) => c + 1);
      return;
    }

    if (!newResetPassword || newResetPassword.length < 10) {
      setAuthError("ERROR: New password must be at least 10 characters long.");
      setAuthShakeCount((c) => c + 1);
      return;
    }

    if (newResetPassword !== confirmResetPassword) {
      setAuthError("ERROR: Passwords do not match. Please re-enter both password fields.");
      setAuthShakeCount((c) => c + 1);
      return;
    }

    setIsSubmitting(true);
    const res = await cms.resetPasswordByEmailOrUsername(
      resetIdentifier,
      newResetPassword,
      inputResetCode.trim()
    );
    setIsSubmitting(false);

    if (res.success) {
      setAuthSuccess("Your password has been reset successfully! You can now log in with your new credentials.");
      setAuthView("login");
      setLoginPassword(newResetPassword);
      setUsernameOrEmail(resetIdentifier);
      setInputResetCode("");
      setNewResetPassword("");
      setConfirmResetPassword("");
    } else {
      setAuthError(res.message || "Failed to update password.");
      setAuthShakeCount((c) => c + 1);
    }
  };

  const handleLogout = () => {
    secureFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setIsUnlocking(false);
    setIsAuthenticated(false);
    localStorage.removeItem("bds_cms_authenticated");
    setLoginPassword("");
    setAuthSuccess("You have been securely logged out from the BDS Executive CMS.");
  };

  // PROFILE HANDLER
  const handleAvatarUpload = async (file: File | null | undefined, target: "profile" | "user") => {
    if (!file) return;
    setIsUploadingAvatar(true);
    try {
      const res = await uploadWithLosslessCompression(file, "banners");
      const uploadedUrl = res.url;
      if (res.success && uploadedUrl) {
        if (target === "profile") {
          setProfileFormData((prev) => ({ ...prev, avatarUrl: uploadedUrl }));
        } else {
          setUserFormData((prev) => ({ ...prev, avatarUrl: uploadedUrl }));
        }
        notify("Profile picture uploaded.");
      } else {
        notify(res.error || "Could not upload profile picture.");
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    cms.updateCurrentUserProfile({
      name: profileFormData.name,
      email: profileFormData.email,
      designation: profileFormData.designation,
      avatarUrl: profileFormData.avatarUrl || "",
      ...(profileFormData.newPassword ? { password: profileFormData.newPassword } : {}),
    });
    notify("Profile and security credentials updated!");
    setIsProfileModalOpen(false);
  };

  // USER HANDLERS
  const openUserModal = (u?: AdminUser) => {
    // Access Control: Strictly Super Admin only
    if (!isSuperAdmin) {
      alert("Access Denied: Only Super Administrators can create or modify admin accounts and access permissions.");
      return;
    }

    if (u) {
      setEditingUserId(u.id);
      setUserFormData({
        name: u.name,
        username: u.username || u.email.split("@")[0],
        email: u.email,
        role: u.role,
        designation: u.designation,
        status: u.status,
        lastLogin: u.lastLogin,
        avatarUrl: u.avatarUrl || "",
        password: "",
        permissions: u.permissions && u.permissions.length > 0 ? u.permissions : DEFAULT_ROLE_PERMISSIONS[u.role] || [],
      });
    } else {
      setEditingUserId(null);
      setUserFormData({
        name: "",
        username: "",
        email: "",
        role: "Tournament Director",
        designation: "Executive Officer",
        status: "Active",
        lastLogin: "Never",
        avatarUrl: "",
        password: "",
        permissions: DEFAULT_ROLE_PERMISSIONS["Tournament Director"],
      });
    }
    setIsUserModalOpen(true);
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    if (!userFormData.name || !userFormData.email) return;

    const usernameVal =
      userFormData.username ||
      userFormData.email.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "");

    const assignedPermissions =
      userFormData.role === "Super Admin"
        ? DEFAULT_ROLE_PERMISSIONS["Super Admin"]
        : userFormData.permissions && userFormData.permissions.length > 0
        ? userFormData.permissions
        : DEFAULT_ROLE_PERMISSIONS[userFormData.role];

    const payload = {
      ...userFormData,
      username: usernameVal,
      permissions: assignedPermissions,
    };

    if (editingUserId) {
      cms.updateUser(editingUserId, payload);
      cms.addSecurityLog({
        event: "USER_CREATED",
        ipAddress: CLIENT_IP,
        targetUser: userFormData.email,
        status: "INFO",
        details: `Administrator account "${userFormData.name}" updated with role ${userFormData.role} (${assignedPermissions.length} modules granted).`,
      });
      notify("User permissions updated!");
    } else {
      cms.addUser(payload);
      cms.addSecurityLog({
        event: "USER_CREATED",
        ipAddress: CLIENT_IP,
        targetUser: userFormData.email,
        status: "SECURE",
        details: `New administrator account created for "${userFormData.name}" (${userFormData.email}) with ${assignedPermissions.length} accessible modules.`,
      });
      notify("New administrator created!");
    }
    setIsUserModalOpen(false);
  };

  // FORM BUILDER HANDLERS
  const openFieldModal = (f?: FormFieldConfig) => {
    if (f) {
      setEditingFieldId(f.id);
      setFieldFormData({
        name: f.name,
        label: f.label,
        type: f.type,
        required: f.required,
        placeholder: f.placeholder || "",
        options: f.options || [],
        formType: f.formType,
        order: f.order,
        enabled: f.enabled,
        helpText: f.helpText || "",
      });
      setFieldOptionsText((f.options || []).join(", "));
    } else {
      setEditingFieldId(null);
      setFieldFormData({
        name: "",
        label: "",
        type: "text",
        required: true,
        placeholder: "",
        options: [],
        formType: "pre_registration",
        order: cms.formFields.length + 1,
        enabled: true,
        helpText: "",
      });
      setFieldOptionsText("");
    }
    setIsFieldModalOpen(true);
  };

  const handleSaveField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldFormData.label) return;

    const options = fieldOptionsText
      ? fieldOptionsText.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    const fieldName =
      fieldFormData.name ||
      fieldFormData.label
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "_")
        .slice(0, 24);

    if (editingFieldId) {
      cms.updateFormField(editingFieldId, { ...fieldFormData, name: fieldName, options });
      notify("Form question updated!");
    } else {
      cms.addFormField({ ...fieldFormData, name: fieldName, options });
      notify("New question added to registration form!");
    }
    setIsFieldModalOpen(false);
  };

  // NOTICES HANDLERS
  const openNoticeModal = (item?: NoticeItem) => {
    if (item) {
      setEditingNoticeId(item.id);
      setNoticeFormData({
        title: item.title,
        category: item.category,
        date: item.date,
        summary: item.summary,
        fileUrl: item.fileUrl || "",
      });
    } else {
      setEditingNoticeId(null);
      setNoticeFormData({
        title: "",
        category: "Circular",
        date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
        summary: "",
        fileUrl: "",
      });
    }
    setIsNoticeModalOpen(true);
  };

  const handleSaveNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeFormData.title) return;

    if (editingNoticeId) {
      cms.updateNotice(editingNoticeId, noticeFormData);
      notify("Notice updated!");
    } else {
      cms.addNotice(noticeFormData);
      notify("Circular published live!");
    }
    setIsNoticeModalOpen(false);
  };

  // TOURNAMENT HANDLERS
  const openTournamentModal = (item?: TournamentItem) => {
    if (item) {
      setEditingTournamentId(item.id);
      const cats = getTournamentCategories(item);
      const isCustomFormat = !TOURNAMENT_FORMATS.includes(item.format as any);
      const isFeeTba = item.teamFee?.trim().toUpperCase() === "TBA" || Boolean(item.isFeeTba);
      const isSlotsTba = item.totalSlots === "TBA" || Boolean(item.isSlotsTba);
      const isFbTba = item.facebookEventUrl?.trim().toUpperCase() === "TBA" || Boolean(item.isFacebookUrlTba);
      const isPreTba = item.preRegUrl?.trim().toUpperCase() === "TBA" || Boolean(item.isPreRegTba);
      const isLocTba = item.locationType === "TBA" || item.city === "TBA" || Boolean(item.isLocationTba);
      const parsedFee = parseFeeString(item.teamFee);
      setTournamentFormData({
        title: item.title,
        organizer: item.organizer || "Bangladesh Debaters Society",
        locationType: item.locationType || (item.city?.toLowerCase().includes("online") ? "Online" : isLocTba ? "TBA" : "Offline"),
        city: item.city || "Dhaka",
        venue: item.venue || "",
        venueMapUrl: item.venueMapUrl || "",
        isLocationTba: isLocTba,
        category: cats.join(", "),
        categories: cats,
        format: isCustomFormat ? "Custom" : (item.format || "AP"),
        customFormat: isCustomFormat ? item.format : "",
        startDate: item.startDate || "",
        endDate: item.endDate || "",
        dates: item.dates || "",
        teamFee: isFeeTba ? "TBA" : (item.teamFee || "BDT 2,500 / Team"),
        feeAmount: parsedFee.amount,
        feeCurrency: parsedFee.currency,
        feeNote: parsedFee.note,
        isFeeTba,
        slotsFilled: item.slotsFilled || 0,
        totalSlots: isSlotsTba ? "TBA" : (item.totalSlots || 64),
        isSlotsTba,
        facebookEventUrl: isFbTba ? "TBA" : (item.facebookEventUrl || ""),
        isFacebookUrlTba: isFbTba,
        preRegUrl: isPreTba ? "TBA" : (item.preRegUrl || ""),
        isPreRegTba: isPreTba,
        imageUrl: item.imageUrl || "",
        status: item.status,
        isSignature: Boolean(item.isSignature),
        description: item.description || "",
      });
    } else {
      setEditingTournamentId(null);
      setTournamentFormData({
        title: "",
        organizer: "Bangladesh Debaters Society",
        locationType: "Offline",
        city: "Dhaka",
        venue: "Dhaka University Campus",
        venueMapUrl: "",
        isLocationTba: false,
        category: "Open",
        categories: ["Open"],
        format: "AP",
        customFormat: "",
        startDate: "",
        endDate: "",
        dates: "",
        teamFee: "BDT 2,500 / Team",
        feeAmount: 2500,
        feeCurrency: "BDT",
        feeNote: "/ Team",
        isFeeTba: false,
        slotsFilled: 0,
        totalSlots: 64,
        isSlotsTba: false,
        facebookEventUrl: "",
        isFacebookUrlTba: false,
        preRegUrl: "",
        isPreRegTba: false,
        imageUrl: "",
        status: "Pre-Registration Open",
        isSignature: false,
        description: "",
      });
    }
    setIsTournamentModalOpen(true);
  };

  const handleSaveTournament = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tournamentFormData.title) return;

    const finalFormat =
      tournamentFormData.format === "Custom" && tournamentFormData.customFormat
        ? tournamentFormData.customFormat
        : tournamentFormData.format;
    const computedDates =
      tournamentFormData.startDate || tournamentFormData.endDate
        ? formatDateRange(tournamentFormData.startDate, tournamentFormData.endDate)
        : tournamentFormData.dates;

    const finalCity =
      tournamentFormData.locationType === "Online"
        ? "Online"
        : tournamentFormData.locationType === "TBA" || tournamentFormData.isLocationTba
        ? "TBA"
        : tournamentFormData.city || "Dhaka";

    const finalFee = formatFeeString(
      tournamentFormData.feeAmount,
      tournamentFormData.feeCurrency,
      tournamentFormData.feeNote,
      tournamentFormData.isFeeTba
    );

    const payload: Omit<TournamentItem, "id"> = {
      ...tournamentFormData,
      city: finalCity,
      format: finalFormat,
      dates: computedDates,
      teamFee: finalFee,
      feeAmount: tournamentFormData.feeAmount,
      feeCurrency: tournamentFormData.feeCurrency,
      feeNote: tournamentFormData.feeNote,
      totalSlots: tournamentFormData.isSlotsTba ? "TBA" : (Number(tournamentFormData.totalSlots) || 0),
      facebookEventUrl: tournamentFormData.isFacebookUrlTba ? "TBA" : tournamentFormData.facebookEventUrl,
      preRegUrl: tournamentFormData.isPreRegTba ? "TBA" : tournamentFormData.preRegUrl,
      isPreRegTba: tournamentFormData.isPreRegTba,
    };

    if (editingTournamentId) {
      cms.updateTournament(editingTournamentId, payload);
      notify("BDS tournament updated!");
    } else {
      cms.addTournament(payload);
      notify("BDS tournament created!");
    }
    setIsTournamentModalOpen(false);
  };

  // CIRCUIT HANDLERS
  const openCircuitModal = (item?: CircuitTournamentItem) => {
    if (item) {
      setEditingCircuitId(item.id);
      const cats = getTournamentCategories(item);
      const isCustomFormat = !TOURNAMENT_FORMATS.includes(item.format as any);
      const isFeeTba = item.teamFee?.trim().toUpperCase() === "TBA" || Boolean(item.isFeeTba);
      const isSlotsTba = item.totalSlots === "TBA" || Boolean(item.isSlotsTba);
      const isFbTba = item.facebookEventUrl?.trim().toUpperCase() === "TBA" || Boolean(item.isFacebookUrlTba);
      const isPreTba = item.preRegUrl?.trim().toUpperCase() === "TBA" || Boolean(item.isPreRegTba);
      const isLocTba = item.locationType === "TBA" || item.city === "TBA" || Boolean(item.isLocationTba);
      const parsedFee = parseFeeString(item.teamFee);
      setCircuitFormData({
        title: item.title,
        organizer: item.organizer || "",
        locationType: item.locationType || (item.city?.toLowerCase().includes("online") ? "Online" : isLocTba ? "TBA" : "Offline"),
        city: item.city || "Dhaka",
        venue: item.venue || "",
        venueMapUrl: item.venueMapUrl || "",
        isLocationTba: isLocTba,
        category: cats.join(", "),
        categories: cats,
        format: isCustomFormat ? "Custom" : (item.format || "AP"),
        customFormat: isCustomFormat ? item.format : "",
        startDate: item.startDate || "",
        endDate: item.endDate || "",
        dates: item.dates || "",
        teamFee: isFeeTba ? "TBA" : (item.teamFee || "BDT 2,000 / Team"),
        feeAmount: parsedFee.amount,
        feeCurrency: parsedFee.currency,
        feeNote: parsedFee.note,
        isFeeTba,
        slotsFilled: item.slotsFilled || 0,
        totalSlots: isSlotsTba ? "TBA" : (item.totalSlots || 32),
        isSlotsTba,
        facebookEventUrl: isFbTba ? "TBA" : (item.facebookEventUrl || ""),
        isFacebookUrlTba: isFbTba,
        preRegUrl: isPreTba ? "TBA" : (item.preRegUrl || ""),
        isPreRegTba: isPreTba,
        imageUrl: item.imageUrl || "",
        description: item.description || "",
        status: item.status,
      });
    } else {
      setEditingCircuitId(null);
      setCircuitFormData({
        title: "",
        organizer: "",
        locationType: "Offline",
        city: "Dhaka",
        venue: "",
        venueMapUrl: "",
        isLocationTba: false,
        category: "Open",
        categories: ["Open"],
        format: "AP",
        customFormat: "",
        startDate: "",
        endDate: "",
        dates: "",
        teamFee: "BDT 2,000 / Team",
        feeAmount: 2000,
        feeCurrency: "BDT",
        feeNote: "/ Team",
        isFeeTba: false,
        slotsFilled: 0,
        totalSlots: 32,
        isSlotsTba: false,
        facebookEventUrl: "",
        isFacebookUrlTba: false,
        preRegUrl: "",
        isPreRegTba: false,
        imageUrl: "",
        description: "",
        status: "Verified",
      });
    }
    setIsCircuitModalOpen(true);
  };

  const handleSaveCircuit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!circuitFormData.title) return;

    const finalFormat =
      circuitFormData.format === "Custom" && circuitFormData.customFormat
        ? circuitFormData.customFormat
        : circuitFormData.format;
    const computedDates =
      circuitFormData.startDate || circuitFormData.endDate
        ? formatDateRange(circuitFormData.startDate, circuitFormData.endDate)
        : circuitFormData.dates;

    const finalCity =
      circuitFormData.locationType === "Online"
        ? "Online"
        : circuitFormData.locationType === "TBA" || circuitFormData.isLocationTba
        ? "TBA"
        : circuitFormData.city || "Dhaka";

    const finalFee = formatFeeString(
      circuitFormData.feeAmount,
      circuitFormData.feeCurrency,
      circuitFormData.feeNote,
      circuitFormData.isFeeTba
    );

    const hasEventLink = Boolean(
      circuitFormData.facebookEventUrl &&
      !circuitFormData.isFacebookUrlTba &&
      circuitFormData.facebookEventUrl.trim() !== "" &&
      circuitFormData.facebookEventUrl.trim().toUpperCase() !== "TBA"
    );
    const effectiveStatus: "Verified" | "Event Not Launched" = hasEventLink ? "Verified" : "Event Not Launched";

    const payload: Omit<CircuitTournamentItem, "id"> = {
      ...circuitFormData,
      city: finalCity,
      format: finalFormat,
      dates: computedDates,
      teamFee: finalFee,
      feeAmount: circuitFormData.feeAmount,
      feeCurrency: circuitFormData.feeCurrency,
      feeNote: circuitFormData.feeNote,
      totalSlots: circuitFormData.isSlotsTba ? "TBA" : (Number(circuitFormData.totalSlots) || 0),
      facebookEventUrl: circuitFormData.isFacebookUrlTba ? "TBA" : circuitFormData.facebookEventUrl,
      preRegUrl: circuitFormData.isPreRegTba ? "TBA" : circuitFormData.preRegUrl,
      status: effectiveStatus,
    };

    if (editingCircuitId) {
      cms.updateCircuitTournament(editingCircuitId, payload);
      notify("External tournament updated!");
    } else {
      cms.addCircuitTournament(payload);
      notify("External tournament created!");
    }
    setIsCircuitModalOpen(false);
  };

  // LEADERSHIP HANDLERS
  const openLeaderModal = (item?: LeadershipMember) => {
    if (item) {
      setEditingLeaderId(item.id);
      setLeaderFormData({
        name: item.name,
        role: item.role,
        initials: item.initials,
        institution: item.institution,
        tenure: item.tenure,
        bio: item.bio,
      });
    } else {
      setEditingLeaderId(null);
      setLeaderFormData({
        name: "",
        role: "",
        initials: "",
        institution: "",
        tenure: "2025–2026",
        bio: "",
      });
    }
    setIsLeaderModalOpen(true);
  };

  const handleSaveLeader = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leaderFormData.name) return;
    if (editingLeaderId) {
      cms.updateLeadership(editingLeaderId, leaderFormData);
      notify("Leadership profile updated!");
    } else {
      cms.addLeadership(leaderFormData);
      notify("Executive member added!");
    }
    setIsLeaderModalOpen(false);
  };

  // RESOURCE HANDLERS
  const openResourceModal = (item?: ResourceItem) => {
    if (item) {
      setEditingResourceId(item.id);
      setResourceFormData({
        title: item.title,
        category: item.category,
        format: item.format,
        fileName: item.fileName || "",
        fileUrl: item.fileUrl,
        description: item.description,
        updatedAt: item.updatedAt,
      });
    } else {
      setEditingResourceId(null);
      setResourceFormData({
        title: "",
        category: "Debate Guidelines",
        format: "PDF",
        fileName: "",
        fileUrl: "",
        description: "",
        updatedAt: "2026",
      });
    }
    setIsResourceModalOpen(true);
  };

  const handleSaveResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resourceFormData.title) return;
    if (editingResourceId) {
      cms.updateResource(editingResourceId, resourceFormData);
      notify("Resource updated!");
    } else {
      cms.addResource(resourceFormData);
      notify("Resource published!");
    }
    setIsResourceModalOpen(false);
  };

  // CSV EXPORT
  const exportCSV = () => {
    if (cms.registrations.length === 0) return;
    const headers = [
      "Reference Code",
      "Tournament",
      "Team Name",
      "Institution",
      "Division",
      "Team Leader",
      "Email",
      "Phone",
      "Speaker 2",
      "Speaker 3",
      "Adjudicator",
      "Custom Answers",
      "Status",
      "Created At",
    ];
    const rows = cms.registrations.map((r) => {
      const customStr = r.custom_answers
        ? Object.entries(r.custom_answers)
            .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : String(v ?? "")}`)
            .join(" | ")
        : "";
      const esc = (s?: string) => `"${String(s || "").replace(/"/g, '""')}"`;
      return [
        esc(r.reference_code),
        esc(r.tournament_title || "BDS Invitationals 2026"),
        esc(r.team_name),
        esc(r.institution),
        esc(r.division),
        esc(r.team_leader_name),
        esc(r.leader_email),
        esc(r.leader_phone),
        esc(r.speaker_2_name),
        esc(r.speaker_3_name),
        esc(r.adjudicator_name || "N/A"),
        esc(customStr),
        esc(r.status),
        esc(r.created_at),
      ];
    });

    const csvText = "\uFEFF" + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `bds_registrations_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // DATABASE SNAPSHOT & RECOVERY
  const handleExportSnapshot = () => {
    const snapshot = {
      system: "BDS Executive Enterprise CMS",
      version: "2.5-enterprise",
      exportedAt: new Date().toISOString(),
      cluster: isSupabaseConfigured ? "PostgreSQL Distributed Live" : "Enterprise Synchronized Buffer",
      brand: cms.brand,
      tournaments: cms.tournaments,
      circuitTournaments: cms.circuitTournaments,
      notices: cms.notices,
      leadership: cms.leadership,
      resources: cms.resources,
      contact: cms.contact,
      socials: cms.socials,
      formFields: cms.formFields,
      securityLogs: cms.securityLogs,
    };
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `bds_enterprise_db_snapshot_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    cms.addSecurityLog({
      event: "USER_CREATED",
      ipAddress: CLIENT_IP,
      targetUser: cms.currentUser.email,
      status: "INFO",
      details: "Full enterprise database snapshot exported by administrator.",
    });
    notify("Enterprise database snapshot exported successfully!");
  };

  const handleImportSnapshot = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (data.system && (data.tournaments || data.brand)) {
          if (confirm(`Restore enterprise database from "${file.name}"? Current configurations will be updated and synchronized.`)) {
            if (data.brand) cms.updateBrand(data.brand);
            if (data.contact) cms.updateContact(data.contact);
            if (data.socials) cms.updateSocials(data.socials);
            cms.addSecurityLog({
              event: "USER_CREATED",
              ipAddress: CLIENT_IP,
              targetUser: cms.currentUser.email,
              status: "SECURE",
              details: `Enterprise database restored from snapshot "${file.name}".`,
            });
            notify("Enterprise database restored and synchronized!");
          }
        } else {
          alert("Invalid snapshot file. Missing required BDS enterprise tags.");
        }
      } catch {
        alert("Failed to parse database snapshot JSON file.");
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  // LOGIN SCREEN
  // WORDPRESS-STYLE EXECUTIVE CMS LOGIN & SECURITY AUTH WORKFLOW
  if (!isAuthenticated) {
    return (
      <AdminLoginVault
        authView={authView}
        setAuthView={setAuthView}
        usernameOrEmail={usernameOrEmail}
        setUsernameOrEmail={setUsernameOrEmail}
        loginPassword={loginPassword}
        setLoginPassword={setLoginPassword}
        rememberMe={rememberMe}
        setRememberMe={setRememberMe}
        showPassword={showPassword}
        setShowPassword={setShowPassword}
        authError={authError}
        setAuthError={setAuthError}
        authNotice={authNotice}
        setAuthNotice={setAuthNotice}
        authSuccess={authSuccess}
        isSubmitting={isSubmitting}
        isUnlocking={isUnlocking}
        authShakeCount={authShakeCount}
        clientIp={CLIENT_IP}
        ipLockoutUntil={ipLockoutUntil}
        setIpLockoutUntil={setIpLockoutUntil}
        lockoutRemainingSeconds={lockoutRemainingSeconds}
        resetIdentifier={resetIdentifier}
        setResetIdentifier={setResetIdentifier}
        inputResetCode={inputResetCode}
        setInputResetCode={setInputResetCode}
        newResetPassword={newResetPassword}
        setNewResetPassword={setNewResetPassword}
        confirmResetPassword={confirmResetPassword}
        setConfirmResetPassword={setConfirmResetPassword}
        showResetPassword={showResetPassword}
        setShowResetPassword={setShowResetPassword}
        isEmailModalOpen={isEmailModalOpen}
        setIsEmailModalOpen={setIsEmailModalOpen}
        dispatchedEmail={dispatchedEmail}
        onLogin={handleLogin}
        onRequestPasswordReset={handleRequestPasswordReset}
        onCompletePasswordReset={handleCompletePasswordReset}
      />
    );
  }

  // DEDICATED FULL-SCREEN CMS WORKSPACE (ZERO PUBLIC FOOTER)
  const pendingRegistrationsCount = cms.registrations.filter((r) => r.status === "Pending Verification").length;
  const pendingCircuitCount = cms.circuitTournaments.filter((c) => c.status === "Pending Review").length;
  const unreadInquiriesCount = (cms.inquiries || []).filter((i) => !i.status || i.status === "Unread").length;

  const navGroups: {
    label: string;
    items: { id: CMSTab; label: string; icon: React.ComponentType<{ className?: string }>; show: boolean; badge?: number; alert?: boolean }[];
  }[] = [
    {
      label: "",
      items: [
        { id: "dashboard", label: "Dashboard", icon: LayoutGrid, show: canAccess("dashboard") },
        { id: "traffic", label: "Traffic Analytics", icon: BarChart3, show: canAccess("traffic") },
      ],
    },
    {
      label: "Content",
      items: [
        { id: "tournaments", label: "BDS Tournaments", icon: Trophy, show: canAccess("tournaments"), badge: cms.tournaments.length },
        { id: "circuit", label: "External Tournaments", icon: Globe2, show: canAccess("circuit"), badge: pendingCircuitCount, alert: true },
        { id: "notices", label: "Notices & Circulars", icon: Newspaper, show: canAccess("notices"), badge: cms.notices.length },
        { id: "resources", label: "Resources", icon: FolderKanban, show: canAccess("resources") },
        { id: "leadership", label: "Leadership Tenures", icon: UsersRound, show: canAccess("leadership") },
      ],
    },
    {
      label: "Submissions",
      items: [
        { id: "registrations", label: "Pre-Registrations", icon: ClipboardList, show: canAccess("registrations"), badge: pendingRegistrationsCount, alert: true },
        { id: "inquiries", label: "Public Inquiries", icon: MessageSquareMore, show: canAccess("inquiries"), badge: unreadInquiriesCount, alert: true },
      ],
    },
    {
      label: "Administration",
      items: [
        { id: "users", label: "Users", icon: ShieldCheck, show: isSuperAdmin },
        { id: "audit", label: "Change History", icon: History, show: isSuperAdmin },
        { id: "agents", label: "Agents & AI", icon: Sparkles, show: canAccess("settings") },
        { id: "trash", label: "Trash", icon: Trash2, show: true, badge: cms.trash.length },
        { id: "settings", label: "Settings", icon: SlidersHorizontal, show: canAccess("settings") },
      ],
    },
  ];

  const renderNav = (closeDrawer: boolean) => {
    const collapsed = !closeDrawer && isSidebarCollapsed;
    const gliderTop = !closeDrawer && isSideDragging && sideDragGlider ? sideDragGlider.top : sidebarGlider.top;
    const gliderHeight = !closeDrawer && isSideDragging && sideDragGlider ? sideDragGlider.height : sidebarGlider.height;
    return (
    <nav
      ref={!closeDrawer ? sideNavRef : undefined}
      onPointerDown={!closeDrawer ? handleSidePointerDown : undefined}
      onPointerMove={!closeDrawer ? handleSidePointerMove : undefined}
      onPointerUp={!closeDrawer ? handleSidePointerUp : undefined}
      onPointerCancel={!closeDrawer ? handleSidePointerUp : undefined}
      aria-label="Admin menu"
      className="wpa-nav-list"
    >
      {!closeDrawer && (
        <div
          aria-hidden="true"
          className={`wpa-side-glider ${isSideDragging ? "is-dragging" : sidebarGlider.morphing ? "is-morphing" : ""}`}
          style={{
            transform: `translate3d(0, ${gliderTop}px, 0) ${
              isSideDragging
                ? "scaleY(1.06) scaleX(0.98)"
                : sidebarGlider.morphing
                ? "scaleY(1.16) scaleX(0.93)"
                : "scaleY(1) scaleX(1)"
            }`,
            height: `${gliderHeight}px`,
            opacity: sidebarGlider.opacity,
          }}
        />
      )}
      {navGroups.map((group, gi) => {
        const items = group.items.filter((i) => i.show);
        if (items.length === 0) return null;
        return (
          <div key={gi} className="wpa-group">
            {group.label && <div className="wpa-group-label">{group.label}</div>}
            {items.map((item) => {
              const Icon = item.icon;
              const showBadge = item.badge !== undefined && (item.alert ? item.badge > 0 : item.badge > 0 || item.id !== "trash");
              const isDragTarget = !closeDrawer && isSideDragging && sidePreviewTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-nav-tab={item.id}
                  onClick={(e) => {
                    if (!closeDrawer && sideSuppressClickRef.current) {
                      e.preventDefault();
                      return;
                    }
                    setActiveTab(item.id);
                    if (closeDrawer) setIsMobileMenuOpen(false);
                  }}
                  title={collapsed ? item.label : undefined}
                  aria-current={activeTab === item.id ? "page" : undefined}
                  className={`wpa-nav ${activeTab === item.id ? "is-active" : ""} ${isDragTarget ? "is-drag-target" : ""}`}
                >
                  <span className="wpa-nav-main">
                    <Icon className="wpa-nav-icon" />
                    <span className="wpa-nav-label">{item.label}</span>
                  </span>
                  {collapsed && item.alert && (item.badge || 0) > 0 && (
                    <span className="wpa-nav-alert-dot" aria-hidden="true" />
                  )}
                  {showBadge && (
                    <span className={`wpa-badge ${item.alert ? "is-alert" : ""}`}>{item.badge}</span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
    );
  };

  const openProfile = () => {
    setProfileFormData({
      name: cms.currentUser.name,
      email: cms.currentUser.email,
      designation: cms.currentUser.designation,
      avatarUrl: cms.currentUser.avatarUrl || "",
      newPassword: "",
    });
    setIsProfileModalOpen(true);
  };

  const userInitials =
    (cms.currentUser.name || "A")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "A";

  return (
    <div id="bds-admin-portal" className="wpa">
      {/* Ambient Liquid-Glass Canvas Glows & Film Grain */}
      <div aria-hidden="true" className="wpa-ambient">
        <div className="wpa-ambient-glow-1" />
        <div className="wpa-ambient-glow-2" />
        <div className="absolute inset-0 bg-grainy-noise opacity-25 dark:opacity-15" />
      </div>

      {/* Liquid-Glass Floating Pill Admin Header (Matches PC Frontend Header) */}
      <header ref={headerRef} className={`wpa-bar duds-pill-nav ${isSearchOpen ? "!z-[85]" : ""}`}>
        <div aria-hidden="true" className="dock-shader-rim">
          <span className="dock-shader-rotor" />
        </div>
        <div aria-hidden="true" className="apple-glass-grain absolute inset-0 bg-grainy-noise rounded-full pointer-events-none" />
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="wpa-burger"
          aria-label="Toggle menu"
          aria-expanded={isMobileMenuOpen}
        >
          <span /><span /><span />
        </button>
        <Link
          href="/"
          target="_blank"
          className="group flex items-center gap-2 px-1.5 py-1 rounded-xl hover:bg-[var(--wp-surface-hover)] transition shrink-0"
          title="Visit public website"
        >
          <BDSBrandLogo className="h-9 sm:h-10 w-auto aspect-[565/728] shrink-0" size={72} priority />
          <span className="wpa-bar-item wpa-hide-sm wpa-icon-shader !h-8 !px-2 text-xs transition-all duration-200">
            <ExternalLink className="w-3.5 h-3.5 opacity-80 relative z-[2] shrink-0" />
            <span className="relative z-[2] inline-block overflow-hidden whitespace-nowrap max-w-0 opacity-0 group-hover:max-w-[78px] group-hover:opacity-100 group-hover:ml-1.5 transition-all duration-200">
              Visit Site
            </span>
          </span>
        </Link>
        <div ref={searchBoxRef} className="wpa-search-wrap">
          {!isSearchOpen && !searchQuery.trim() ? (
            <button
              type="button"
              onClick={() => {
                setIsSearchOpen(true);
                setTimeout(() => searchInputRef.current?.focus(), 60);
              }}
              aria-label="Search admin"
              title="Search admin"
              className="wpa-search-trigger wpa-icon-shader"
            >
              <Search className="w-4 h-4 relative z-[2]" strokeWidth={1.9} />
            </button>
          ) : (
            <div className="wpa-search-box">
              <div aria-hidden="true" className="dock-shader-rim">
                <span className="dock-shader-rotor" />
              </div>
              <Search className="w-3.5 h-3.5 opacity-75 shrink-0 relative z-[2]" strokeWidth={1.75} />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                onFocus={() => setIsSearchOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setIsSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchResults.length > 0) {
                    setActiveTab(searchResults[0].targetTab as CMSTab);
                    setSearchQuery("");
                    setIsSearchOpen(false);
                  } else if (e.key === "Escape") {
                    setSearchQuery("");
                    setIsSearchOpen(false);
                    searchInputRef.current?.blur();
                  }
                }}
                aria-label="Search admin"
                className="wpa-search-input relative z-[2]"
              />
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setIsSearchOpen(false);
                }}
                aria-label="Close search"
                className="wpa-search-clear relative z-[2]"
              >
                <X className="w-3 h-3" strokeWidth={2} />
              </button>
            </div>
          )}
          {isSearchOpen && (
            <>
              <div
                className="wpa-search-backdrop"
                onClick={() => setIsSearchOpen(false)}
                aria-hidden="true"
              />
              <div className="wpa-search-dropdown" role="listbox">
                {searchQuery.trim() ? (
                  isSearchingAjax ? (
                    <div className="wpa-search-empty flex items-center justify-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 wpa-spin" />
                      <span>Searching...</span>
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="wpa-search-empty">No matching records found.</div>
                  ) : (
                    searchResults.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setActiveTab(item.targetTab as CMSTab);
                          setSearchQuery("");
                          setIsSearchOpen(false);
                          setIsMobileMenuOpen(false);
                        }}
                        className="wpa-search-item"
                      >
                        <span className="wpa-search-item-title">{item.title}</span>
                        <span className="wpa-search-item-meta">{item.categoryLabel}</span>
                      </button>
                    ))
                  )
                ) : (
                  (() => {
                    const liveQuickItems: { id: string; title: string; meta: string; tab: CMSTab }[] = [
                      ...cms.tournaments.slice(0, 2).map((t) => ({
                        id: `qt-${t.id}`,
                        title: t.title,
                        meta: "BDS Tournament",
                        tab: "tournaments" as CMSTab,
                      })),
                      ...cms.notices.slice(0, 2).map((n) => ({
                        id: `qn-${n.id}`,
                        title: n.title,
                        meta: "Notice",
                        tab: "notices" as CMSTab,
                      })),
                      ...cms.registrations.slice(0, 2).map((r) => ({
                        id: `qr-${r.id || r.reference_code}`,
                        title: `${r.team_name} · ${r.institution}`,
                        meta: "Pre-Registration",
                        tab: "registrations" as CMSTab,
                      })),
                      { id: "qs-regs", title: "Pre-Registrations & Rosters", meta: `${cms.registrations.length} teams`, tab: "registrations" },
                      { id: "qs-inq", title: "Public Inquiries", meta: `${(cms.inquiries || []).length} messages`, tab: "inquiries" },
                      { id: "qs-trash", title: "Trash & Recovery", meta: `${cms.trash.length} items`, tab: "trash" },
                    ];
                    return liveQuickItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setActiveTab(item.tab);
                          setSearchQuery("");
                          setIsSearchOpen(false);
                          setIsMobileMenuOpen(false);
                        }}
                        className="wpa-search-item"
                      >
                        <span className="wpa-search-item-title">{item.title}</span>
                        <span className="wpa-search-item-meta">{item.meta}</span>
                      </button>
                    ));
                  })()
                )}
              </div>
            </>
          )}
        </div>
        {cms.syncState !== "idle" && (
          <span className={`wpa-sync is-${cms.syncState}`} role="status">
            <span className="hidden sm:inline">
              {cms.syncState === "saving" ? "Publishing…" : cms.syncState === "saved" ? "Live" : cms.syncState === "unauthorized" ? "Not published · sign in again" : "Offline · will retry"}
            </span>
            <span className="sm:hidden">
              {cms.syncState === "saving" ? "Saving…" : cms.syncState === "saved" ? "Live" : cms.syncState === "unauthorized" ? "Expired" : "Offline"}
            </span>
          </span>
        )}
        <span className="wpa-spacer" />
        <button
          type="button"
          onClick={() => {
            setIsOnlineExpanded((prev) => {
              const next = !prev;
              if (next) setActiveTab("traffic");
              return next;
            });
          }}
          className={`group wpa-bar-item wpa-hide-md wpa-icon-shader !h-9 !px-2.5 transition-all duration-200 ${
            isOnlineExpanded ? "!border-[var(--wp-blue-border)]" : ""
          }`}
          title={isOnlineExpanded ? "Collapse online counter" : "Show online users & open Traffic Analytics"}
        >
          <span className="wpa-online-dot relative z-[2] shrink-0" aria-hidden="true" />
          <Activity className="w-3.5 h-3.5 relative z-[2] shrink-0 opacity-85" />
          <span
            className={`relative z-[2] inline-block overflow-hidden whitespace-nowrap transition-all duration-200 ${
              isOnlineExpanded
                ? "max-w-[110px] opacity-100 ml-1"
                : "max-w-0 opacity-0 group-hover:max-w-[110px] group-hover:opacity-100 group-hover:ml-1"
            }`}
          >
            {trafficData.activeNow} online
          </span>
        </button>
        <AdminThemeToggle />
        <button
          type="button"
          onClick={openProfile}
          className={`group wpa-bar-item !h-9 !px-1.5 transition-all duration-200 shrink-0 ${
            isProfileModalOpen ? "!border-[var(--wp-blue-border)]" : ""
          }`}
          title={`Profile: ${cms.currentUser.name}`}
        >
          {cms.currentUser.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={cms.currentUser.avatarUrl}
              alt={cms.currentUser.name}
              className="wpa-avatar object-cover shrink-0"
            />
          ) : (
            <span className="wpa-avatar shrink-0" aria-hidden="true">{userInitials}</span>
          )}
          <span
            className={`hidden sm:inline-block overflow-hidden whitespace-nowrap font-medium transition-all duration-200 ${
              isProfileModalOpen
                ? "max-w-[340px] opacity-100 ml-1.5 pr-1.5"
                : "max-w-0 opacity-0 group-hover:max-w-[340px] group-hover:opacity-100 group-hover:ml-1.5 group-hover:pr-1.5"
            }`}
          >
            {cms.currentUser.name}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setIsLogoutDialogOpen(true)}
          className={`group wpa-bar-item wpa-icon-shader !h-9 !px-2.5 transition-all duration-200 ${isLogoutDialogOpen ? "!border-rose-500/40" : ""}`}
          title="Log Out"
        >
          <LogOut className="w-3.5 h-3.5 opacity-80 relative z-[2] shrink-0" />
          <span
            className={`relative z-[2] hidden sm:inline-block overflow-hidden whitespace-nowrap transition-all duration-200 ${
              isLogoutDialogOpen
                ? "max-w-[68px] opacity-100 ml-1.5"
                : "max-w-0 opacity-0 group-hover:max-w-[68px] group-hover:opacity-100 group-hover:ml-1.5"
            }`}
          >
            Log Out
          </span>
        </button>
      </header>

      <AdminToast message={notification} />

      {/* Logout Confirmation Dialog with Blurred Background */}
      {isLogoutDialogOpen && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm logout"
        >
          <div
            className="absolute inset-0 bg-slate-950/55 backdrop-blur-md"
            onClick={() => setIsLogoutDialogOpen(false)}
          />
          <div className="relative z-10 w-full max-w-sm rounded-2xl bg-[var(--wp-card-solid)] border border-[var(--wp-line)] p-6 shadow-2xl wpa-subview-enter text-center">
            <div className="mx-auto mb-4 w-12 h-12 rounded-full bg-rose-500/15 flex items-center justify-center">
              <LogOut className="w-5 h-5 text-rose-500" />
            </div>
            <h3 className="text-base font-bold text-[var(--wp-text)] mb-1.5">
              Sign out of Executive CMS?
            </h3>
            <p className="text-xs text-[var(--wp-muted)] mb-5 leading-relaxed">
              Your current session will be ended. You'll need to sign in again to access the admin workspace.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setIsLogoutDialogOpen(false)}
                className="wp-btn wp-btn-shader min-w-[90px]"
              >
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsLogoutDialogOpen(false);
                  handleLogout();
                }}
                className="wp-btn min-w-[90px] !bg-rose-600 hover:!bg-rose-500 !text-white !border-rose-700"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="wpa-body">
        {/* Desktop menu */}
        <aside className={`wpa-side ${isSidebarCollapsed ? "is-collapsed" : ""}`} aria-label="Primary">
          <div className="wpa-side-top">
            <span className="wpa-side-top-label">Workspace</span>
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed((prev) => !prev)}
              className="wpa-side-toggle"
              aria-label={isSidebarCollapsed ? "Expand sidebar" : "Shrink sidebar"}
              title={isSidebarCollapsed ? "Expand sidebar" : "Shrink sidebar"}
            >
              {isSidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" strokeWidth={1.85} />
              ) : (
                <PanelLeftClose className="w-4 h-4" strokeWidth={1.85} />
              )}
            </button>
          </div>
          {renderNav(false)}
        </aside>

        {/* Mobile & tablet drawer */}
        {isMobileMenuOpen && (
          <div className="wpa-drawer-wrap">
            <div className="wpa-scrim" onClick={() => setIsMobileMenuOpen(false)} />
            <div className="wpa-drawer" role="dialog" aria-label="Menu">
              <div className="wpa-drawer-head">
                <div className="flex items-center gap-2.5">
                  <BDSBrandLogo className="h-8 w-auto aspect-[565/728] shrink-0" size={56} />
                  <div className="wpa-drawer-sub">{cms.currentUser.name} · {cms.currentUser.role}</div>
                </div>
                <button type="button" onClick={() => setIsMobileMenuOpen(false)} className="wpa-drawer-close" aria-label="Close menu">
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>
              {renderNav(true)}
              <div className="wpa-drawer-actions">
                <button type="button" onClick={() => { setIsMobileMenuOpen(false); setIsSearchOpen(true); setTimeout(() => searchInputRef.current?.focus(), 60); }}>
                  <Search className="w-3.5 h-3.5" />
                  <span>Search</span>
                </button>
                <button type="button" onClick={() => { setIsMobileMenuOpen(false); openProfile(); }}>
                  <Users className="w-3.5 h-3.5" />
                  <span>Profile</span>
                </button>
                <div className="flex items-center justify-center bg-[var(--wp-card-solid)]">
                  <AdminThemeToggle compact />
                </div>
                <button type="button" onClick={() => { setIsMobileMenuOpen(false); setIsLogoutDialogOpen(true); }}>
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          </div>
        )}


        <main ref={mainRef} className="wpa-main">
          <AdminMainScroller scrollRef={mainRef} headerRef={headerRef} />
          <div key={activeTab} className="wpa-view-enter">
          {/* MODULE: DASHBOARD */}
          {activeTab === "dashboard" && <DashboardHome go={goTo} canAccess={canAccess as never} />}

          {/* MODULE: TRAFFIC & AUDIENCE ANALYTICS */}
          {activeTab === "traffic" && (
            <div className="space-y-6 min-w-0">
              {/* Header Control Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm">
                <div>
                  <LiquidInkHeading
                    as="h1"
                    text="Traffic & Audience"
                    segments={["Traffic", "& Audience"]}
                    className="wp-h1"
                    delayMs={40}
                    staggerMs={110}
                  />
                </div>

                {/* Time Range Filter Bar */}
                <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
                  <button
                    type="button"
                    onClick={() => loadTrafficData(trafficRange)}
                    disabled={isTrafficLoading}
                    className="wp-btn wp-btn-shader"
                    title="Refresh Live Telemetry"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isTrafficLoading ? "animate-spin" : ""}`} />
                    <span className="hidden sm:inline">Refresh</span>
                  </button>
                  <AdminViewsBar
                    variant="pill"
                    current={trafficRange}
                    onChange={(v) => setTrafficRange(v as "today" | "7d" | "30d" | "all")}
                    views={[
                      { id: "today", label: "Today" },
                      { id: "7d", label: "7 Days" },
                      { id: "30d", label: "30 Days" },
                      { id: "all", label: "All Time" },
                    ]}
                  />
                </div>
              </div>

              {/* 4 Key Traffic Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    <span>Total Page Views</span>
                  </div>
                  <div className="text-2xl font-semibold tabular-nums text-white">
                    {trafficData.totalPageViews.toLocaleString()}
                  </div>
                  <div className="text-xs text-slate-400 font-normal">
                    Tracked page hits
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    <span>Unique Visitors</span>
                  </div>
                  <div className="text-2xl font-semibold tabular-nums text-white">
                    {trafficData.uniqueVisitors.toLocaleString()}
                  </div>
                  <div className="text-xs text-slate-400 font-normal">
                    Verified sessions
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    <span>Active Users Now</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  </div>
                  <div className="text-2xl font-semibold tabular-nums text-emerald-400 font-mono">
                    {trafficData.activeNow}
                  </div>
                  <div className="text-xs text-slate-400 font-normal">
                    Currently active
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-medium">
                    <span>Avg. Session Duration</span>
                  </div>
                  <div className="text-2xl font-semibold tabular-nums text-white font-mono">
                    {trafficData.avgSessionDuration}
                  </div>
                  <div className="text-xs text-slate-400 font-normal">
                    Bounce rate: {trafficData.bounceRate}
                  </div>
                </div>
              </div>

              {/* Section 2: Top Visited Routes & Daily Trend Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 min-w-0">
                {/* Top Pages List */}
                <div className="lg:col-span-7 min-w-0 p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                      
                      <span>Top Visited Sections & Tournament Catalogs</span>
                    </h3>
                    <span className="text-xs text-slate-400">Page Views & Ratio</span>
                  </div>

                  <div className="space-y-3">
                    {trafficData.topRoutes.map((route) => (
                      <div key={route.path} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2 truncate">
                            <span className="font-mono text-slate-400 text-xs px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800">
                              {route.path}
                            </span>
                            <span className="font-semibold text-slate-200 truncate">{route.label}</span>
                          </div>
                          <div className="flex items-center gap-2 font-mono text-xs shrink-0">
                            <strong className="text-white">{route.views.toLocaleString()}</strong>
                            <span className="text-slate-400 text-xs">({route.percent}%)</span>
                          </div>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-900 overflow-hidden">
                          <div
                            className="h-full rounded-full wpa-keep-gradient bg-gradient-to-r from-[#4374DA] to-emerald-400 transition-all duration-500"
                            style={{ width: `${Math.min(route.percent * 2, 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Daily Volume Trend Bars */}
                <div className="lg:col-span-5 min-w-0 p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-4 flex flex-col justify-between overflow-hidden">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                        <span>
                          {trafficRange === "today"
                            ? "Today's Volume"
                            : trafficRange === "7d"
                            ? "7-Day Volume Trend"
                            : trafficRange === "30d"
                            ? "30-Day Volume Trend"
                            : "All-Time Volume Trend"}
                        </span>
                      </h3>
                      <span className="text-xs text-emerald-400 font-mono font-semibold shrink-0">
                        {trafficData.dailyTrend.length} {trafficData.dailyTrend.length === 1 ? "day" : "days"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">Daily page hits recorded across all devices</p>
                  </div>

                  <div className="w-full overflow-x-auto pb-1">
                    <div className="flex items-end justify-between gap-2 h-44 pt-4 border-b border-slate-800/80 pb-2 min-w-full w-max">
                      {(() => {
                        const maxDaily = Math.max(...trafficData.dailyTrend.map((d) => d.views), 1);
                        return trafficData.dailyTrend.map((day) => {
                          const heightPercent = Math.max(Math.round((day.views / maxDaily) * 100), 6);
                          return (
                            <div
                              key={day.date}
                              className="flex-1 min-w-[40px] sm:min-w-[44px] max-w-[68px] flex flex-col items-center gap-1.5 group shrink-0"
                            >
                              <div className="text-[11px] font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                                {day.views.toLocaleString()}
                              </div>
                              <div className="w-full bg-slate-900 rounded-t-lg overflow-hidden flex flex-col justify-end h-32">
                                <div
                                  className="w-full wpa-keep-gradient bg-gradient-to-t from-[#293581] via-[#4374DA] to-[#96CCDE] rounded-t-lg transition-all duration-500"
                                  style={{ height: `${heightPercent}%` }}
                                />
                              </div>
                              <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">{day.date}</span>
                            </div>
                          );
                        });
                      })()}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                    {(() => {
                      const peakDay = trafficData.dailyTrend.length > 0
                        ? trafficData.dailyTrend.reduce((p, c) => (c.views > p.views ? c : p))
                        : null;
                      return (
                        <span>
                          Cycle Peak: <strong>{peakDay ? `${peakDay.date} (${peakDay.views.toLocaleString()} hits)` : "No data"}</strong>
                        </span>
                      );
                    })()}
                  </div>
                </div>
              </div>

              {/* Section 3: Devices, Regional Bangladesh Distribution, Referral Sources */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Device Breakdown */}
                <div className="p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-4">
                  <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                    
                    <span>Device Breakdown</span>
                  </h3>
                  <div className="space-y-3">
                    {trafficData.devices.map((d) => (
                      <div key={d.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300">{d.name}</span>
                          <span className="font-mono text-white font-bold">{d.percent}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-blue-500"
                            style={{ width: `${d.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Regional Bangladesh Breakdown */}
                <div className="p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-4">
                  <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                    
                    <span>Regional Reach (Bangladesh)</span>
                  </h3>
                  <div className="space-y-3">
                    {trafficData.regions.map((reg) => (
                      <div key={reg.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300">{reg.name}</span>
                          <span className="font-mono text-white font-bold">{reg.percent}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${reg.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Traffic Acquisition Channels */}
                <div className="p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-4">
                  <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                    
                    <span>Referral Acquisition</span>
                  </h3>
                  <div className="space-y-3">
                    {trafficData.referrers.map((ref) => (
                      <div key={ref.source} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300 truncate max-w-[170px]">{ref.source}</span>
                          <span className="font-mono text-white font-bold">{ref.percent}%</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-purple-500"
                            style={{ width: `${ref.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODULE: FORM BUILDER & QUESTIONS MANAGER */}
          {activeTab === "forms" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[var(--wp-blue)] shrink-0" strokeWidth={1.85} />
                    <LiquidInkHeading
                      as="h1"
                      text="Event Registration Form Builder"
                      segments={["Event Registration", "Form Builder"]}
                      className="wp-h1"
                      delayMs={40}
                      staggerMs={110}
                    />
                  </div>
                  <p className="text-xs text-slate-400">
                    Add custom questions, edit labels, change field types, or toggle required flags on participant registration forms.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <AdminViewsBar
                    variant="pill"
                    current={formsView}
                    onChange={(v) => setFormsView(v as "active" | "trash")}
                    views={[
                      { id: "active", label: "Active", count: cms.formFields.length },
                      { id: "trash", label: "Trash", count: cms.trash.filter((t) => t.entityType === "formField").length },
                    ]}
                  />
                  <button
                    onClick={() => openFieldModal()}
                    className="wp-btn wp-btn-primary shrink-0"
                  >
                    <span>Add Question / Field</span>
                  </button>
                </div>
              </div>

              {formsView === "trash" ? (
                <div key="forms-trash" className="wpa-subview-enter">
                  <TrashSection entityType="formField" notify={notify} />
                </div>
              ) : (
                <div key="forms-active" className="wpa-subview-enter space-y-2.5">
                {(() => {
                  const sortedFields = [...cms.formFields].sort((a, b) => a.order - b.order);
                  const visibleIds = sortedFields.map((f) => f.id);
                  const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedFieldIds.includes(id));
                  return (
                    <>
                      <AdminBulkBar
                        totalCount={visibleIds.length}
                        selectedCount={selectedFieldIds.filter((id) => visibleIds.includes(id)).length}
                        allSelected={allSelected}
                        onToggleAll={() => setSelectedFieldIds(allSelected ? [] : visibleIds)}
                        onClear={() => setSelectedFieldIds([])}
                        onBulkTrash={async () => {
                          const targetIds = selectedFieldIds.filter((id) => visibleIds.includes(id));
                          if (targetIds.length === 0) return;
                          if (!confirm(`Move ${targetIds.length} selected question(s) to Trash?`)) return;
                          const moved = await cms.bulkDeleteToTrash("formField", targetIds);
                          setSelectedFieldIds([]);
                          notify(`Moved ${moved} form question(s) to Trash.`);
                        }}
                      />
                      {sortedFields.map((field, idx) => (
                        <div
                          key={field.id}
                          className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                className="wpa-checkbox"
                                aria-label={`Select question ${field.label}`}
                                checked={selectedFieldIds.includes(field.id)}
                                onChange={(e) => {
                                  setSelectedFieldIds((prev) =>
                                    e.target.checked
                                      ? Array.from(new Set([...prev, field.id]))
                                      : prev.filter((id) => id !== field.id)
                                  );
                                }}
                              />
                              <span className="font-mono text-xs px-2 py-0.5 rounded bg-white/10 text-amber-300 font-bold">
                                #{idx + 1}
                              </span>
                          <span className="text-xs uppercase font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300">
                            Type: {field.type}
                          </span>
                          {field.required ? (
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-rose-500/20 text-rose-300">
                              Required *
                            </span>
                          ) : (
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-slate-700 text-slate-300">
                              Optional
                            </span>
                          )}
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded ${
                              field.enabled ? "bg-emerald-500/20 text-emerald-300" : "bg-slate-800 text-slate-500"
                            }`}
                          >
                            {field.enabled ? "Active on Form" : "Hidden"}
                          </span>
                        </div>

                        <div className="font-bold text-sm text-white">{field.label}</div>
                        <div className="text-xs text-slate-400">
                          Field Key: <code className="text-amber-300">{field.name}</code>
                          {field.options && field.options.length > 0 && (
                            <span> • Options: {field.options.join(", ")}</span>
                          )}
                        </div>
                        {field.helpText && (
                          <div className="text-xs text-slate-500 italic">{field.helpText}</div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <button
                          onClick={() => cms.toggleFormField(field.id, !field.enabled)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                            field.enabled
                              ? "bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
                              : "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                          }`}
                        >
                          {field.enabled ? "Disable" : "Enable"}
                        </button>
                        <button
                          onClick={() => openFieldModal(field)}
                          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition"
                          title="Edit Question"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Move question "${field.label}" to Trash?`)) {
                              cms.deleteFormField(field.id);
                              notify(`Field moved to Trash. Auto-deletes after ${cms.trashRetentionDays} days.`);
                            }
                          }}
                          className="p-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition"
                          title="Delete Question"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                    </>
                  );
                })()}
              </div>
              )}
            </div>
          )}

          {/* MODULE: USER MANAGEMENT & ACCESS CONTROL (RBAC) */}
          {activeTab === "users" && isSuperAdmin && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <LiquidInkHeading
                    as="h1"
                    text="Executive Access Control & Security Firewall"
                    segments={["Executive Access Control", "& Security Firewall"]}
                    className="wp-h1"
                    delayMs={40}
                    staggerMs={110}
                  />
                  <p className="text-xs text-slate-400">
                    Manage executive administrator credentials, role-based access, and real-time security intrusion audit logs. (Super Admin Only)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <AdminViewsBar
                    variant="pill"
                    current={userSubTab}
                    onChange={(v) => setUserSubTab(v as "accounts" | "security" | "trash")}
                    views={[
                      { id: "accounts", label: "Admin Accounts", count: cms.users.length },
                      { id: "security", label: "Security & IP Firewall", count: cms.securityLogs.length },
                      { id: "trash", label: "Trash", count: cms.trash.filter((t) => t.entityType === "user").length },
                    ]}
                  />

                  {userSubTab === "accounts" && (
                    <button
                      onClick={() => openUserModal()}
                      className="wp-btn wp-btn-primary shrink-0"
                    >
                      <span>Create Admin</span>
                    </button>
                  )}
                </div>
              </div>

              {/* SUBTAB 1: ADMIN ACCOUNTS */}
              {userSubTab === "accounts" && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {cms.users.map((u) => {
                    const accessibleModules = getUserPermissions(u);
                    return (
                      <div
                        key={u.id}
                        className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3 text-xs"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            {u.avatarUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={u.avatarUrl}
                                alt={u.name}
                                className="w-10 h-10 rounded-full object-cover border border-[var(--wp-line-strong)] shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-amber-400/20 text-amber-300 font-bold flex items-center justify-center text-sm border border-amber-400/30 shrink-0">
                                {u.name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div>
                              <div className="font-bold text-sm text-white font-editorial-en flex items-center gap-1.5">
                                <span>{u.name}</span>
                                <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-white/10 text-amber-400 font-normal">
                                  @{u.username || u.email.split("@")[0]}
                                </span>
                              </div>
                              <div className="text-xs text-slate-400">{u.designation}</div>
                            </div>
                          </div>

                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-full uppercase ${
                              u.role === "Super Admin"
                                ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                                : u.role === "Tournament Director"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                            }`}
                          >
                            {u.role}
                          </span>
                        </div>

                        <div className="space-y-1.5 pt-1 text-slate-300">
                          <div className="flex items-center gap-2">
                            
                            <span className="font-mono text-slate-200">{u.email}</span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-400 text-xs">
                            
                            <span className="font-mono text-slate-400">Security Credentials:</span>
                            <span className="tracking-widest text-slate-500 font-mono">••••••••</span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-400 text-xs">
                            
                            <span>Last Activity: {u.lastLogin}</span>
                          </div>
                        </div>

                        {/* Allowed Options / Modules Summary */}
                        <div className="pt-2 border-t border-white/5 space-y-1">
                          <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                            <span>Permitted Options ({accessibleModules.length}):</span>
                            {u.role === "Super Admin" && (
                              <span className="text-amber-400 text-xs font-normal">Unrestricted</span>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {accessibleModules.map((modId) => {
                              const meta = MODULE_METADATA.find((m) => m.id === modId);
                              return (
                                <span
                                  key={modId}
                                  className="px-2 py-0.5 rounded text-xs font-medium bg-white/5 border border-white/10 text-slate-300"
                                >
                                  {meta?.label || modId}
                                </span>
                              );
                            })}
                          </div>
                        </div>

                        <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                          <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                            {u.status}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => openUserModal(u)}
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition"
                              title="Edit Permissions & Password"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            {cms.users.length > 1 && (
                              <button
                                onClick={() => {
                                  if (confirm(`Move administrator "${u.name}" to Trash?`)) {
                                    cms.deleteUser(u.id);
                                    cms.addSecurityLog({
                                      event: "USER_CREATED",
                                      ipAddress: CLIENT_IP,
                                      targetUser: u.email,
                                      status: "WARNING",
                                      details: `Admin account "${u.name}" moved to Trash.`,
                                    });
                                    notify(`Admin user moved to Trash. Auto-deletes after ${cms.trashRetentionDays} days.`);
                                  }
                                }}
                                className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition"
                                title="Delete User"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* SUBTAB 3: USERS TRASH */}
              {userSubTab === "trash" && (
                <TrashSection entityType="user" notify={notify} />
              )}

              {/* SUBTAB 2: SECURITY & IP FIREWALL AUDIT TRAIL */}
              {userSubTab === "security" && (
                <div className="space-y-4">
                  {/* Status Banner */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 space-y-1">
                      <div className="text-xs uppercase font-bold text-slate-400 flex items-center gap-1.5">
                        
                        <span>Firewall Policy</span>
                      </div>
                      <div className="text-base font-bold text-white">5-Attempt IP Lockout</div>
                      <div className="text-xs text-emerald-400">Active & Enforced (15m Lock)</div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 space-y-1">
                      <div className="text-xs uppercase font-bold text-slate-400 flex items-center gap-1.5">
                        
                        <span>Workstation IP</span>
                      </div>
                      <div className="text-base font-bold text-white font-mono">{CLIENT_IP}</div>
                      <div className="text-xs text-slate-400">
                        {failedAttempts > 0
                          ? `Warning: ${failedAttempts} failed attempts registered`
                          : "Status: Verified Executive Terminal"}
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 space-y-1">
                      <div className="text-xs uppercase font-bold text-slate-400 flex items-center gap-1.5">
                        
                        <span>Active IP Blocks</span>
                      </div>
                      <div className="text-base font-bold text-white">
                        {ipLockoutUntil && ipLockoutUntil > Date.now() ? "1 Block Active" : "0 Blocks Active"}
                      </div>
                      <div className="text-xs text-slate-400">
                        {ipLockoutUntil && ipLockoutUntil > Date.now() ? (
                          <span className="text-amber-400 font-semibold">
                            Lockout active (auto-expires)
                          </span>
                        ) : (
                          "Zero perimeter violations detected"
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl bg-[#0B1528] border border-white/10 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => {
                          cms.addSecurityLog({
                            event: "LOGIN_FAILED",
                            ipAddress: "198.51.100.42",
                            targetUser: "unknown_intruder",
                            status: "WARNING",
                            details: "Simulated malicious brute-force probe captured and blocked by rate limiter.",
                          });
                          notify("Simulated security probe logged.");
                        }}
                        className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-slate-300 font-bold flex items-center gap-1 transition"
                      >
                        
                        <span>Simulate Attack Probe</span>
                      </button>

                      <button
                        onClick={() => {
                          cms.clearSecurityLogs();
                          notify("Security audit trail archived.");
                        }}
                        className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-slate-300 font-bold transition"
                      >
                        Clear Audit Trail
                      </button>
                    </div>

                    <span className="text-xs text-slate-400">
                      Security Audit Log
                    </span>
                  </div>

                  {/* Security Logs Table */}
                  <div className="bg-[#0B1528] rounded-2xl border border-white/10 overflow-hidden shadow-xl">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-900/60 border-b border-white/10 text-slate-400 uppercase text-xs tracking-wider">
                          <tr>
                            <th className="p-3">Timestamp</th>
                            <th className="p-3">Event</th>
                            <th className="p-3">Source IP</th>
                            <th className="p-3">Target Account</th>
                            <th className="p-3">Security Level</th>
                            <th className="p-3">Details / Audit Description</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {cms.securityLogs.map((log) => (
                            <tr key={log.id} className="hover:bg-white/5 transition">
                              <td className="p-3 font-mono text-slate-400 whitespace-nowrap">
                                {log.timestamp}
                              </td>
                              <td className="p-3 font-bold text-white whitespace-nowrap">
                                {log.event}
                              </td>
                              <td className="p-3 font-mono text-slate-300 whitespace-nowrap">
                                {log.ipAddress}
                              </td>
                              <td className="p-3 text-slate-200 whitespace-nowrap">
                                {log.targetUser}
                              </td>
                              <td className="p-3 whitespace-nowrap">
                                <span
                                  className={`text-xs font-bold px-2 py-0.5 rounded-full uppercase ${
                                    log.status === "SECURE"
                                      ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                      : log.status === "BLOCKED"
                                      ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                                      : log.status === "WARNING"
                                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                      : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                  }`}
                                >
                                  {log.status}
                                </span>
                              </td>
                              <td className="p-3 text-slate-300">{log.details}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MODULE: LOGO & BRAND ASSETS CUSTOMIZER */}
          {activeTab === "brand" && (
            <div className="space-y-6">
              <div className="bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <LiquidInkHeading
                  as="h1"
                  text="Logo & Institutional Identity Customizer"
                  segments={["Logo & Institutional", "Identity Customizer"]}
                  className="wp-h1"
                  delayMs={40}
                  staggerMs={110}
                />
                <p className="text-xs text-slate-400">
                  Update official crests, custom uploaded logo URL, slogans, mottoes, and founding tags.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                {/* Logo & Visual Assets */}
                <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-4">
                  <h3 className="font-bold text-sm text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    Institutional Logo & Crest
                  </h3>

                  {/* Official BDS Logos Live Preview (Adaptive Dual Themes) */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="p-3 rounded-xl bg-white border border-slate-300 text-center flex flex-col items-center justify-between gap-2 shadow-xs">
                      <div className="w-16 h-16 flex items-center justify-center p-1">
                        <Image
                          src="/bds-logo-light-trimmed.png"
                          alt="BDS Light Mode Logo"
                          width={64}
                          height={64}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="text-[10px] font-bold text-slate-800 uppercase tracking-wider">
                        Light Mode Logo
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[#071324] border border-white/15 text-center flex flex-col items-center justify-between gap-2 shadow-xs">
                      <div className="w-16 h-16 flex items-center justify-center p-1">
                        <Image
                          src="/bds-logo-dark-trimmed.png"
                          alt="BDS Dark Mode Logo"
                          width={64}
                          height={64}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <div className="text-[10px] font-bold text-amber-300 uppercase tracking-wider">
                        Dark Mode Logo
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Logo Display Type
                    </label>
                    <select
                      value={cms.brand.logoType || "svg"}
                      onChange={(e) => cms.updateBrand({ logoType: e.target.value as "svg" | "image" })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                    >
                      <option value="svg">Official BDS Geometric Crest (SVG)</option>
                      <option value="image">Custom Uploaded Logo Image URL</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Custom Logo Image (PNG / SVG / WebP)
                    </label>
                    <div className="flex gap-2 items-center">
                      <input
                        type="url"
                        value={cms.brand.logoUrl || ""}
                        onChange={(e) => cms.updateBrand({ logoUrl: e.target.value })}
                        placeholder="https://... or upload local file"
                        className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs"
                      />
                      <label className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shrink-0 cursor-pointer flex items-center gap-1 transition">
                        
                        <span>Upload File</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            if (file) {
                              notify("Applying lossless logo optimization...");
                              const res = await uploadWithLosslessCompression(file, "branding");
                              if (res.success && (res.url || res.dataUrl)) {
                                cms.updateBrand({ logoUrl: res.url || res.dataUrl!, logoType: "image" });
                                notify(`Logo losslessly optimized! Saved ${res.savingsPercent}% (${formatBytes(res.bytesSaved)})`);
                              }
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Crest Seal Motto
                    </label>
                    <input
                      type="text"
                      value={cms.brand.crestMotto || "জ্ঞানই আলো • যুক্তিই শক্তি"}
                      onChange={(e) => cms.updateBrand({ crestMotto: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-editorial-bn font-bold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Favicon URL
                    </label>
                    <input
                      type="url"
                      value={cms.brand.faviconUrl || ""}
                      onChange={(e) => cms.updateBrand({ faviconUrl: e.target.value })}
                      placeholder="https://.../favicon.ico"
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                    />
                  </div>
                </div>

                {/* Slogans & Taglines */}
                <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-4">
                  <h3 className="font-bold text-sm text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    Slogans & Founding Narrative
                  </h3>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Official Bengali Slogan
                    </label>
                    <input
                      type="text"
                      value={cms.brand.sloganBn}
                      onChange={(e) => cms.updateBrand({ sloganBn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 font-editorial-bn text-sm font-bold text-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Official English Motto
                    </label>
                    <input
                      type="text"
                      value={cms.brand.sloganEn}
                      onChange={(e) => cms.updateBrand({ sloganEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 font-editorial-en text-sm font-bold text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Founding Year
                    </label>
                    <input
                      type="number"
                      value={cms.brand.foundingYear}
                      onChange={(e) => cms.updateBrand({ foundingYear: Number(e.target.value) })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Overview Narrative
                    </label>
                    <textarea
                      rows={3}
                      value={cms.brand.overview}
                      onChange={(e) => cms.updateBrand({ overview: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white leading-relaxed"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* MODULE: NOTICES */}
          {activeTab === "notices" && <NoticesManager notify={notify} autoNew={createReq.tab === "notices" ? createReq.n : undefined} />}

          {/* MODULE: BDS TOURNAMENTS */}
          {activeTab === "tournaments" && <EventsManager kind="bds" notify={notify} autoNew={createReq.tab === "tournaments" ? createReq.n : undefined} />}

          {/* MODULE: PRE-REGISTRATIONS & ROSTERS */}
          {activeTab === "registrations" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <LiquidInkHeading
                    as="h1"
                    text="Pre-Registrations"
                    segments={["Pre-Registrations"]}
                    className="wp-h1"
                    delayMs={40}
                    staggerMs={110}
                  />
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                  <AdminViewsBar
                    variant="pill"
                    current={regView}
                    onChange={(v) => setRegView(v as "active" | "sheets" | "trash")}
                    views={[
                      { id: "active", label: "Active", count: cms.registrations.length },
                      { id: "sheets", label: "Google Sheets Sync" },
                      { id: "trash", label: "Trash", count: cms.trash.filter((t) => t.entityType === "registration").length },
                    ]}
                  />
                  <button
                    onClick={async () => {
                      if (isRefreshingRegs) return;
                      setIsRefreshingRegs(true);
                      try {
                        await cms.refreshRegistrations();
                        notify("Pre-registrations refreshed.");
                      } finally {
                        setIsRefreshingRegs(false);
                      }
                    }}
                    disabled={isRefreshingRegs}
                    className="wp-btn wpa-icon-shader !w-9 !h-9 !p-0"
                    title="Refresh registrations"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 relative z-[2] ${isRefreshingRegs ? "wpa-spin" : ""}`} />
                  </button>
                  <button
                    onClick={exportCSV}
                    className="wp-btn wp-btn-shader"
                  >
                    <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Export CSV</span>
                  </button>
                </div>
              </div>

              {regView === "sheets" ? (
                <div key="reg-sheets" className="wpa-subview-enter">
                  <GoogleSheetsSyncPanel
                    notify={notify}
                    totalRegistrations={cms.registrations.length}
                    tournaments={cms.tournaments}
                    registrations={cms.registrations}
                  />
                </div>
              ) : regView === "trash" ? (
                <div key="reg-trash" className="wpa-subview-enter">
                  <TrashSection entityType="registration" notify={notify} />
                </div>
              ) : (
                <div key="reg-active" className="wpa-subview-enter space-y-4">

              {/* Advanced Filter and Search Bar */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <div className="flex-1 min-w-0">
                    <select
                      value={regTournamentFilter}
                      onChange={(e) => setRegTournamentFilter(e.target.value)}
                      aria-label="Select BDS tournament"
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400/50"
                    >
                      <option value="ALL">All BDS Tournaments</option>
                      {Array.from(
                        new Set([
                          ...cms.tournaments.map((t) => t.title).filter(Boolean),
                          ...cms.registrations
                            .map((r) => r.tournament_title || "")
                            .filter(Boolean),
                        ])
                      ).map((title) => (
                        <option key={title} value={title}>
                          {title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center justify-end shrink-0">
                    <AdminExpandableSearch
                      ariaLabel="Search delegations"
                      value={regSearch}
                      onChange={setRegSearch}
                      options={cms.registrations.map((r) => ({
                        id: r.id || r.reference_code,
                        title: `${r.team_name} · ${r.institution}`,
                        meta: `${r.reference_code} · ${r.status}`,
                      }))}
                      onSelectOption={(opt) => {
                        const target = cms.registrations.find(
                          (r) => (r.id || r.reference_code) === opt.id
                        );
                        if (target) setViewingReg(target);
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-white/5">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <span className="text-xs uppercase font-bold text-slate-500 mr-1 flex items-center gap-1">
                       Status:
                    </span>
                    {(["ALL", "Pending Verification", "Confirmed", "Waitlisted", "Rejected"] as const).map((filter) => (
                      <button
                        key={filter}
                        onClick={() => setRegFilter(filter)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                          regFilter === filter
                            ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                            : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>

                  <div className="text-xs text-slate-400 shrink-0">
                    Showing{" "}
                    <strong className="text-amber-400">
                      {
                        cms.registrations.filter((r) => {
                          const matchedTourn = cms.tournaments.find((t) => t.title === regTournamentFilter);
                          const matchesStatus = regFilter === "ALL" || r.status === regFilter;
                          const matchesTournament =
                            regTournamentFilter === "ALL" ||
                            r.tournament_title === regTournamentFilter ||
                            (matchedTourn && r.tournament_id === matchedTourn.id);
                          const q = regSearch.toLowerCase();
                          const matchesSearch =
                            !regSearch ||
                            r.team_name.toLowerCase().includes(q) ||
                            r.institution.toLowerCase().includes(q) ||
                            r.reference_code.toLowerCase().includes(q) ||
                            r.team_leader_name.toLowerCase().includes(q) ||
                            (r.leader_email && r.leader_email.toLowerCase().includes(q)) ||
                            (r.leader_phone && r.leader_phone.toLowerCase().includes(q)) ||
                            (r.speaker_2_name && r.speaker_2_name.toLowerCase().includes(q)) ||
                            (r.speaker_3_name && r.speaker_3_name.toLowerCase().includes(q)) ||
                            (r.adjudicator_name && r.adjudicator_name.toLowerCase().includes(q));
                          return matchesStatus && matchesTournament && matchesSearch;
                        }).length
                      }
                    </strong>{" "}
                    of {cms.registrations.length} delegations
                  </div>
                </div>
              </div>

              {/* Registrations List + Select All Bulk Bar */}
              {(() => {
                const matchedTourn = cms.tournaments.find((t) => t.title === regTournamentFilter);
                const filteredRegs = cms.registrations.filter((r) => {
                  const matchesStatus = regFilter === "ALL" || r.status === regFilter;
                  const matchesTournament =
                    regTournamentFilter === "ALL" ||
                    r.tournament_title === regTournamentFilter ||
                    (matchedTourn && r.tournament_id === matchedTourn.id);
                  const q = regSearch.toLowerCase();
                  const matchesSearch =
                    !regSearch ||
                    r.team_name.toLowerCase().includes(q) ||
                    r.institution.toLowerCase().includes(q) ||
                    r.reference_code.toLowerCase().includes(q) ||
                    r.team_leader_name.toLowerCase().includes(q) ||
                    (r.leader_email && r.leader_email.toLowerCase().includes(q)) ||
                    (r.leader_phone && r.leader_phone.toLowerCase().includes(q)) ||
                    (r.speaker_2_name && r.speaker_2_name.toLowerCase().includes(q)) ||
                    (r.speaker_3_name && r.speaker_3_name.toLowerCase().includes(q)) ||
                    (r.adjudicator_name && r.adjudicator_name.toLowerCase().includes(q));
                  return matchesStatus && matchesTournament && matchesSearch;
                });
                const selectableIds = filteredRegs.map((r) => r.id).filter((id): id is string => Boolean(id));
                const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedRegIds.includes(id));
                return (
                  <div className="space-y-3">
                    <AdminBulkBar
                      totalCount={selectableIds.length}
                      selectedCount={selectedRegIds.filter((id) => selectableIds.includes(id)).length}
                      allSelected={allSelected}
                      onToggleAll={() => setSelectedRegIds(allSelected ? [] : selectableIds)}
                      onClear={() => setSelectedRegIds([])}
                      onBulkTrash={async () => {
                        const targetIds = selectedRegIds.filter((id) => selectableIds.includes(id));
                        if (targetIds.length === 0) return;
                        if (!confirm(`Move ${targetIds.length} selected pre-registration(s) to Trash?`)) return;
                        const moved = await cms.bulkDeleteToTrash("registration", targetIds);
                        setSelectedRegIds([]);
                        notify(`Moved ${moved} pre-registration(s) to Trash.`);
                      }}
                    />
                    {filteredRegs.map((r) => (
                    <div
                      key={r.id || r.reference_code}
                      className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3 hover:border-amber-400/20 transition"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
                        <div className="flex flex-wrap items-center gap-2">
                          {r.id && (
                            <input
                              type="checkbox"
                              className="wpa-checkbox"
                              aria-label={`Select registration ${r.reference_code}`}
                              checked={selectedRegIds.includes(r.id)}
                              onChange={(e) => {
                                const rid = r.id!;
                                setSelectedRegIds((prev) =>
                                  e.target.checked
                                    ? Array.from(new Set([...prev, rid]))
                                    : prev.filter((id) => id !== rid)
                                );
                              }}
                            />
                          )}
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-white/10 text-amber-300">
                            {r.reference_code}
                          </span>
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-full uppercase ${
                              r.status === "Confirmed"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : r.status === "Waitlisted"
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                : r.status === "Rejected"
                                ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                                : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                            }`}
                          >
                            {r.status}
                          </span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-500/10 text-amber-300">
                            Division: {r.division}
                          </span>
                          {r.payment_slip_url && (
                            <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1 bg-emerald-500/10 px-2 py-0.5 rounded">
                               Slip Attached
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => setViewingReg(r)}
                            className="px-2.5 py-1 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 text-xs font-bold flex items-center gap-1 transition"
                            title="Inspect full delegation roster"
                          >
                            
                            <span>Inspect</span>
                          </button>
                          <button
                            onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Confirmed")}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1 transition"
                            title="Confirm delegation"
                          >
                            
                            <span>Confirm</span>
                          </button>
                          <button
                            onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Waitlisted")}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1 transition"
                            title="Waitlist delegation"
                          >
                            
                            <span>Waitlist</span>
                          </button>
                          <button
                            onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Rejected")}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1 transition"
                            title="Reject delegation"
                          >
                            
                            <span>Reject</span>
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Move registration ${r.reference_code} for ${r.team_name} to Trash?`)) {
                                if (r.id) {
                                  cms.deleteRegistration(r.id);
                                  notify(`Registration ${r.reference_code} moved to Trash. Auto-deletes after ${cms.trashRetentionDays} days.`);
                                }
                              }
                            }}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition"
                            title="Delete delegation record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <div>
                          <div className="font-bold text-sm text-white font-editorial-en">{r.team_name}</div>
                          <div className="text-slate-400">{r.institution}</div>
                          <div className="text-xs text-slate-500 mt-1">
                            Tournament: <span className="text-slate-300">{r.tournament_title || "BDS Invitationals 2026"}</span>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-xs uppercase font-bold text-slate-500">Team Leader / Speaker 1</div>
                          <div className="font-semibold text-white">{r.team_leader_name}</div>
                          <div className="text-slate-400 flex items-center gap-1">
                            
                            <a href={`mailto:${r.leader_email}`} className="hover:underline text-blue-400">{r.leader_email}</a>
                          </div>
                          <div className="text-slate-400 flex items-center gap-1">
                            
                            <a href={`tel:${r.leader_phone}`} className="hover:underline">{r.leader_phone}</a>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-xs uppercase font-bold text-slate-500">Roster Members</div>
                          {r.speaker_2_name && (
                            <div className="text-slate-300">• Speaker 2: <strong className="font-semibold">{r.speaker_2_name}</strong></div>
                          )}
                          {r.speaker_3_name && (
                            <div className="text-slate-300">• Speaker 3: <strong className="font-semibold">{r.speaker_3_name}</strong></div>
                          )}
                          {r.adjudicator_name && (
                            <div className="text-slate-300">• Adjudicator: <strong className="font-semibold">{r.adjudicator_name}</strong></div>
                          )}
                          {!r.speaker_2_name && !r.speaker_3_name && !r.adjudicator_name && (
                            <div className="text-slate-400">Custom registration fields</div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                {filteredRegs.length === 0 && (
                  <div className="p-8 text-center bg-[#0B1528] rounded-2xl border border-white/10 text-slate-400 text-xs space-y-2">
                    <div>No team pre-registrations match your search filters.</div>
                  </div>
                )}
              </div>
                  );
                })()}
              </div>
              )}
            </div>
          )}

          {/* MODULE: PUBLIC INQUIRIES & MESSAGES */}
          {activeTab === "inquiries" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <LiquidInkHeading
                    as="h1"
                    text="Public Inquiries & Delegation Messages"
                    segments={["Public Inquiries", "& Delegation Messages"]}
                    className="wp-h1"
                    delayMs={40}
                    staggerMs={110}
                  />
                  <p className="text-xs text-slate-400">
                    Review and triage incoming inquiries from institutional clubs, educators, media, and debaters.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <AdminViewsBar
                    variant="pill"
                    current={inquiryView}
                    onChange={(v) => setInquiryView(v as "active" | "trash")}
                    views={[
                      { id: "active", label: "Active", count: cms.inquiries.length },
                      { id: "trash", label: "Trash", count: cms.trash.filter((t) => t.entityType === "inquiry").length },
                    ]}
                  />
                  <button
                    onClick={async () => {
                      if (isRefreshingInq) return;
                      setIsRefreshingInq(true);
                      try {
                        await cms.refreshInquiries();
                        notify("Inquiries refreshed.");
                      } finally {
                        setIsRefreshingInq(false);
                      }
                    }}
                    disabled={isRefreshingInq}
                    className="wp-btn wpa-icon-shader !w-9 !h-9 !p-0"
                    title="Refresh inquiries"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 relative z-[2] ${isRefreshingInq ? "wpa-spin" : ""}`} />
                  </button>
                </div>
              </div>

              {inquiryView === "trash" ? (
                <div key="inq-trash" className="wpa-subview-enter">
                  <TrashSection entityType="inquiry" notify={notify} />
                </div>
              ) : (
                <div key="inq-active" className="wpa-subview-enter space-y-4">

              {/* Inquiry Filters & Search Bar */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <div className="flex-1 min-w-0">
                    <select
                      value={inquiryTypeFilter}
                      onChange={(e) => setInquiryTypeFilter(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400/50"
                    >
                      <option value="ALL">All Inquiry Categories</option>
                      <option value="General Inquiry">General Inquiry</option>
                      <option value="Tournament Collaboration">Tournament Collaboration</option>
                      <option value="Adjudication Workshop">Adjudication Workshop</option>
                      <option value="Institutional Membership">Institutional Membership</option>
                      <option value="Sponsorship & Media">Sponsorship & Media</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-end shrink-0">
                    <AdminExpandableSearch
                      ariaLabel="Search inquiries"
                      value={inquirySearch}
                      onChange={setInquirySearch}
                      options={(cms.inquiries || []).map((inq) => ({
                        id: inq.id,
                        title: inq.subject || inq.fullName,
                        meta: `${inq.fullName} · ${inq.status || "Unread"}`,
                      }))}
                      onSelectOption={(opt) => {
                        const target = (cms.inquiries || []).find((i) => i.id === opt.id);
                        if (target) setViewingInquiry(target);
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-white/5">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <span className="text-xs uppercase font-bold text-slate-500 mr-1 flex items-center gap-1">
                       Status:
                    </span>
                    {(["ALL", "Unread", "In Review", "Resolved", "Archived"] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => setInquiryStatusFilter(st)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                          inquiryStatusFilter === st
                            ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                            : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  <div className="text-xs text-slate-400 shrink-0">
                    Showing{" "}
                    <strong className="text-amber-400">
                      {
                        cms.inquiries.filter((inq) => {
                          const matchesStatus =
                            inquiryStatusFilter === "ALL" || inq.status === inquiryStatusFilter;
                          const matchesType =
                            inquiryTypeFilter === "ALL" || inq.inquiryType === inquiryTypeFilter;
                          const q = inquirySearch.toLowerCase();
                          const matchesSearch =
                            !inquirySearch ||
                            inq.fullName.toLowerCase().includes(q) ||
                            inq.email.toLowerCase().includes(q) ||
                            inq.phone.toLowerCase().includes(q) ||
                            (inq.specifyYourQuery && inq.specifyYourQuery.toLowerCase().includes(q)) ||
                            inq.subject.toLowerCase().includes(q) ||
                            inq.message.toLowerCase().includes(q);
                          return matchesStatus && matchesType && matchesSearch;
                        }).length
                      }
                    </strong>{" "}
                    of {cms.inquiries.length} messages
                  </div>
                </div>
              </div>

              {/* Inquiries Cards + Select All Bulk Bar */}
              {(() => {
                const filteredInquiries = cms.inquiries.filter((inq) => {
                  const matchesStatus =
                    inquiryStatusFilter === "ALL" || inq.status === inquiryStatusFilter;
                  const matchesType =
                    inquiryTypeFilter === "ALL" || inq.inquiryType === inquiryTypeFilter;
                  const q = inquirySearch.toLowerCase();
                  const matchesSearch =
                    !inquirySearch ||
                    inq.fullName.toLowerCase().includes(q) ||
                    inq.email.toLowerCase().includes(q) ||
                    inq.phone.toLowerCase().includes(q) ||
                    (inq.specifyYourQuery && inq.specifyYourQuery.toLowerCase().includes(q)) ||
                    inq.subject.toLowerCase().includes(q) ||
                    inq.message.toLowerCase().includes(q);
                  return matchesStatus && matchesType && matchesSearch;
                });
                const visibleIds = filteredInquiries.map((i) => i.id);
                const allSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedInquiryIds.includes(id));
                return (
                  <div className="space-y-3">
                    <AdminBulkBar
                      totalCount={visibleIds.length}
                      selectedCount={selectedInquiryIds.filter((id) => visibleIds.includes(id)).length}
                      allSelected={allSelected}
                      onToggleAll={() => setSelectedInquiryIds(allSelected ? [] : visibleIds)}
                      onClear={() => setSelectedInquiryIds([])}
                      onBulkTrash={async () => {
                        const targetIds = selectedInquiryIds.filter((id) => visibleIds.includes(id));
                        if (targetIds.length === 0) return;
                        if (!confirm(`Move ${targetIds.length} selected inquiry message(s) to Trash?`)) return;
                        const moved = await cms.bulkDeleteToTrash("inquiry", targetIds);
                        setSelectedInquiryIds([]);
                        notify(`Moved ${moved} inquiry message(s) to Trash.`);
                      }}
                    />
                    {filteredInquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className={`p-5 rounded-2xl bg-[#0B1528] border transition space-y-3 ${
                        inq.status === "Unread"
                          ? "border-blue-500/40 shadow-sm shadow-blue-500/5"
                          : "border-white/10 hover:border-amber-400/20"
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="checkbox"
                            className="wpa-checkbox"
                            aria-label={`Select inquiry from ${inq.fullName}`}
                            checked={selectedInquiryIds.includes(inq.id)}
                            onChange={(e) => {
                              setSelectedInquiryIds((prev) =>
                                e.target.checked
                                  ? Array.from(new Set([...prev, inq.id]))
                                  : prev.filter((id) => id !== inq.id)
                              );
                            }}
                          />
                          <span
                            className={`text-xs font-bold px-2.5 py-0.5 rounded-full uppercase flex items-center gap-1.5 ${
                              inq.status === "Unread"
                                ? "bg-blue-500/20 text-blue-300 border border-blue-500/40"
                                : inq.status === "In Review"
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                : inq.status === "Resolved"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : "bg-slate-700/50 text-slate-400 border border-slate-600"
                            }`}
                          >
                            {inq.status === "Unread" && (
                              <span className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping" />
                            )}
                            {inq.status}
                          </span>
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-white/10 text-slate-300">
                            {inq.inquiryType}
                          </span>
                          <span className="text-xs text-slate-400 flex items-center gap-1">
                            
                            {new Date(inq.timestamp).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => setViewingInquiry(inq)}
                            className="px-2.5 py-1 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 text-xs font-bold flex items-center gap-1 transition"
                            title="Inspect full message"
                          >
                            
                            <span>Read</span>
                          </button>
                          {inq.status !== "Resolved" && (
                            <button
                              onClick={() => {
                                cms.updateInquiryStatus(inq.id, "Resolved");
                                notify("Inquiry marked as Resolved.");
                              }}
                              className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1 transition"
                              title="Mark resolved"
                            >
                              
                              <span>Resolve</span>
                            </button>
                          )}
                          {inq.status === "Unread" && (
                            <button
                              onClick={() => {
                                cms.updateInquiryStatus(inq.id, "In Review");
                                notify("Inquiry marked In Review.");
                              }}
                              className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1 transition"
                              title="Mark in review"
                            >
                              
                              <span>In Review</span>
                            </button>
                          )}
                          <a
                            href={`mailto:${inq.email}?subject=Re: ${encodeURIComponent(inq.subject)}`}
                            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold flex items-center gap-1 transition"
                            title="Reply by email"
                          >
                            
                            <span>Reply</span>
                          </a>
                          <button
                            onClick={() => {
                              if (confirm(`Move inquiry from ${inq.fullName} to Trash?`)) {
                                cms.deleteInquiry(inq.id);
                                notify(`Inquiry moved to Trash. Auto-deletes after ${cms.trashRetentionDays} days.`);
                              }
                            }}
                            className="p-1.5 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition"
                            title="Delete message"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                        <div>
                          <div className="font-bold text-sm text-white font-editorial-en">{inq.fullName}</div>
                          <div className="text-slate-400 font-medium">
                            {inq.specifyYourQuery || inq.inquiryType}
                          </div>
                          <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                            
                            <a href={`tel:${inq.phone}`} className="hover:underline">{inq.phone}</a>
                          </div>
                        </div>

                        <div className="md:col-span-2 space-y-1">
                          <div className="font-bold text-sm text-amber-300/90 font-editorial-en">
                            {inq.subject}
                          </div>
                          <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                            {inq.message}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}

                {filteredInquiries.length === 0 && (
                  <div className="p-8 text-center bg-[#0B1528] rounded-2xl border border-white/10 text-slate-400 text-xs space-y-2">
                    <div>No incoming messages or inquiries match your filter criteria.</div>
                  </div>
                )}
              </div>
                  );
                })()}
              </div>
              )}
            </div>
          )}

          {/* MODULE: DEBATE CALENDAR (public submissions + approvals) */}
          {activeTab === "circuit" && <EventsManager kind="circuit" notify={notify} autoNew={createReq.tab === "circuit" ? createReq.n : undefined} />}

          {/* MODULE: LEADERSHIP & TENURES */}
          {activeTab === "leadership" && <LeadershipManager notify={notify} autoNew={createReq.tab === "leadership" ? createReq.n : undefined} />}

          {activeTab === "resources" && <ResourcesManager notify={notify} autoNew={createReq.tab === "resources" ? createReq.n : undefined} />}

          {/* MODULE: SETTINGS */}
          {activeTab === "settings" && (
            <div className="wp-wrap">
              <div className="wp-head">
                <LiquidInkHeading as="h1" text="Settings" className="wp-h1" delayMs={40} staggerMs={110} />
              </div>

              <div className="wp-dash">
                <section className="wp-box">
                  <h2 className="wp-box-head">Executive Contacts</h2>
                  <div className="wp-box-body space-y-3">
                    <label className="wp-field">
                      <span className="wp-label">Desk Operations Information</span>
                      <input
                        type="text"
                        value={cms.contact.office}
                        onChange={(e) => cms.updateContact({ office: e.target.value })}
                      />
                    </label>
                    <label className="wp-field">
                      <span className="wp-label">Hotline Phone Numbers</span>
                      <input
                        type="text"
                        value={cms.contact.phone}
                        onChange={(e) => cms.updateContact({ phone: e.target.value })}
                      />
                    </label>
                    <label className="wp-field">
                      <span className="wp-label">Official Executive Email</span>
                      <input
                        type="email"
                        value={cms.contact.email}
                        onChange={(e) => cms.updateContact({ email: e.target.value })}
                      />
                    </label>
                  </div>
                </section>

                <section className="wp-box">
                  <h2 className="wp-box-head">Official Social Channels</h2>
                  <div className="wp-box-body space-y-3">
                    <label className="wp-field">
                      <span className="wp-label">Official Facebook Page URL</span>
                      <input
                        type="text"
                        value={cms.socials.facebook}
                        onChange={(e) => cms.updateSocials({ facebook: e.target.value })}
                      />
                    </label>
                    <label className="wp-field">
                      <span className="wp-label">YouTube Channel URL</span>
                      <input
                        type="text"
                        value={cms.socials.youtube}
                        onChange={(e) => cms.updateSocials({ youtube: e.target.value })}
                      />
                    </label>
                    <label className="wp-field">
                      <span className="wp-label">LinkedIn Page URL</span>
                      <input
                        type="text"
                        value={cms.socials.linkedin}
                        onChange={(e) => cms.updateSocials({ linkedin: e.target.value })}
                      />
                    </label>
                  </div>
                </section>
              </div>

              <section className="wp-box">
                <h2 className="wp-box-head">Backup &amp; Recovery</h2>
                <div className="wp-box-body flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportSnapshot}
                      className="wp-btn"
                    >
                      Export Snapshot
                    </button>
                    <label className="wp-btn cursor-pointer">
                      <span>Import Snapshot</span>
                      <input
                        type="file"
                        accept=".json"
                        onChange={handleImportSnapshot}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={cms.resetToDefaults}
                    className="wp-btn wp-danger"
                  >
                    Reset to Baseline
                  </button>
                </div>
              </section>
            </div>
          )}
          {/* MODULE: AGENTS, AUDIT LEDGER & TRASH */}
          {activeTab === "agents" && <AgentsManager notify={notify} />}

          {activeTab === "audit" && isSuperAdmin && <AuditHistoryManager notify={notify} />}

          {activeTab === "trash" && <GlobalTrashManager notify={notify} />}
          </div>
        </main>
      </div>

      {/* MODAL: PROFILE EDIT */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 smooth-backdrop">
          <div className="bg-[#0B1528] rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl border border-white/10 space-y-4 max-h-[92dvh] overflow-y-auto overscroll-contain smooth-modal-entrance">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                
                <span>Edit Executive Profile</span>
              </h3>
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3.5 text-xs">
              <div className="flex items-center gap-3.5 pb-2 border-b border-white/10">
                {profileFormData.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={profileFormData.avatarUrl}
                    alt={profileFormData.name}
                    className="w-14 h-14 rounded-full object-cover border border-[var(--wp-line-strong)] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-amber-400/20 text-amber-300 font-bold flex items-center justify-center text-base border border-amber-400/30 shrink-0">
                    {(profileFormData.name || "A").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="space-y-1.5 min-w-0">
                  <div className="font-semibold text-[var(--wp-text)]">Profile Picture</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className={`wp-btn !min-h-[30px] !px-3 text-xs cursor-pointer ${isUploadingAvatar ? "is-busy" : ""}`}>
                      <span>{isUploadingAvatar ? "Uploading…" : profileFormData.avatarUrl ? "Change Photo" : "Upload Photo"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploadingAvatar}
                        hidden
                        onChange={(e) => {
                          void handleAvatarUpload(e.target.files?.[0], "profile");
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {profileFormData.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setProfileFormData({ ...profileFormData, avatarUrl: "" })}
                        className="wp-link wp-danger text-xs"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Full Name *</label>
                <input
                  type="text"
                  required
                  value={profileFormData.name}
                  onChange={(e) => setProfileFormData({ ...profileFormData, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Email Address *</label>
                <input
                  type="email"
                  required
                  value={profileFormData.email}
                  onChange={(e) => setProfileFormData({ ...profileFormData, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Designation / Title</label>
                <input
                  type="text"
                  value={profileFormData.designation}
                  onChange={(e) => setProfileFormData({ ...profileFormData, designation: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Change Admin Password</label>
                <input
                  type="password"
                  value={profileFormData.newPassword}
                  onChange={(e) => setProfileFormData({ ...profileFormData, newPassword: e.target.value })}
                  placeholder="Leave blank to keep current"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsProfileModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white/10 text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shadow-md transition"
                >
                  Save Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT ADMIN USER */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 smooth-backdrop">
          <div className="bg-[#0B1528] rounded-3xl max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-white/10 space-y-4 max-h-[92dvh] overflow-y-auto overscroll-contain smooth-modal-entrance">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 sticky top-0 bg-[#0B1528] z-10">
              <h3 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                
                <span>{editingUserId ? "Edit Administrator Access" : "Create New Admin User"}</span>
              </h3>
              <button
                onClick={() => setIsUserModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="space-y-3.5 text-xs">
              <div className="flex items-center gap-3.5 pb-2 border-b border-white/10">
                {userFormData.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={userFormData.avatarUrl}
                    alt={userFormData.name || "User"}
                    className="w-14 h-14 rounded-full object-cover border border-[var(--wp-line-strong)] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-amber-400/20 text-amber-300 font-bold flex items-center justify-center text-base border border-amber-400/30 shrink-0">
                    {(userFormData.name || "U").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="space-y-1.5 min-w-0">
                  <div className="font-semibold text-[var(--wp-text)]">Account Avatar</div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <label className={`wp-btn !min-h-[30px] !px-3 text-xs cursor-pointer ${isUploadingAvatar ? "is-busy" : ""}`}>
                      <span>{isUploadingAvatar ? "Uploading…" : userFormData.avatarUrl ? "Change Photo" : "Upload Photo"}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isUploadingAvatar}
                        hidden
                        onChange={(e) => {
                          void handleAvatarUpload(e.target.files?.[0], "user");
                          e.target.value = "";
                        }}
                      />
                    </label>
                    {userFormData.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setUserFormData({ ...userFormData, avatarUrl: "" })}
                        className="wp-link wp-danger text-xs"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Full Name *</label>
                <input
                  type="text"
                  required
                  value={userFormData.name}
                  onChange={(e) => setUserFormData({ ...userFormData, name: e.target.value })}
                  placeholder="e.g. Zaman Apple, Soumitra Rakshit"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Username (for CMS Login) *</label>
                  <input
                    type="text"
                    required
                    value={userFormData.username}
                    onChange={(e) =>
                      setUserFormData({
                        ...userFormData,
                        username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""),
                      })
                    }
                    placeholder="e.g. zaman, soumitra"
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={userFormData.email}
                    onChange={(e) => setUserFormData({ ...userFormData, email: e.target.value })}
                    placeholder="user@bds.org.bd"
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Role / Access Level</label>
                  <select
                    value={userFormData.role}
                    onChange={(e) => {
                      const newRole = e.target.value as AdminRole;
                      setUserFormData({
                        ...userFormData,
                        role: newRole,
                        permissions: DEFAULT_ROLE_PERMISSIONS[newRole],
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  >
                    <option value="Super Admin">Super Admin (Full Unconstrained Access)</option>
                    <option value="Tournament Director">Tournament Director</option>
                    <option value="Notices Editor">Notices Editor</option>
                    <option value="Adjudication Core">Adjudication Core</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Status</label>
                  <select
                    value={userFormData.status}
                    onChange={(e) => setUserFormData({ ...userFormData, status: e.target.value as AdminUser["status"] })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive / Suspended</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Designation / Role Title</label>
                <input
                  type="text"
                  value={userFormData.designation}
                  onChange={(e) => setUserFormData({ ...userFormData, designation: e.target.value })}
                  placeholder="e.g. Tournament Director, Notices Editor"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-300">
                    {editingUserId ? "Update Password (Optional)" : "Security Password *"}
                  </label>
                  <span className="text-xs text-slate-400">
                    {editingUserId ? "Leave blank to retain current" : "Minimum 6 characters"}
                  </span>
                </div>
                <input
                  type="password"
                  value={userFormData.password}
                  onChange={(e) => setUserFormData({ ...userFormData, password: e.target.value })}
                  placeholder={editingUserId ? "•••••••• (Unchanged)" : "Enter initial password"}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono"
                />
              </div>

              {/* Granular Module Visibility & Permission Selector */}
              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block font-bold text-slate-200 text-xs">
                      Module Visibility & Access Permissions
                    </label>
                    <p className="text-xs text-slate-400">
                      {userFormData.role === "Super Admin"
                        ? "Super Admin has unconstrained permissions across all system modules."
                        : "Select exactly which CMS tabs and options this admin can see and operate:"}
                    </p>
                  </div>
                  {userFormData.role !== "Super Admin" && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-bold shrink-0">
                      {userFormData.permissions?.length || 0} Modules Selected
                    </span>
                  )}
                </div>

                {userFormData.role === "Super Admin" ? (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/20 text-amber-300 text-xs font-semibold flex items-center gap-2">
                    
                    <span>Super Admin inherently inherits unconstrained access to all modules, settings, and user administration.</span>
                  </div>
                ) : (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-xs text-slate-400 italic">
                      Non-super admins cannot see or manage other admins, and will only see the options checked below:
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pr-1">
                      {MODULE_METADATA.map((mod) => {
                        const isPermitted = userFormData.permissions?.includes(mod.id);
                        return (
                          <label
                            key={mod.id}
                            className={`p-2.5 rounded-xl border transition cursor-pointer flex items-start gap-2.5 ${
                              isPermitted
                                ? "bg-blue-950/60 border-blue-500/50 text-white shadow-sm"
                                : "bg-slate-900/60 border-white/5 text-slate-400 hover:border-white/20 hover:text-slate-200"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isPermitted}
                              onChange={(e) => {
                                const current = userFormData.permissions || [];
                                const next = e.target.checked
                                  ? [...current, mod.id]
                                  : current.filter((m) => m !== mod.id);
                                setUserFormData({
                                  ...userFormData,
                                  permissions: next,
                                });
                              }}
                              className="mt-0.5 rounded border-slate-700 text-blue-500 focus:ring-blue-400 focus:ring-offset-slate-900"
                            />
                            <div className="min-w-0">
                              <div className="font-bold text-xs leading-tight text-slate-200">
                                {mod.label}
                              </div>
                              <div className="text-xs text-slate-400 truncate mt-0.5">
                                {mod.description}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 sticky bottom-0 bg-[#0B1528] py-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsUserModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white/10 text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shadow-md transition"
                >
                  {editingUserId ? "Save User" : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CREATE / EDIT FORM FIELD QUESTION */}
      {isFieldModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 smooth-backdrop">
          <div className="bg-[#0B1528] rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl border border-white/10 space-y-4 max-h-[92dvh] overflow-y-auto overscroll-contain smooth-modal-entrance">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                
                <span>{editingFieldId ? "Edit Form Question" : "Add Registration Form Question"}</span>
              </h3>
              <button
                onClick={() => setIsFieldModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveField} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-300">Question / Field Label *</label>
                <input
                  type="text"
                  required
                  value={fieldFormData.label}
                  onChange={(e) => setFieldFormData({ ...fieldFormData, label: e.target.value })}
                  placeholder="e.g. Do you require institutional accommodation?"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Field Type</label>
                  <select
                    value={fieldFormData.type}
                    onChange={(e) =>
                      setFieldFormData({ ...fieldFormData, type: e.target.value as FormFieldConfig["type"] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  >
                    <option value="text">Single-line Text</option>
                    <option value="select">Dropdown Selection</option>
                    <option value="textarea">Multi-line Textarea</option>
                    <option value="tel">Phone / WhatsApp</option>
                    <option value="email">Email</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Requirement</label>
                  <select
                    value={fieldFormData.required ? "true" : "false"}
                    onChange={(e) =>
                      setFieldFormData({ ...fieldFormData, required: e.target.value === "true" })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  >
                    <option value="true">Mandatory (Required *)</option>
                    <option value="false">Optional</option>
                  </select>
                </div>
              </div>

              {fieldFormData.type === "select" && (
                <div>
                  <label className="block font-bold mb-1 text-slate-300">
                    Dropdown Options (comma-separated) *
                  </label>
                  <input
                    type="text"
                    value={fieldOptionsText}
                    onChange={(e) => setFieldOptionsText(e.target.value)}
                    placeholder="Option A, Option B, Option C"
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold mb-1 text-slate-300">Input Placeholder</label>
                <input
                  type="text"
                  value={fieldFormData.placeholder}
                  onChange={(e) => setFieldFormData({ ...fieldFormData, placeholder: e.target.value })}
                  placeholder="e.g. Enter full response..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Help / Subtitle Description</label>
                <input
                  type="text"
                  value={fieldFormData.helpText}
                  onChange={(e) => setFieldFormData({ ...fieldFormData, helpText: e.target.value })}
                  placeholder="Brief note explaining why this information is requested"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFieldModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white/10 text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shadow-md transition"
                >
                  {editingFieldId ? "Save Question" : "Add to Form"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* MODAL: INSPECT REGISTRATION DELEGATION DOSSIER */}
      {viewingReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0B1528] rounded-3xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto overscroll-contain border border-white/20 shadow-2xl p-5 sm:p-6 text-white space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-amber-400/20 text-amber-300 border border-amber-400/30">
                    {viewingReg.reference_code}
                  </span>
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-full uppercase ${
                      viewingReg.status === "Confirmed"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : viewingReg.status === "Waitlisted"
                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        : viewingReg.status === "Rejected"
                        ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                        : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                    }`}
                  >
                    {viewingReg.status}
                  </span>
                </div>
                <h3 className="text-lg font-bold font-editorial-en text-white">
                  {viewingReg.team_name}
                </h3>
                <div className="text-xs text-slate-400 font-medium">{viewingReg.institution}</div>
              </div>
              <button
                onClick={() => setViewingReg(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Status Control Bar inside Dossier */}
            <div className="p-3 bg-slate-900 rounded-2xl border border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-slate-400 font-semibold">Update Status:</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    if (viewingReg.id) {
                      cms.changeRegistrationStatus(viewingReg.id, "Confirmed");
                      setViewingReg({ ...viewingReg, status: "Confirmed" });
                      notify("Delegation Confirmed!");
                    }
                  }}
                  className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1 transition ${
                    viewingReg.status === "Confirmed"
                      ? "bg-emerald-500 text-slate-950 shadow"
                      : "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                  }`}
                >
                   Confirm
                </button>
                <button
                  onClick={() => {
                    if (viewingReg.id) {
                      cms.changeRegistrationStatus(viewingReg.id, "Waitlisted");
                      setViewingReg({ ...viewingReg, status: "Waitlisted" });
                      notify("Delegation Waitlisted.");
                    }
                  }}
                  className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1 transition ${
                    viewingReg.status === "Waitlisted"
                      ? "bg-amber-400 text-slate-950 shadow"
                      : "bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
                  }`}
                >
                   Waitlist
                </button>
                <button
                  onClick={() => {
                    if (viewingReg.id) {
                      cms.changeRegistrationStatus(viewingReg.id, "Rejected");
                      setViewingReg({ ...viewingReg, status: "Rejected" });
                      notify("Delegation Rejected.");
                    }
                  }}
                  className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1 transition ${
                    viewingReg.status === "Rejected"
                      ? "bg-rose-500 text-white shadow"
                      : "bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                  }`}
                >
                   Reject
                </button>
              </div>
            </div>

            {/* Delegation Tournament Details */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-slate-900 rounded-2xl border border-white/5 text-xs">
              <div>
                <span className="text-xs uppercase font-bold text-slate-500 block">Tournament</span>
                <strong className="text-white">{viewingReg.tournament_title || "BDS Invitationals 2026"}</strong>
              </div>
              <div>
                <span className="text-xs uppercase font-bold text-slate-500 block">Category Division</span>
                <strong className="text-amber-400">{viewingReg.division}</strong>
              </div>
              <div>
                <span className="text-xs uppercase font-bold text-slate-500 block">Submission Date</span>
                <strong className="text-slate-300">
                  {viewingReg.created_at
                    ? new Date(viewingReg.created_at).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })
                    : "Official Record"}
                </strong>
              </div>
            </div>

            {/* Roster Information */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Delegation Roster</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {/* Team Leader */}
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-white/5 space-y-1.5">
                  <div className="text-xs font-bold text-amber-400 uppercase">Team Leader / Speaker 1</div>
                  <div className="font-bold text-sm text-white">{viewingReg.team_leader_name}</div>
                  <div className="text-slate-300 flex items-center gap-1.5 pt-1">
                    
                    <a href={`mailto:${viewingReg.leader_email}`} className="text-blue-400 hover:underline">
                      {viewingReg.leader_email}
                    </a>
                  </div>
                  <div className="text-slate-300 flex items-center gap-1.5">
                    
                    <a href={`tel:${viewingReg.leader_phone}`} className="text-blue-400 hover:underline">
                      {viewingReg.leader_phone}
                    </a>
                  </div>
                </div>

                {/* Speaker 2 */}
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-white/5 space-y-1">
                  <div className="text-xs font-bold text-slate-400 uppercase">Speaker 2</div>
                  <div className="font-bold text-sm text-white">{viewingReg.speaker_2_name}</div>
                  <div className="text-xs text-slate-400">Institutional Substantive Speaker</div>
                </div>

                {/* Speaker 3 */}
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-white/5 space-y-1">
                  <div className="text-xs font-bold text-slate-400 uppercase">Speaker 3 / Whip</div>
                  <div className="font-bold text-sm text-white">{viewingReg.speaker_3_name}</div>
                  <div className="text-xs text-slate-400">Institutional Substantive Speaker</div>
                </div>

                {/* Adjudicator */}
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-white/5 space-y-1">
                  <div className="text-xs font-bold text-purple-400 uppercase">Accompanying Adjudicator</div>
                  <div className="font-bold text-sm text-white">
                    {viewingReg.adjudicator_name || "N/A (No institutional adjudicator listed)"}
                  </div>
                  <div className="text-xs text-slate-400">
                    {viewingReg.adjudicator_name ? "Institutional Slot Covered" : "Exempt / External Adjudication"}
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Slip / Slip Attachment */}
            {viewingReg.payment_slip_url && (
              <div className="p-4 bg-slate-900 rounded-2xl border border-white/5 space-y-2 text-xs">
                <div className="text-xs uppercase font-bold text-slate-400 flex items-center gap-1.5">
                   Payment & Verification Document
                </div>
                <div className="flex items-center justify-between gap-3 bg-black/40 p-3 rounded-xl border border-white/5">
                  <div className="truncate text-slate-300 font-mono text-xs">
                    {viewingReg.payment_slip_url}
                  </div>
                  <a
                    href={viewingReg.payment_slip_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center gap-1 shrink-0 transition"
                  >
                    
                    <span>Open Attachment</span>
                  </a>
                </div>
              </div>
            )}

            {/* Custom Field Answers */}
            {viewingReg.custom_answers && Object.keys(viewingReg.custom_answers).length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Custom Registration Form Responses
                </h4>
                <div className="p-3 bg-slate-900 rounded-2xl border border-white/5 space-y-2 text-xs">
                  {Object.entries(viewingReg.custom_answers).map(([key, val]) => {
                    const strVal = Array.isArray(val) ? val.join(", ") : String(val ?? "");
                    const parts = strVal.split(",").map((s) => s.trim()).filter(Boolean);
                    const hasUrls = parts.length > 0 && parts.every((p) => p.startsWith("http://") || p.startsWith("https://") || p.startsWith("/uploads/"));
                    return (
                      <div key={key} className="flex justify-between gap-2 border-b border-white/5 pb-1.5">
                        <span className="text-slate-400 font-semibold">{key}:</span>
                        {hasUrls ? (
                          <div className="flex flex-wrap gap-2 justify-end">
                            {parts.map((url, idx) => (
                              <a
                                key={idx}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-emerald-400 hover:underline font-semibold"
                              >
                                View file{parts.length > 1 ? ` ${idx + 1}` : ""}
                              </a>
                            ))}
                          </div>
                        ) : (
                          <span className="text-white font-medium text-right">{strVal}</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="pt-2 flex items-center justify-between gap-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Delete registration ${viewingReg.reference_code}?`)) {
                    if (viewingReg.id) {
                      cms.deleteRegistration(viewingReg.id);
                      setViewingReg(null);
                      notify(`Deleted registration ${viewingReg.reference_code}.`);
                    }
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1.5 transition"
              >
                
                <span>Delete Delegation</span>
              </button>

              <button
                type="button"
                onClick={() => setViewingReg(null)}
                className="px-5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs transition"
              >
                Close Dossier
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: INSPECT INCOMING INQUIRY MESSAGE */}
      {viewingInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0B1528] rounded-3xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto overscroll-contain border border-white/20 shadow-2xl p-5 sm:p-6 text-white space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-bold px-2.5 py-0.5 rounded-full uppercase ${
                      viewingInquiry.status === "Unread"
                        ? "bg-blue-500/20 text-blue-300 border border-blue-500/40"
                        : viewingInquiry.status === "In Review"
                        ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                        : viewingInquiry.status === "Resolved"
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : "bg-slate-700/50 text-slate-400 border border-slate-600"
                    }`}
                  >
                    {viewingInquiry.status}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-white/10 text-slate-300">
                    {viewingInquiry.inquiryType}
                  </span>
                </div>
                <h3 className="text-lg font-bold font-editorial-en text-amber-300">
                  {viewingInquiry.subject}
                </h3>
                <div className="text-xs text-slate-400">
                  Received on{" "}
                  {new Date(viewingInquiry.timestamp).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "long",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
              <button
                onClick={() => setViewingInquiry(null)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Status Control Bar inside Inquiry Modal */}
            <div className="p-3 bg-slate-900 rounded-2xl border border-white/5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-slate-400 font-semibold">Triage Status:</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => {
                    cms.updateInquiryStatus(viewingInquiry.id, "In Review");
                    setViewingInquiry({ ...viewingInquiry, status: "In Review" });
                    notify("Inquiry marked In Review.");
                  }}
                  className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1 transition ${
                    viewingInquiry.status === "In Review"
                      ? "bg-amber-400 text-slate-950 shadow"
                      : "bg-amber-500/20 text-amber-300 hover:bg-amber-500/30"
                  }`}
                >
                   In Review
                </button>
                <button
                  onClick={() => {
                    cms.updateInquiryStatus(viewingInquiry.id, "Resolved");
                    setViewingInquiry({ ...viewingInquiry, status: "Resolved" });
                    notify("Inquiry marked as Resolved!");
                  }}
                  className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1 transition ${
                    viewingInquiry.status === "Resolved"
                      ? "bg-emerald-500 text-slate-950 shadow"
                      : "bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30"
                  }`}
                >
                   Resolved
                </button>
                <button
                  onClick={() => {
                    cms.updateInquiryStatus(viewingInquiry.id, "Archived");
                    setViewingInquiry({ ...viewingInquiry, status: "Archived" });
                    notify("Inquiry moved to archive.");
                  }}
                  className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1 transition ${
                    viewingInquiry.status === "Archived"
                      ? "bg-slate-600 text-white shadow"
                      : "bg-slate-700/50 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  Archive
                </button>
              </div>
            </div>

            {/* Sender Dossier */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-slate-900 rounded-2xl border border-white/5 text-xs">
              <div className="space-y-1">
                <span className="text-xs uppercase font-bold text-slate-500 block">Sender Name</span>
                <strong className="text-white text-sm block">{viewingInquiry.fullName}</strong>
                <span className="text-slate-400">{viewingInquiry.specifyYourQuery || viewingInquiry.inquiryType}</span>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs uppercase font-bold text-slate-500 block">Contact Information</span>
                <div className="flex items-center gap-1.5 text-slate-300">
                  
                  <a href={`mailto:${viewingInquiry.email}`} className="text-blue-400 hover:underline">
                    {viewingInquiry.email}
                  </a>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  
                  <a href={`tel:${viewingInquiry.phone}`} className="text-blue-400 hover:underline">
                    {viewingInquiry.phone}
                  </a>
                </div>
              </div>
            </div>

            {/* Message Body */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">Message Body</h4>
              <div className="p-4 bg-slate-900/90 rounded-2xl border border-white/5 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap font-sans">
                {viewingInquiry.message}
              </div>
            </div>

            {/* Actions Bar */}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  if (confirm(`Delete message from ${viewingInquiry.fullName}?`)) {
                    cms.deleteInquiry(viewingInquiry.id);
                    setViewingInquiry(null);
                    notify("Inquiry deleted.");
                  }
                }}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1.5 transition"
              >
                
                <span>Delete Message</span>
              </button>

              <div className="flex items-center gap-2">
                <a
                  href={`tel:${viewingInquiry.phone}`}
                  className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition"
                >
                  
                  <span>Call Sender</span>
                </a>
                <a
                  href={`mailto:${viewingInquiry.email}?subject=Re: ${encodeURIComponent(viewingInquiry.subject)}`}
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md transition"
                >
                  
                  <span>Reply via Email</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
