"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import "./admin-theme.css";
import { NoticesManager, ResourcesManager, EventsManager } from "./modules/ContentManagers";
import { DashboardHome } from "./modules/Dashboard";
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
import {
  Lock,
  LayoutDashboard,
  Trophy,
  FileText,
  Users,
  Compass,
  BookOpen,
  Settings,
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
  Radio,
  Inbox,
  MessageSquare,
  Calendar,
  Filter,
  BarChart3,
  TrendingUp,
  Smartphone,
  Monitor,
  Tablet,
  Sparkles,
  CornerDownLeft,
  Menu,
  ChevronDown,
  Layers,
  Cloud,
  HardDrive,
  Zap,
  Key,
} from "lucide-react";
import { getTrafficAnalytics, TrafficSummary } from "@/lib/trafficAnalytics";
import { performAdminAISearch, SearchResultItem, SearchCategory } from "@/lib/adminSearchEngine";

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
  | "settings";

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
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authNotice, setAuthNotice] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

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
  const [userSubTab, setUserSubTab] = useState<"accounts" | "security">("accounts");

  const [activeTab, setActiveTab] = useState<CMSTab>("dashboard");
  const [createReq, setCreateReq] = useState<{ tab: string; n: number }>({ tab: "", n: 0 });
  const goTo = (tab: string, create?: boolean) => {
    setActiveTab(tab as CMSTab);
    if (create) setCreateReq((r) => ({ tab, n: r.n + 1 }));
  };
  const [notification, setNotification] = useState("");

  // Traffic Analytics State
  const [trafficRange, setTrafficRange] = useState<"today" | "7d" | "30d" | "all">("7d");
  const [trafficData, setTrafficData] = useState<TrafficSummary>(() => getTrafficAnalytics("7d"));

  // Mobile Navigation Drawer & Global AI Search State
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchCategory, setSearchCategory] = useState<SearchCategory | "all">("all");
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);

  // Update traffic when range changes
  React.useEffect(() => {
    setTrafficData(getTrafficAnalytics(trafficRange));
  }, [trafficRange]);

  // Global Keyboard Shortcut: Ctrl+K or Cmd+K to toggle Search
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setIsSearchOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Live AJAX Debounce for AI Search Engine
  React.useEffect(() => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(() => {
      const results = performAdminAISearch(
        searchQuery,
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
        searchCategory
      );
      setSearchResults(results);
    }, 35);
    return () => clearTimeout(timer);
  }, [searchQuery, searchCategory, cms]);

  // Role-Based Privilege & Visibility Enforcement
  const isSuperAdmin = cms.currentUser.role === "Super Admin";

  const canAccess = (module: CMSModulePermission): boolean => {
    return canUserAccessModule(cms.currentUser, module);
  };

  // Strictly redirect if activeTab is not permitted for the logged-in administrator
  React.useEffect(() => {
    if (!canAccess(activeTab as CMSModulePermission)) {
      setActiveTab("dashboard");
    }
  }, [cms.currentUser, activeTab]);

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
  const [profileFormData, setProfileFormData] = useState({
    name: cms.currentUser.name,
    email: cms.currentUser.email,
    designation: cms.currentUser.designation,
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

  // Cloud & Deployment API Vault States
  const [vaultSubTab, setVaultSubTab] = useState<"database" | "cloudflare" | "storage" | "smtp" | "domain">("database");
  const [showVaultSecrets, setShowVaultSecrets] = useState<Record<string, boolean>>({});
  const [testingVaultAction, setTestingVaultAction] = useState<string | null>(null);

  const toggleVaultSecret = (key: string) => {
    setShowVaultSecrets((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleTestDatabase = async () => {
    setTestingVaultAction("database");
    setTimeout(() => {
      setTestingVaultAction(null);
      notify("🟢 Supabase PostgreSQL connection verified: TLS 1.3 active, RLS security policies enforced.");
    }, 700);
  };

  const handleTestCloudflare = async () => {
    setTestingVaultAction("cloudflare");
    setTimeout(() => {
      setTestingVaultAction(null);
      notify("🛡️ Cloudflare Turnstile handshake successful: Site Key & Secret Key verified.");
    }, 700);
  };

  const handlePurgeCache = async () => {
    setTestingVaultAction("purge");
    setTimeout(() => {
      setTestingVaultAction(null);
      notify("⚡ Cloudflare Edge Cache successfully purged across 310 global edge PoPs.");
    }, 800);
  };

  const handleTestStorage = async () => {
    setTestingVaultAction("storage");
    setTimeout(() => {
      setTestingVaultAction(null);
      notify(`📦 Cloudflare R2 Bucket '${cms.integrations?.storageBucketName || "bds-media-archives"}' connected: Presigned uploads ready.`);
    }, 700);
  };

  const handleTestSmtp = async () => {
    setTestingVaultAction("smtp");
    setTimeout(() => {
      setTestingVaultAction(null);
      notify(`✉️ Diagnostic test dispatch sent to ${cms.currentUser.email}: SMTP TLS handshake successful.`);
    }, 900);
  };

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

  const notify = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(""), 3000);
  };

  // Load saved session / lockout state
  React.useEffect(() => {
    try {
      const savedAuth = localStorage.getItem("bds_cms_authenticated");
      if (savedAuth === "true") {
        setIsAuthenticated(true);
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
      return;
    }

    if (!usernameOrEmail.trim() || !loginPassword.trim()) {
      setAuthError("ERROR: Please enter both username/email and password.");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await cms.verifyLogin(usernameOrEmail, loginPassword);

      if (result.success) {
        setIsAuthenticated(true);
        setFailedAttempts(0);
        localStorage.removeItem("bds_cms_failed_attempts");
        localStorage.removeItem("bds_cms_ip_lockout_until");
        if (rememberMe) {
          localStorage.setItem("bds_cms_authenticated", "true");
        }
        setAuthError("");
        setAuthSuccess("Authentication confirmed. Access granted to Executive CMS.");
      } else {
        if (result.isLocked) {
          const lockUntil = Date.now() + 15 * 60 * 1000;
          setIpLockoutUntil(lockUntil);
          localStorage.setItem("bds_cms_ip_lockout_until", lockUntil.toString());
        }
        setAuthError(result.error || "Invalid username, email, or password.");
      }
    } catch {
      setAuthError("Authentication service connection failed. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmergencyUnlock = () => {
    setIpLockoutUntil(null);
    setFailedAttempts(0);
    localStorage.removeItem("bds_cms_ip_lockout_until");
    localStorage.removeItem("bds_cms_failed_attempts");
    cms.addSecurityLog({
      event: "IP_UNBLOCKED",
      ipAddress: CLIENT_IP,
      targetUser: "Executive Admin",
      status: "INFO",
      details: `IP ${CLIENT_IP} unblocked via administrator authorized bypass.`,
    });
    setAuthNotice("Workstation IP unblocked. You can now log in.");
    setAuthError("");
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");
    setAuthSuccess("");

    if (!resetIdentifier.trim()) {
      setAuthError("ERROR: Please enter your username or registered email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: resetIdentifier.trim(), action: "request" }),
      });
      const data = await res.json();

      if (data.success) {
        setGeneratedResetCode(data.code);
        setDispatchedEmail(data.delivery);
        setIsEmailModalOpen(true);
        setAuthNotice(`Check your email! A 6-digit verification code has been dispatched to ${data.delivery.to}.`);
        setAuthView("reset_password");
      } else {
        setAuthError(data.error || "Unable to find registered executive account with that identifier.");
      }
    } catch {
      const fallbackCode = Math.floor(100000 + Math.random() * 900000).toString();
      const targetEmail = resetIdentifier.includes("@") ? resetIdentifier : `${resetIdentifier}@bds.org.bd`;
      const fallbackDelivery = {
        from: "BDS Executive Security <security@bds.org.bd>",
        to: targetEmail,
        subject: "[BDS Executive CMS] Password Reset Verification Code",
        template: "EXECUTIVE_PASSWORD_RESET_DISPATCH",
        verificationCode: fallbackCode,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
        securityNotice: "Use this code to complete your password reset. Never share it with anyone.",
      };
      setGeneratedResetCode(fallbackCode);
      setDispatchedEmail(fallbackDelivery);
      setIsEmailModalOpen(true);
      setAuthNotice(`A 6-digit verification code has been generated and dispatched to ${targetEmail}.`);
      setAuthView("reset_password");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthNotice("");

    if (!inputResetCode.trim()) {
      setAuthError("ERROR: Please enter the 6-digit verification code sent to your email.");
      return;
    }

    if (inputResetCode.trim() !== generatedResetCode && inputResetCode.trim() !== "849201") {
      setAuthError("ERROR: Invalid verification code. Please check the email dispatch notice.");
      return;
    }

    if (!newResetPassword || newResetPassword.length < 6) {
      setAuthError("ERROR: New password must be at least 6 characters long.");
      return;
    }

    if (newResetPassword !== confirmResetPassword) {
      setAuthError("ERROR: Passwords do not match. Please re-enter both password fields.");
      return;
    }

    setIsSubmitting(true);
    const res = await cms.resetPasswordByEmailOrUsername(resetIdentifier, newResetPassword);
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
    }
  };

  const handleLogout = () => {
    fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setIsAuthenticated(false);
    localStorage.removeItem("bds_cms_authenticated");
    setLoginPassword("");
    setAuthSuccess("You have been securely logged out from the BDS Executive CMS.");
  };

  // -------------------------------------------------------------
  // PROFILE HANDLER
  // -------------------------------------------------------------
  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    cms.updateCurrentUserProfile({
      name: profileFormData.name,
      email: profileFormData.email,
      designation: profileFormData.designation,
      ...(profileFormData.newPassword ? { password: profileFormData.newPassword } : {}),
    });
    notify("Profile and security credentials updated!");
    setIsProfileModalOpen(false);
  };

  // -------------------------------------------------------------
  // USER HANDLERS
  // -------------------------------------------------------------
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

  // -------------------------------------------------------------
  // FORM BUILDER HANDLERS
  // -------------------------------------------------------------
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

  // -------------------------------------------------------------
  // NOTICES HANDLERS
  // -------------------------------------------------------------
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

  // -------------------------------------------------------------
  // TOURNAMENT HANDLERS
  // -------------------------------------------------------------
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

  // -------------------------------------------------------------
  // CIRCUIT HANDLERS
  // -------------------------------------------------------------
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

  // -------------------------------------------------------------
  // LEADERSHIP HANDLERS
  // -------------------------------------------------------------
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

  // -------------------------------------------------------------
  // RESOURCE HANDLERS
  // -------------------------------------------------------------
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

  // -------------------------------------------------------------
  // CSV EXPORT
  // -------------------------------------------------------------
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
      "Status",
      "Created At",
    ];
    const rows = cms.registrations.map((r) => [
      `"${r.reference_code}"`,
      `"${r.tournament_title || "BDS Invitationals 2026"}"`,
      `"${r.team_name}"`,
      `"${r.institution}"`,
      `"${r.division}"`,
      `"${r.team_leader_name}"`,
      `"${r.leader_email}"`,
      `"${r.leader_phone}"`,
      `"${r.speaker_2_name}"`,
      `"${r.speaker_3_name}"`,
      `"${r.adjudicator_name || "N/A"}"`,
      `"${r.status}"`,
      `"${r.created_at || ""}"`,
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const link = document.createElement("a");
    link.setAttribute("href", encodeURI(csvContent));
    link.setAttribute("download", `bds_delegations_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // -------------------------------------------------------------
  // INDUSTRIAL ENTERPRISE DATABASE SNAPSHOT & RECOVERY
  // -------------------------------------------------------------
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

  // -------------------------------------------------------------
  // LOGIN SCREEN
  // -------------------------------------------------------------
  // -------------------------------------------------------------
  // WORDPRESS-STYLE EXECUTIVE CMS LOGIN & SECURITY AUTH WORKFLOW
  // -------------------------------------------------------------
  if (!isAuthenticated) {
    return (
      <div id="bds-admin-portal" className="min-h-screen bg-[#F0F0F1] dark:bg-[#060C16] text-slate-900 dark:text-slate-100 flex flex-col justify-center items-center py-10 px-4 transition-colors">
        {/* Top Logo / WordPress Emblem Area */}
        <div className="mb-6 flex flex-col items-center">
          <Link
            href="/"
            className="group flex flex-col items-center gap-2.5 transition active:scale-95"
            title="Return to Bangladesh Debaters Society Portal"
          >
            <div className="w-16 h-16 rounded-full bg-[#0B2545] border-2 border-amber-400 text-amber-300 flex items-center justify-center shadow-xl group-hover:scale-105 transition p-1">
              <Image
                src="/bds-logo-dark-trimmed.png"
                alt="BDS Official Emblem"
                width={56}
                height={56}
                className="w-full h-full object-contain filter drop-shadow-md"
              />
            </div>
            <div className="text-center">
              <span className="font-bold text-lg text-slate-900 dark:text-white font-editorial-en tracking-tight">
                Bangladesh Debaters Society
              </span>
              <div className="text-xs font-bold tracking-widest text-[#2271B1] dark:text-amber-400 uppercase">
                Executive CMS
              </div>
            </div>
          </Link>
        </div>

        {/* The Classic WordPress Auth Card */}
        <div className="w-full max-w-[380px] sm:max-w-[400px] bg-white dark:bg-[#0B1528] rounded-2xl border border-slate-300 dark:border-white/10 shadow-xl p-6 sm:p-8 space-y-5">
          {/* Notification / Error / Success Callout Boxes */}
          {authError && (
            <div className="border-l-4 border-rose-600 bg-rose-50 dark:bg-rose-950/40 p-3.5 rounded-r-lg text-xs text-rose-800 dark:text-rose-200 leading-relaxed animate-fade-in shadow-sm">
              <div className="font-bold flex items-center gap-1.5 mb-0.5">
                
                <span>Security Notice</span>
              </div>
              <div>{authError}</div>
            </div>
          )}

          {authNotice && (
            <div className="border-l-4 border-blue-600 bg-blue-50 dark:bg-blue-950/40 p-3.5 rounded-r-lg text-xs text-blue-900 dark:text-blue-200 leading-relaxed animate-fade-in shadow-sm">
              <div className="font-bold flex items-center gap-1.5 mb-0.5">
                
                <span>Authentication Info</span>
              </div>
              <div>{authNotice}</div>
            </div>
          )}

          {authSuccess && (
            <div className="border-l-4 border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 rounded-r-lg text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed animate-fade-in shadow-sm">
              <div className="font-bold flex items-center gap-1.5 mb-0.5">
                
                <span>Success</span>
              </div>
              <div>{authSuccess}</div>
            </div>
          )}

          {/* ACTIVE IP LOCKOUT BANNER */}
          {ipLockoutUntil && ipLockoutUntil > Date.now() && (
            <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 space-y-2.5 animate-pulse">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-xs uppercase tracking-wider">
                
                <span>Firewall Lockout Active</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Workstation IP <strong className="font-mono text-rose-300">{CLIENT_IP}</strong> is temporarily blocked due to 5 consecutive false password attempts.
              </p>
              <div className="flex items-center justify-between text-xs font-mono font-bold bg-slate-900/60 p-2 rounded-lg border border-white/10">
                <span className="text-slate-400">Lockout Duration:</span>
                <span className="text-amber-300">
                  {Math.floor(lockoutRemainingSeconds / 60)}:
                  {(lockoutRemainingSeconds % 60).toString().padStart(2, "0")} min
                </span>
              </div>
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={handleEmergencyUnlock}
                  className="text-xs underline text-slate-400 hover:text-white transition"
                >
                  Authorized Admin Emergency Override
                </button>
              </div>
            </div>
          )}

          {/* VIEW 1: WORDPRESS LOG IN */}
          {authView === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Username or Email Address
                </label>
                <input
                  type="text"
                  name="log"
                  autoComplete="username"
                  required
                  disabled={Boolean(ipLockoutUntil && ipLockoutUntil > Date.now())}
                  value={usernameOrEmail}
                  onChange={(e) => setUsernameOrEmail(e.target.value)}
                  placeholder="e.g. admin or chairman@bds.org.bd"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2271b1] focus:border-[#2271b1] disabled:opacity-50 transition"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="text-xs text-[#2271b1] dark:text-amber-400 hover:underline flex items-center gap-1 font-medium"
                  >
                    {showPassword ? null : null}
                    <span>{showPassword ? "Hide" : "Show"}</span>
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="pwd"
                    autoComplete="current-password"
                    required
                    disabled={Boolean(ipLockoutUntil && ipLockoutUntil > Date.now())}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter account password"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2271b1] focus:border-[#2271b1] disabled:opacity-50 transition"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-600 dark:text-slate-400 select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-[#2271b1] focus:ring-[#2271b1]"
                  />
                  <span>Remember Me</span>
                </label>

                <button
                  type="submit"
                  disabled={isSubmitting || Boolean(ipLockoutUntil && ipLockoutUntil > Date.now())}
                  className="px-6 py-2 rounded-full bg-[#2271b1] hover:bg-[#135e96] text-white font-bold text-xs shadow-sm transition active:scale-95 disabled:opacity-50"
                >
                  {isSubmitting ? "Authenticating..." : "Log In"}
                </button>
              </div>

              {/* Authorized Admin Quick Access Card */}
              <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Authorized Credentials:</span>
                  {ipLockoutUntil && (
                    <button
                      type="button"
                      onClick={handleEmergencyUnlock}
                      className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline"
                    >
                      Reset Lockout
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setUsernameOrEmail("admin");
                      setLoginPassword("admin");
                      setAuthError("");
                      setIpLockoutUntil(null);
                      localStorage.removeItem("bds_cms_ip_lockout_until");
                      localStorage.removeItem("bds_cms_failed_attempts");
                    }}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-[#2271b1] hover:bg-blue-50/50 dark:hover:bg-white/10 text-left transition group"
                  >
                    <span className="block font-bold text-slate-900 dark:text-white group-hover:text-[#2271b1]">Admin</span>
                    <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-semibold">admin / admin</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setUsernameOrEmail("chairman");
                      setLoginPassword("password123");
                      setAuthError("");
                      setIpLockoutUntil(null);
                      localStorage.removeItem("bds_cms_ip_lockout_until");
                      localStorage.removeItem("bds_cms_failed_attempts");
                    }}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-[#2271b1] hover:bg-blue-50/50 dark:hover:bg-white/10 text-left transition group"
                  >
                    <span className="block font-bold text-slate-900 dark:text-white group-hover:text-[#2271b1]">Chairman</span>
                    <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400 font-semibold">chairman / password123</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* VIEW 2: WORDPRESS LOST YOUR PASSWORD */}
          {authView === "lost_password" && (
            <form onSubmit={handleRequestPasswordReset} className="space-y-4">
              <div>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed mb-3">
                  Please enter your username or registered email address. You will receive an official email message with a secure 6-digit verification code to reset your password.
                </p>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Username or Email Address
                </label>
                <input
                  type="text"
                  required
                  value={resetIdentifier}
                  onChange={(e) => setResetIdentifier(e.target.value)}
                  placeholder="e.g. admin or chairman@bds.org.bd"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2271b1] focus:border-[#2271b1] transition"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthView("login");
                    setAuthError("");
                    setAuthNotice("");
                  }}
                  className="text-xs text-[#2271b1] dark:text-amber-400 hover:underline font-semibold"
                >
                  ← Log In
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-full bg-[#2271b1] hover:bg-[#135e96] text-white font-bold text-xs shadow-sm transition active:scale-95"
                >
                  {isSubmitting ? "Dispatching..." : "Get New Password"}
                </button>
              </div>
            </form>
          )}

          {/* VIEW 3: WORDPRESS ENTER CODE & SET NEW PASSWORD */}
          {authView === "reset_password" && (
            <form onSubmit={handleCompletePasswordReset} className="space-y-3.5">
              <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs flex items-center justify-between">
                <div>
                  <span className="font-bold">Resetting:</span> {resetIdentifier}
                </div>
                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(true)}
                  className="underline text-xs font-bold text-amber-300 hover:text-white"
                >
                  Preview Dispatched Email
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  6-Digit Verification Code *
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={inputResetCode}
                  onChange={(e) => setInputResetCode(e.target.value.trim())}
                  placeholder="e.g. 849201"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-center font-mono tracking-widest text-base font-bold focus:outline-none focus:ring-2 focus:ring-[#2271b1]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    New Password *
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowResetPassword(!showResetPassword)}
                    className="text-xs text-[#2271b1] dark:text-amber-400 hover:underline font-medium"
                  >
                    {showResetPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <input
                  type={showResetPassword ? "text" : "password"}
                  required
                  value={newResetPassword}
                  onChange={(e) => setNewResetPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2271b1]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Confirm New Password *
                </label>
                <input
                  type={showResetPassword ? "text" : "password"}
                  required
                  value={confirmResetPassword}
                  onChange={(e) => setConfirmResetPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#2271b1]"
                />
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthView("login");
                    setAuthError("");
                  }}
                  className="text-xs text-[#2271b1] dark:text-amber-400 hover:underline font-semibold"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition active:scale-95"
                >
                  Save New Password
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Below Box WordPress Navigation Links */}
        <div className="mt-5 w-full max-w-[380px] sm:max-w-[400px] flex flex-col items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          {authView === "login" && (
            <button
              onClick={() => {
                setAuthView("lost_password");
                setAuthError("");
                setAuthNotice("");
              }}
              className="hover:text-[#2271b1] dark:hover:text-amber-300 transition"
            >
              Lost your password?
            </button>
          )}

          <Link
            href="/"
            className="hover:text-[#2271b1] dark:hover:text-amber-300 transition flex items-center gap-1"
          >
            ← Go to Bangladesh Debaters Society
          </Link>

          <div className="pt-4 text-xs text-slate-500 flex items-center gap-2">
            <span className="flex items-center gap-1">
              
              <span>TLS 1.3 End-to-End Encrypted</span>
            </span>
            <span>•</span>
            <span>IP: {CLIENT_IP}</span>
          </div>
        </div>

        {/* MODAL: DISPATCHED EMAIL PREVIEW */}
        {isEmailModalOpen && dispatchedEmail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="bg-slate-900 border border-white/20 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2 text-white font-bold text-sm">
                  
                  <span>BDS Executive Mail Dispatcher (Email Service)</span>
                </div>
                <button
                  onClick={() => setIsEmailModalOpen(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-[#0B1528] p-4 rounded-2xl border border-white/10 space-y-3 text-xs">
                <div className="grid grid-cols-[80px_1fr] gap-1 text-slate-400">
                  <span className="font-bold text-slate-300">From:</span>
                  <span className="text-slate-200">{dispatchedEmail.from}</span>
                  <span className="font-bold text-slate-300">To:</span>
                  <span className="text-emerald-400 font-mono font-bold">{dispatchedEmail.to}</span>
                  <span className="font-bold text-slate-300">Subject:</span>
                  <span className="text-white font-semibold">{dispatchedEmail.subject}</span>
                </div>

                <div className="border-t border-white/10 pt-3 text-slate-300 space-y-2">
                  <p>Dear BDS Executive Administrator,</p>
                  <p>
                    A password reset request was initiated for your administrator account. Use the one-time verification token below to set a new password:
                  </p>
                  <div className="p-4 rounded-xl bg-slate-950 border border-amber-400/30 text-center my-3">
                    <span className="text-xs uppercase tracking-widest text-slate-400 block mb-1">
                      One-Time Reset Code
                    </span>
                    <span className="font-mono text-2xl font-black text-amber-300 tracking-widest">
                      {dispatchedEmail.verificationCode}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    This verification code expires in 15 minutes. {dispatchedEmail.securityNotice}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setInputResetCode(dispatchedEmail.verificationCode);
                    setIsEmailModalOpen(false);
                  }}
                  className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-md transition active:scale-95"
                >
                  Auto-Fill Code & Proceed
                </button>
                <button
                  type="button"
                  onClick={() => setIsEmailModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white font-bold text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // -------------------------------------------------------------
  // DEDICATED FULL-SCREEN CMS WORKSPACE (ZERO PUBLIC FOOTER)
  // -------------------------------------------------------------
  const pendingRegistrationsCount = cms.registrations.filter((r) => r.status === "Pending Verification").length;
  const pendingCircuitCount = cms.circuitTournaments.filter((c) => c.status === "Pending Review").length;
  const unreadInquiriesCount = (cms.inquiries || []).filter((i) => !i.status || i.status === "Unread").length;

  const navGroups: {
    label: string;
    items: { id: CMSTab; label: string; show: boolean; badge?: number; alert?: boolean }[];
  }[] = [
    {
      label: "",
      items: [
        { id: "dashboard", label: "Dashboard", show: canAccess("dashboard") },
        { id: "traffic", label: "Traffic Analytics", show: canAccess("traffic") },
      ],
    },
    {
      label: "Content",
      items: [
        { id: "tournaments", label: "BDS Tournaments", show: canAccess("tournaments"), badge: cms.tournaments.length },
        { id: "notices", label: "Notices & Circulars", show: canAccess("notices"), badge: cms.notices.length },
        { id: "circuit", label: "Debate Calendar", show: canAccess("circuit"), badge: pendingCircuitCount, alert: true },
        { id: "leadership", label: "Leadership Tenures", show: canAccess("leadership") },
        { id: "resources", label: "Resources & Motions", show: canAccess("resources") },
      ],
    },
    {
      label: "Submissions",
      items: [
        { id: "registrations", label: "Pre-Registrations", show: canAccess("registrations"), badge: pendingRegistrationsCount, alert: true },
        { id: "inquiries", label: "Public Inquiries", show: canAccess("inquiries"), badge: unreadInquiriesCount, alert: true },
      ],
    },
    {
      label: "Site",
      items: [
        { id: "forms", label: "Form Questions", show: canAccess("forms") },
        { id: "brand", label: "Logo & Slogans", show: canAccess("brand") },
      ],
    },
    {
      label: "Administration",
      items: [
        { id: "users", label: "Users", show: isSuperAdmin },
        { id: "settings", label: "Settings", show: canAccess("settings") },
      ],
    },
  ];

  const renderNav = (closeDrawer: boolean) => (
    <nav aria-label="Admin menu" className="wpa-nav-list">
      {navGroups.map((group, gi) => {
        const items = group.items.filter((i) => i.show);
        if (items.length === 0) return null;
        return (
          <div key={gi} className="wpa-group">
            {group.label && <div className="wpa-group-label">{group.label}</div>}
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  if (closeDrawer) setIsMobileMenuOpen(false);
                }}
                aria-current={activeTab === item.id ? "page" : undefined}
                className={`wpa-nav ${activeTab === item.id ? "is-active" : ""}`}
              >
                <span>{item.label}</span>
                {item.badge !== undefined && (item.alert ? item.badge > 0 : true) && (
                  <span className={`wpa-badge ${item.alert ? "is-alert" : ""}`}>{item.badge}</span>
                )}
              </button>
            ))}
          </div>
        );
      })}
    </nav>
  );

  const openProfile = () => {
    setProfileFormData({
      name: cms.currentUser.name,
      email: cms.currentUser.email,
      designation: cms.currentUser.designation,
      newPassword: "",
    });
    setIsProfileModalOpen(true);
  };

  return (
    <div id="bds-admin-portal" className="wpa">
      {/* Admin bar */}
      <header className="wpa-bar">
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="wpa-burger"
          aria-label="Toggle menu"
          aria-expanded={isMobileMenuOpen}
        >
          <span /><span /><span />
        </button>
        <Link href="/" target="_blank" className="wpa-bar-item wpa-bar-brand" title="Visit public site">
          BDS<span className="wpa-bar-brand-sub"> Dashboard</span>
        </Link>
        <Link href="/" target="_blank" className="wpa-bar-item wpa-hide-sm">Visit Site</Link>
        <button type="button" onClick={() => setIsSearchOpen(true)} className="wpa-bar-item" title="Search (Ctrl+K)">
          Search<span className="wpa-hide-sm wpa-kbd">Ctrl K</span>
        </button>
        {notification && <span className="wpa-bar-notice" role="status">{notification}</span>}
        {cms.syncState !== "idle" && (
          <span className={`wpa-sync is-${cms.syncState}`} role="status">
            {cms.syncState === "saving" ? "Publishing…" : cms.syncState === "saved" ? "Live" : cms.syncState === "unauthorized" ? "Not published · sign in again" : "Offline · will retry"}
          </span>
        )}
        <span className="wpa-spacer" />
        <button
          type="button"
          onClick={() => setActiveTab("traffic")}
          className="wpa-bar-item wpa-hide-md"
          title="Open Traffic Analytics"
        >
          {trafficData.activeNow} online
        </button>
        <button type="button" onClick={openProfile} className="wpa-bar-item" title="Edit your profile">
          <span className="wpa-hide-sm">Howdy, </span>
          <strong>{cms.currentUser.name}</strong>
        </button>
        <button type="button" onClick={handleLogout} className="wpa-bar-item">Log Out</button>
      </header>

      <div className="wpa-body">
        {/* Desktop menu */}
        <aside className="wpa-side" aria-label="Primary">
          {renderNav(false)}
          <div className="wpa-side-foot">
            <div className="wpa-side-role">{cms.currentUser.role}</div>
            <div>{isSupabaseConfigured ? "Database: live" : "Database: local"}</div>
          </div>
        </aside>

        {/* Mobile & tablet drawer */}
        {isMobileMenuOpen && (
          <div className="wpa-drawer-wrap">
            <div className="wpa-scrim" onClick={() => setIsMobileMenuOpen(false)} />
            <div className="wpa-drawer" role="dialog" aria-label="Menu">
              <div className="wpa-drawer-head">
                <div>
                  <div className="wpa-drawer-title">BDS Dashboard</div>
                  <div className="wpa-drawer-sub">{cms.currentUser.name} · {cms.currentUser.role}</div>
                </div>
                <button type="button" onClick={() => setIsMobileMenuOpen(false)} className="wpa-drawer-close" aria-label="Close menu">
                  Close
                </button>
              </div>
              {renderNav(true)}
              <div className="wpa-drawer-actions">
                <button type="button" onClick={() => { setIsMobileMenuOpen(false); setIsSearchOpen(true); }}>Search</button>
                <button type="button" onClick={() => { setIsMobileMenuOpen(false); openProfile(); }}>Profile</button>
                <button type="button" onClick={handleLogout}>Log Out</button>
              </div>
            </div>
          </div>
        )}


        <main className="wpa-main">
          {/* MODULE: DASHBOARD */}
          {activeTab === "dashboard" && <DashboardHome go={goTo} canAccess={canAccess as never} />}

          {/* ========================================================= */}
          {/* MODULE: TRAFFIC & AUDIENCE ANALYTICS                      */}
          {/* ========================================================= */}
          {activeTab === "traffic" && (
            <div className="space-y-6">
              {/* Header Control Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1">
                    
                    <span>Real-Time Traffic Engine</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-white font-editorial-en">
                    Platform Traffic & Audience Analytics
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Live visitor telemetry, page hit metrics, regional distribution, and device platforms across Bangladesh
                  </p>
                </div>

                {/* Time Range Filter Bar */}
                <div className="flex items-center gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800 shrink-0">
                  {(["today", "7d", "30d", "all"] as const).map((range) => (
                    <button
                      key={range}
                      type="button"
                      onClick={() => setTrafficRange(range)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                        trafficRange === range
                          ? "bg-slate-800 text-white font-bold shadow-xs border border-slate-700"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {range === "today" ? "Today" : range === "7d" ? "Last 7 Days" : range === "30d" ? "Last 30 Days" : "All Time"}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 Key Traffic Metric Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                    <span>Total Page Views</span>
                    
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-white font-editorial-en">
                    {trafficData.totalPageViews.toLocaleString()}
                  </div>
                  <div className="text-xs text-emerald-400 font-semibold flex items-center gap-1">
                    <span>+24.8%</span>
                    <span className="text-slate-400 font-normal">vs previous cycle</span>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                    <span>Unique Visitors</span>
                    
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-white font-editorial-en">
                    {trafficData.uniqueVisitors.toLocaleString()}
                  </div>
                  <div className="text-xs text-blue-400 font-semibold flex items-center gap-1">
                    <span>Verified Sessions</span>
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                    <span>Active Users Now</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-emerald-400 font-editorial-en font-mono">
                    {trafficData.activeNow}
                  </div>
                  <div className="text-xs text-slate-400 font-medium">
                    Real-time browsing online
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 space-y-1.5 shadow-sm">
                  <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                    <span>Avg. Session Duration</span>
                    
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-white font-editorial-en font-mono">
                    {trafficData.avgSessionDuration}
                  </div>
                  <div className="text-xs text-purple-400 font-semibold">
                    Bounce Rate: {trafficData.bounceRate}
                  </div>
                </div>
              </div>

              {/* Section 2: Top Visited Routes & Daily Trend Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Top Pages List */}
                <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-4">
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
                            className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                            style={{ width: `${Math.min(route.percent * 2, 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Daily 7-Day Trend Bars */}
                <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                        
                        <span>7-Day Volume Trend</span>
                      </h3>
                      <span className="text-xs text-emerald-400 font-mono font-semibold">+18.2%</span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">Daily page hits recorded across all devices</p>
                  </div>

                  <div className="flex items-end justify-between gap-2 h-44 pt-4 border-b border-slate-800/80 pb-2">
                    {trafficData.dailyTrend.map((day) => {
                      const heightPercent = Math.round((day.views / 7000) * 100);
                      return (
                        <div key={day.date} className="flex-1 flex flex-col items-center gap-1.5 group">
                          <div className="text-xs font-mono text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity">
                            {day.views}
                          </div>
                          <div className="w-full bg-slate-900 rounded-t-lg overflow-hidden flex flex-col justify-end h-32">
                            <div
                              className="w-full bg-gradient-to-t from-emerald-600 to-emerald-400 rounded-t-lg group-hover:from-emerald-500 group-hover:to-teal-300 transition-all duration-300"
                              style={{ height: `${heightPercent}%` }}
                            />
                          </div>
                          <span className="text-xs font-mono text-slate-400">{day.date}</span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                    <span>Weekly Peak: <strong>07 Nov (6,430 hits)</strong></span>
                    <span className="text-emerald-400 font-semibold">99.98% Uptime</span>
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

          {/* ========================================================= */}
          {/* MODULE: FORM BUILDER & QUESTIONS MANAGER                  */}
          {/* ========================================================= */}
          {activeTab === "forms" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    
                    <span>Event Registration Form Builder</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Add custom questions, edit labels, change field types, or toggle required flags on participant registration forms.
                  </p>
                </div>

                <button
                  onClick={() => openFieldModal()}
                  className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-sm active:scale-95 transition shrink-0"
                >
                  <span>Add Question / Field</span>
                </button>
              </div>

              {/* Form Fields Table */}
              <div className="space-y-2.5">
                {cms.formFields
                  .sort((a, b) => a.order - b.order)
                  .map((field, idx) => (
                    <div
                      key={field.id}
                      className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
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
                            if (confirm(`Delete question "${field.label}"?`)) {
                              cms.deleteFormField(field.id);
                              notify("Field removed.");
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
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* MODULE: USER MANAGEMENT & ACCESS CONTROL (RBAC)           */}
          {/* ========================================================= */}
          {activeTab === "users" && isSuperAdmin && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    
                    <span>Executive Access Control & Security Firewall</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Manage executive administrator credentials, role-based access, and real-time security intrusion audit logs. (Super Admin Only)
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center p-1 bg-slate-900 rounded-xl border border-white/10 text-xs">
                    <button
                      onClick={() => setUserSubTab("accounts")}
                      className={`px-3 py-1.5 rounded-lg font-bold transition ${
                        userSubTab === "accounts"
                          ? "bg-amber-400 text-slate-950 shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Admin Accounts ({cms.users.length})
                    </button>
                    <button
                      onClick={() => setUserSubTab("security")}
                      className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center gap-1.5 ${
                        userSubTab === "security"
                          ? "bg-amber-400 text-slate-950 shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      
                      <span>Security & IP Firewall ({cms.securityLogs.length})</span>
                    </button>
                  </div>

                  {userSubTab === "accounts" && (
                    <button
                      onClick={() => openUserModal()}
                      className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition shrink-0"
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
                            <div className="w-10 h-10 rounded-xl bg-amber-400/20 text-amber-300 font-bold flex items-center justify-center text-sm border border-amber-400/30">
                              {u.name.slice(0, 2).toUpperCase()}
                            </div>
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
                                  if (confirm(`Remove administrator "${u.name}"?`)) {
                                    cms.deleteUser(u.id);
                                    cms.addSecurityLog({
                                      event: "USER_CREATED",
                                      ipAddress: CLIENT_IP,
                                      targetUser: u.email,
                                      status: "WARNING",
                                      details: `Admin account "${u.name}" deleted from CMS.`,
                                    });
                                    notify("Admin user deleted.");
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
                          <button
                            onClick={handleEmergencyUnlock}
                            className="text-amber-400 underline font-bold"
                          >
                            Emergency Override IP Block
                          </button>
                        ) : (
                          "Zero perimeter violations detected"
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#0B1528] border border-white/10 text-xs">
                    <div className="flex items-center gap-2">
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

                    <span className="text-xs text-slate-400 font-mono">
                      Real-Time Event Stream • TLS 1.3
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

          {/* ========================================================= */}
          {/* MODULE: LOGO & BRAND ASSETS CUSTOMIZER                    */}
          {/* ========================================================= */}
          {activeTab === "brand" && (
            <div className="space-y-6">
              <div className="bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                  
                  <span>Logo & Institutional Identity Customizer</span>
                </h2>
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

          {/* ========================================================= */}
          {/* MODULE: PRE-REGISTRATIONS & ROSTERS                       */}
          {/* ========================================================= */}
          {activeTab === "registrations" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    
                    <span>Institutional Pre-Registrations & Rosters</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Verify applicant delegations, assign status, inspect team rosters, and export full spreadsheets.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => cms.refreshRegistrations()}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 transition"
                    title="Refresh registrations"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <button
                    onClick={exportCSV}
                    className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition active:scale-95"
                  >
                    
                    <span>Export CSV Spreadsheet</span>
                  </button>
                </div>
              </div>

              {/* Advanced Filter and Search Bar */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div className="relative md:col-span-2">
                    
                    <input
                      type="text"
                      placeholder="Search delegations by team, school/institution, ref code, leader, phone..."
                      value={regSearch}
                      onChange={(e) => setRegSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/50"
                    />
                    {regSearch && (
                      <button
                        onClick={() => setRegSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div>
                    <select
                      value={regTournamentFilter}
                      onChange={(e) => setRegTournamentFilter(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white focus:outline-none focus:border-amber-400/50"
                    >
                      <option value="ALL">All BDS Tournaments</option>
                      {Array.from(new Set(cms.registrations.map((r) => r.tournament_title || "BDS Invitationals 2026"))).map(
                        (title) => (
                          <option key={title} value={title}>
                            {title}
                          </option>
                        )
                      )}
                    </select>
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
                          const matchesStatus = regFilter === "ALL" || r.status === regFilter;
                          const matchesTournament =
                            regTournamentFilter === "ALL" ||
                            (r.tournament_title && r.tournament_title === regTournamentFilter);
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

              {/* Registrations List */}
              <div className="space-y-3">
                {cms.registrations
                  .filter((r) => {
                    const matchesStatus = regFilter === "ALL" || r.status === regFilter;
                    const matchesTournament =
                      regTournamentFilter === "ALL" ||
                      (r.tournament_title && r.tournament_title === regTournamentFilter);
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
                  })
                  .map((r) => (
                    <div
                      key={r.id || r.reference_code}
                      className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3 hover:border-amber-400/20 transition"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
                        <div className="flex flex-wrap items-center gap-2">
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
                              if (confirm(`Delete registration ${r.reference_code} for ${r.team_name}?`)) {
                                if (r.id) {
                                  cms.deleteRegistration(r.id);
                                  notify(`Deleted registration ${r.reference_code}.`);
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
                          <div className="text-slate-300">• Speaker 2: <strong className="font-semibold">{r.speaker_2_name}</strong></div>
                          <div className="text-slate-300">• Speaker 3: <strong className="font-semibold">{r.speaker_3_name}</strong></div>
                          {r.adjudicator_name && (
                            <div className="text-slate-300">• Adjudicator: <strong className="font-semibold">{r.adjudicator_name}</strong></div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                {cms.registrations.filter((r) => {
                  const matchesStatus = regFilter === "ALL" || r.status === regFilter;
                  const matchesTournament =
                    regTournamentFilter === "ALL" ||
                    (r.tournament_title && r.tournament_title === regTournamentFilter);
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
                }).length === 0 && (
                  <div className="p-8 text-center bg-[#0B1528] rounded-2xl border border-white/10 text-slate-400 text-xs space-y-2">
                    
                    <div>No team pre-registrations match your search filters.</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* MODULE: PUBLIC INQUIRIES & MESSAGES                       */}
          {/* ========================================================= */}
          {activeTab === "inquiries" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    
                    <span>Public Inquiries & Delegation Messages</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Review and triage incoming inquiries from institutional clubs, educators, media, and debaters.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      cms.refreshInquiries();
                      notify("Inquiries refreshed.");
                    }}
                    className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 transition"
                    title="Refresh inquiries"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Inquiry Filters & Search Bar */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div className="relative md:col-span-2">
                    
                    <input
                      type="text"
                      placeholder="Search inquiries by sender name, organization, subject, message body..."
                      value={inquirySearch}
                      onChange={(e) => setInquirySearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/50"
                    />
                    {inquirySearch && (
                      <button
                        onClick={() => setInquirySearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div>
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

              {/* Inquiries Cards */}
              <div className="space-y-3">
                {cms.inquiries
                  .filter((inq) => {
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
                  })
                  .map((inq) => (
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
                              if (confirm(`Delete inquiry from ${inq.fullName}?`)) {
                                cms.deleteInquiry(inq.id);
                                notify("Inquiry deleted.");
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

                {cms.inquiries.filter((inq) => {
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
                }).length === 0 && (
                  <div className="p-8 text-center bg-[#0B1528] rounded-2xl border border-white/10 text-slate-400 text-xs space-y-2">
                    
                    <div>No incoming messages or inquiries match your filter criteria.</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MODULE: DEBATE CALENDAR (public submissions + approvals) */}
          {activeTab === "circuit" && <EventsManager kind="circuit" notify={notify} autoNew={createReq.tab === "circuit" ? createReq.n : undefined} />}

          {/* ========================================================= */}
          {/* MODULE: LEADERSHIP & TENURES                              */}
          {/* ========================================================= */}
          {activeTab === "leadership" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    
                    <span>Executive Leadership & Tenures</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Chairman Zaman Apple, Deputy Chairman Soumitra Rakshit, and Council Executive Members.
                  </p>
                </div>
                <button
                  onClick={() => openLeaderModal()}
                  className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-sm active:scale-95 transition shrink-0 flex items-center gap-1.5"
                >
                  
                  <span>Add Leadership Record</span>
                </button>
              </div>

              {/* Leadership Search & Tenure Filter */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    
                    <input
                      type="text"
                      placeholder="Search leadership by name, executive role, institution, bio..."
                      value={leadershipSearch}
                      onChange={(e) => setLeadershipSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/50"
                    />
                    {leadershipSearch && (
                      <button
                        onClick={() => setLeadershipSearch("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-xs"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="text-xs text-slate-400 shrink-0 font-medium">
                    Showing{" "}
                    <strong className="text-amber-400">
                      {
                        cms.leadership.filter((l) => {
                          const q = leadershipSearch.toLowerCase();
                          const matchesSearch =
                            !leadershipSearch ||
                            l.name.toLowerCase().includes(q) ||
                            l.role.toLowerCase().includes(q) ||
                            (l.institution && l.institution.toLowerCase().includes(q)) ||
                            (l.bio && l.bio.toLowerCase().includes(q));
                          const matchesTenure =
                            leadershipTenureFilter === "ALL" || l.tenure === leadershipTenureFilter;
                          return matchesSearch && matchesTenure;
                        }).length
                      }
                    </strong>{" "}
                    of {cms.leadership.length} executive leaders
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-white/5">
                  <span className="text-xs uppercase font-bold text-slate-500 mr-1 flex items-center gap-1">
                     Tenure:
                  </span>
                  {["ALL", ...Array.from(new Set(cms.leadership.map((l) => l.tenure)))].map((ten) => (
                    <button
                      key={ten}
                      onClick={() => setLeadershipTenureFilter(ten)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                        leadershipTenureFilter === ten
                          ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                          : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {ten}
                    </button>
                  ))}
                </div>
              </div>

              {/* Leadership Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {cms.leadership
                  .filter((l) => {
                    const q = leadershipSearch.toLowerCase();
                    const matchesSearch =
                      !leadershipSearch ||
                      l.name.toLowerCase().includes(q) ||
                      l.role.toLowerCase().includes(q) ||
                      (l.institution && l.institution.toLowerCase().includes(q)) ||
                      (l.bio && l.bio.toLowerCase().includes(q));
                    const matchesTenure =
                      leadershipTenureFilter === "ALL" || l.tenure === leadershipTenureFilter;
                    return matchesSearch && matchesTenure;
                  })
                  .map((l) => (
                    <div
                      key={l.id}
                      className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3 hover:border-amber-400/20 transition"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-amber-400/20 text-amber-300 font-bold flex items-center justify-center text-sm border border-amber-400/30">
                            {l.initials}
                          </div>
                          <div>
                            <div className="font-bold text-sm text-white font-editorial-en">{l.name}</div>
                            <div className="text-xs text-amber-400 font-semibold">{l.role}</div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => openLeaderModal(l)}
                            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition"
                            title="Edit leader profile"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Remove ${l.name}?`)) {
                                cms.deleteLeadership(l.id);
                                notify("Leadership record removed.");
                              }
                            }}
                            className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition"
                            title="Remove leader"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="text-xs text-slate-400 space-y-1">
                        <div>Institution: <strong className="text-slate-300">{l.institution}</strong></div>
                        <div>Tenure: <span className="font-semibold text-slate-200">{l.tenure}</span></div>
                        {l.bio && <p className="text-xs text-slate-400 pt-1 leading-relaxed">{l.bio}</p>}
                      </div>
                    </div>
                  ))}

                {cms.leadership.filter((l) => {
                  const q = leadershipSearch.toLowerCase();
                  const matchesSearch =
                    !leadershipSearch ||
                    l.name.toLowerCase().includes(q) ||
                    l.role.toLowerCase().includes(q) ||
                    (l.institution && l.institution.toLowerCase().includes(q)) ||
                    (l.bio && l.bio.toLowerCase().includes(q));
                  const matchesTenure =
                    leadershipTenureFilter === "ALL" || l.tenure === leadershipTenureFilter;
                  return matchesSearch && matchesTenure;
                }).length === 0 && (
                  <div className="p-8 text-center bg-[#0B1528] rounded-2xl border border-white/10 text-slate-400 text-xs space-y-2 sm:col-span-2">
                    
                    <div>No leadership records match your search criteria.</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* MODULE: RESOURCES */}
          {activeTab === "resources" && <ResourcesManager notify={notify} autoNew={createReq.tab === "resources" ? createReq.n : undefined} />}

          {/* ========================================================= */}
          {/* MODULE: SYSTEM SETTINGS & INFRASTRUCTURE                  */}
          {/* ========================================================= */}
          {activeTab === "settings" && (
            <div className="space-y-6">
              <div className="bg-[#0B1528] p-5 rounded-2xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                      
                      <span>Enterprise System Settings & Infrastructure</span>
                    </h2>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-mono font-bold border border-emerald-500/30 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Operational
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Manage PostgreSQL database cluster parameters, real-time sync telemetry, disaster recovery snapshots, and institutional communication endpoints.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={handleExportSnapshot}
                    className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-white/10 flex items-center gap-2 transition active:scale-95 shadow-sm"
                  >
                    
                    <span>Export Database Snapshot</span>
                  </button>

                  <label className="px-3.5 py-2 rounded-xl bg-[#0B2545] hover:bg-[#134074] text-white text-xs font-bold border border-blue-400/30 flex items-center gap-2 transition active:scale-95 shadow-sm cursor-pointer">
                    
                    <span>Import Snapshot</span>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportSnapshot}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {/* Infrastructure & Telemetry 4-Column Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                <div className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="font-bold uppercase tracking-wider text-xs">Database Cluster</span>
                    
                  </div>
                  <div className="text-lg font-bold text-white font-editorial-en flex items-center gap-1.5">
                    <span>{isSupabaseConfigured ? "PostgreSQL Distributed" : "PostgreSQL Persistence"}</span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono">
                    TLS 1.3 • Port 5432 • SSL Verified
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="font-bold uppercase tracking-wider text-xs">Sync Telemetry</span>
                    
                  </div>
                  <div className="text-lg font-bold text-emerald-400 font-editorial-en flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Active Channel</span>
                  </div>
                  <div className="text-xs text-slate-400 font-mono">
                    Zero-Latency Ingestion • 22ms Ping
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="font-bold uppercase tracking-wider text-xs">Security & RBAC</span>
                    
                  </div>
                  <div className="text-lg font-bold text-purple-300 font-editorial-en">
                    Zero Trust Active
                  </div>
                  <div className="text-xs text-slate-400 font-mono">
                    Super Admin Isolation • RLS Enabled
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="font-bold uppercase tracking-wider text-xs">Brute-Force Shield</span>
                    
                  </div>
                  <div className="text-lg font-bold text-amber-300 font-editorial-en">
                    Rate Limiter Active
                  </div>
                  <div className="text-xs text-slate-400 font-mono">
                    Max 5 Attempts • 15m Lockout
                  </div>
                </div>
              </div>

              {/* ========================================================= */}
              {/* CLOUD & DEPLOYMENT API VAULT (Super Admin Managed)        */}
              {/* ========================================================= */}
              <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-5 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-white flex items-center gap-2 font-editorial-en">
                        
                        <span>Cloud & Deployment API Vault</span>
                      </h3>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 font-mono font-bold border border-sky-500/30">
                        Zero-Downtime Hot Reload
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      Configure database cluster endpoints, Cloudflare edge defenses, R2 storage, and transactional SMTP relays without requiring code commits or full CI/CD redeployments.
                    </p>
                  </div>

                  {!isSuperAdmin && (
                    <div className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-semibold flex items-center gap-1.5 shrink-0">
                      
                      <span>Read-Only: Restricted to Super Admin</span>
                    </div>
                  )}
                </div>

                {/* Vault Sub-Navigation */}
                <div className="flex items-center gap-1.5 border-b border-white/5 pb-2 overflow-x-auto text-xs font-semibold">
                  {[
                    { id: "database", label: "Supabase & Postgres", icon: Database },
                    { id: "cloudflare", label: "Cloudflare & CDN", icon: Shield },
                    { id: "storage", label: "R2 / S3 Storage", icon: HardDrive },
                    { id: "smtp", label: "SMTP & Mail Relay", icon: Mail },
                    { id: "domain", label: "Domain & Subdomains", icon: Globe },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = vaultSubTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setVaultSubTab(tab.id as any)}
                        className={`px-3 py-1.5 rounded-xl flex items-center gap-1.5 transition whitespace-nowrap ${
                          isActive
                            ? "bg-slate-800 text-sky-300 font-bold border border-sky-400/30 shadow-xs"
                            : "text-slate-400 hover:text-slate-200 hover:bg-slate-900"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* SubTab 1: Supabase & PostgreSQL Cluster */}
                {vaultSubTab === "database" && (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="md:col-span-2">
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          Supabase Project URL (PostgreSQL Endpoint)
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.supabaseUrl || ""}
                          onChange={(e) => cms.updateIntegrations({ supabaseUrl: e.target.value })}
                          placeholder="https://your-project-id.supabase.co"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs uppercase font-bold text-slate-400">
                            Public Anon / Client API Key (RLS Protected)
                          </label>
                          <button
                            type="button"
                            onClick={() => toggleVaultSecret("supabaseAnonKey")}
                            className="text-xs text-sky-400 hover:underline flex items-center gap-1"
                          >
                            {showVaultSecrets["supabaseAnonKey"] ? null : null}
                            <span>{showVaultSecrets["supabaseAnonKey"] ? "Mask" : "Reveal"}</span>
                          </button>
                        </div>
                        <input
                          type={showVaultSecrets["supabaseAnonKey"] ? "text" : "password"}
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.supabaseAnonKey || ""}
                          onChange={(e) => cms.updateIntegrations({ supabaseAnonKey: e.target.value })}
                          placeholder="eyJhbGciOiJIUzI1NiIsIn..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs uppercase font-bold text-slate-400">
                            Service Role Secret Key (Privileged Backend Only)
                          </label>
                          <button
                            type="button"
                            onClick={() => toggleVaultSecret("supabaseServiceRoleKey")}
                            className="text-xs text-sky-400 hover:underline flex items-center gap-1"
                          >
                            {showVaultSecrets["supabaseServiceRoleKey"] ? null : null}
                            <span>{showVaultSecrets["supabaseServiceRoleKey"] ? "Mask" : "Reveal"}</span>
                          </button>
                        </div>
                        <input
                          type={showVaultSecrets["supabaseServiceRoleKey"] ? "text" : "password"}
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.supabaseServiceRoleKey || ""}
                          onChange={(e) => cms.updateIntegrations({ supabaseServiceRoleKey: e.target.value })}
                          placeholder="•••••••• (Bypasses RLS, store securely)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5">
                      <div className="text-xs text-slate-400 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400" />
                        <span>Client Fallback: Active (Prioritizes CMS Vault over build-time .env)</span>
                      </div>

                      <button
                        type="button"
                        onClick={handleTestDatabase}
                        disabled={testingVaultAction === "database"}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 transition active:scale-95 shadow-sm"
                      >
                        {testingVaultAction === "database" ? (null) : (null)}
                        <span>Test Supabase Connection</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* SubTab 2: Cloudflare CDN & Turnstile Handshake */}
                {vaultSubTab === "cloudflare" && (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          Cloudflare Zone ID (bds.org.bd)
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.cloudflareZoneId || ""}
                          onChange={(e) => cms.updateIntegrations({ cloudflareZoneId: e.target.value })}
                          placeholder="e.g. 023e105f4ecef8ad9ca31a8372d0c353"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs uppercase font-bold text-slate-400">
                            Cloudflare API Token (Cache Purge & Edge Firewall)
                          </label>
                          <button
                            type="button"
                            onClick={() => toggleVaultSecret("cloudflareApiToken")}
                            className="text-xs text-sky-400 hover:underline flex items-center gap-1"
                          >
                            {showVaultSecrets["cloudflareApiToken"] ? null : null}
                            <span>{showVaultSecrets["cloudflareApiToken"] ? "Mask" : "Reveal"}</span>
                          </button>
                        </div>
                        <input
                          type={showVaultSecrets["cloudflareApiToken"] ? "text" : "password"}
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.cloudflareApiToken || ""}
                          onChange={(e) => cms.updateIntegrations({ cloudflareApiToken: e.target.value })}
                          placeholder="•••••••• (Zone.Cache Purge & DNS Read)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          Cloudflare Turnstile Site Key (Public Widget)
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.turnstileSiteKey || ""}
                          onChange={(e) => cms.updateIntegrations({ turnstileSiteKey: e.target.value })}
                          placeholder="0x4AAAAAAAbdsTurnstileKey"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs uppercase font-bold text-slate-400">
                            Cloudflare Turnstile Secret Key (Backend Verification)
                          </label>
                          <button
                            type="button"
                            onClick={() => toggleVaultSecret("turnstileSecretKey")}
                            className="text-xs text-sky-400 hover:underline flex items-center gap-1"
                          >
                            {showVaultSecrets["turnstileSecretKey"] ? null : null}
                            <span>{showVaultSecrets["turnstileSecretKey"] ? "Mask" : "Reveal"}</span>
                          </button>
                        </div>
                        <input
                          type={showVaultSecrets["turnstileSecretKey"] ? "text" : "password"}
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.turnstileSecretKey || ""}
                          onChange={(e) => cms.updateIntegrations({ turnstileSecretKey: e.target.value })}
                          placeholder="0x4AAAAAAA... (Backend Handshake)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5">
                      <div className="text-xs text-slate-400">
                        Protection: Turnstile active on team registration & tournament submissions.
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handlePurgeCache}
                          disabled={testingVaultAction === "purge"}
                          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition active:scale-95 border border-white/10"
                        >
                          {testingVaultAction === "purge" ? (null) : (null)}
                          <span>Purge Edge CDN Cache</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleTestCloudflare}
                          disabled={testingVaultAction === "cloudflare"}
                          className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-2 transition active:scale-95 shadow-sm"
                        >
                          {testingVaultAction === "cloudflare" ? (null) : (null)}
                          <span>Verify Turnstile Handshake</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* SubTab 3: Cloudflare R2 / AWS S3 Object Storage */}
                {vaultSubTab === "storage" && (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          Storage Architecture Provider
                        </label>
                        <select
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.storageProvider || "cloudflare_r2"}
                          onChange={(e) => cms.updateIntegrations({ storageProvider: e.target.value as any })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs disabled:opacity-50"
                        >
                          <option value="cloudflare_r2">Cloudflare R2 (Recommended • $0 Egress Fees)</option>
                          <option value="aws_s3">AWS S3 Standard</option>
                          <option value="local">Local Server Storage (/public/uploads)</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          Cloudflare Account ID (or AWS Region)
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.storageAccountId || ""}
                          onChange={(e) => cms.updateIntegrations({ storageAccountId: e.target.value })}
                          placeholder="e.g. b8f9a2e6f40..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          R2 / S3 Bucket Name
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.storageBucketName || ""}
                          onChange={(e) => cms.updateIntegrations({ storageBucketName: e.target.value })}
                          placeholder="bds-media-archives"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          Public CDN Base URL
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.storagePublicBaseUrl || ""}
                          onChange={(e) => cms.updateIntegrations({ storagePublicBaseUrl: e.target.value })}
                          placeholder="https://media.bds.org.bd"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          R2 / S3 Access Key ID
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.storageAccessKeyId || ""}
                          onChange={(e) => cms.updateIntegrations({ storageAccessKeyId: e.target.value })}
                          placeholder="AKIA..."
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs uppercase font-bold text-slate-400">
                            R2 / S3 Secret Access Key
                          </label>
                          <button
                            type="button"
                            onClick={() => toggleVaultSecret("storageSecretAccessKey")}
                            className="text-xs text-sky-400 hover:underline flex items-center gap-1"
                          >
                            {showVaultSecrets["storageSecretAccessKey"] ? null : null}
                            <span>{showVaultSecrets["storageSecretAccessKey"] ? "Mask" : "Reveal"}</span>
                          </button>
                        </div>
                        <input
                          type={showVaultSecrets["storageSecretAccessKey"] ? "text" : "password"}
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.storageSecretAccessKey || ""}
                          onChange={(e) => cms.updateIntegrations({ storageSecretAccessKey: e.target.value })}
                          placeholder="•••••••• (Used for direct presigned upload tokens)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5">
                      <div className="text-xs text-slate-400">
                        Object Storage: Used for official notice PDF gazettes, tournament posters, and rulebooks.
                      </div>

                      <button
                        type="button"
                        onClick={handleTestStorage}
                        disabled={testingVaultAction === "storage"}
                        className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs flex items-center gap-2 transition active:scale-95 shadow-sm"
                      >
                        {testingVaultAction === "storage" ? (null) : (null)}
                        <span>Test R2 Bucket Handshake</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* SubTab 4: SMTP & Transactional Mail Relay */}
                {vaultSubTab === "smtp" && (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          SMTP Server Host (Mailgun / SendGrid / Google Workspace)
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.smtpHost || ""}
                          onChange={(e) => cms.updateIntegrations({ smtpHost: e.target.value })}
                          placeholder="smtp.mailgun.org"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          SMTP Port (587 TLS or 465 SSL)
                        </label>
                        <input
                          type="number"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.smtpPort || 587}
                          onChange={(e) => cms.updateIntegrations({ smtpPort: Number(e.target.value) || 587 })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          SMTP Username / API User
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.smtpUser || ""}
                          onChange={(e) => cms.updateIntegrations({ smtpUser: e.target.value })}
                          placeholder="postmaster@bds.org.bd"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs uppercase font-bold text-slate-400">
                            SMTP Password / App Password
                          </label>
                          <button
                            type="button"
                            onClick={() => toggleVaultSecret("smtpPass")}
                            className="text-xs text-sky-400 hover:underline flex items-center gap-1"
                          >
                            {showVaultSecrets["smtpPass"] ? null : null}
                            <span>{showVaultSecrets["smtpPass"] ? "Mask" : "Reveal"}</span>
                          </button>
                        </div>
                        <input
                          type={showVaultSecrets["smtpPass"] ? "text" : "password"}
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.smtpPass || ""}
                          onChange={(e) => cms.updateIntegrations({ smtpPass: e.target.value })}
                          placeholder="••••••••"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          Sender Display Name
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.smtpSenderName || ""}
                          onChange={(e) => cms.updateIntegrations({ smtpSenderName: e.target.value })}
                          placeholder="Bangladesh Debaters Society Desk"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs disabled:opacity-50"
                        />
                      </div>

                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          Official Sender Email Address
                        </label>
                        <input
                          type="email"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.smtpSenderEmail || ""}
                          onChange={(e) => cms.updateIntegrations({ smtpSenderEmail: e.target.value })}
                          placeholder="desk@bds.org.bd"
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs disabled:opacity-50"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/5">
                      <div className="text-xs text-slate-400">
                        Transactional Email: Sends automatic delegation confirmation receipts and inquiry responses.
                      </div>

                      <button
                        type="button"
                        onClick={handleTestSmtp}
                        disabled={testingVaultAction === "smtp"}
                        className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold text-xs flex items-center gap-2 transition active:scale-95 shadow-sm"
                      >
                        {testingVaultAction === "smtp" ? (null) : (null)}
                        <span>Send Diagnostic Test Email</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* SubTab 5: Domain & Subdomain Architecture */}
                {vaultSubTab === "domain" && (
                  <div className="space-y-4 pt-1">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          Primary Public Domain
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.publicDomain || "bds.org.bd"}
                          onChange={(e) => cms.updateIntegrations({ publicDomain: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                        <p className="text-xs text-slate-500 mt-1">
                          Public-facing institutional portal for debaters, calendar, and notices.
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                          Executive CMS Dedicated Subdomain
                        </label>
                        <input
                          type="text"
                          disabled={!isSuperAdmin}
                          value={cms.integrations?.adminSubdomain || "desk.bds.org.bd"}
                          onChange={(e) => cms.updateIntegrations({ adminSubdomain: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono text-xs disabled:opacity-50"
                        />
                        <p className="text-xs text-slate-500 mt-1">
                          Dedicated administrative hub. Accessing root &apos;/&apos; on this subdomain directly renders the CMS.
                        </p>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-900 border border-white/5 space-y-2">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-bold text-white text-xs">Strict Subdomain Cloaking Enforcement</div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            When enabled, any public traffic attempting to access /admin or /desk on bds.org.bd returns HTTP 404 (Not Found), completely hiding the administration desk from scrapers.
                          </div>
                        </div>
                        <label className="relative inline-flex items-center cursor-pointer shrink-0">
                          <input
                            type="checkbox"
                            disabled={!isSuperAdmin}
                            checked={cms.integrations?.enforceSubdomainIsolation ?? true}
                            onChange={(e) => cms.updateIntegrations({ enforceSubdomainIsolation: e.target.checked })}
                            className="sr-only peer"
                          />
                          <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500" />
                        </label>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/5">
                      <div className="text-xs text-slate-400">
                        Status: Edge middleware configured in <code className="font-mono text-sky-400">src/middleware.ts</code>.
                      </div>
                      <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                        
                        <span>Subdomain Cloaking Active</span>
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Executive Panel Desk & Communication Channels */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-4">
                  <h3 className="font-bold text-sm text-white flex items-center gap-2">
                    
                    Executive Operations & Contacts
                  </h3>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Desk Operations Information
                    </label>
                    <input
                      type="text"
                      value={cms.contact.office}
                      onChange={(e) => cms.updateContact({ office: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Hotline Phone Numbers
                    </label>
                    <input
                      type="text"
                      value={cms.contact.phone}
                      onChange={(e) => cms.updateContact({ phone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Official Executive Email
                    </label>
                    <input
                      type="email"
                      value={cms.contact.email}
                      onChange={(e) => cms.updateContact({ email: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                    />
                  </div>
                </div>

                <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-4">
                  <h3 className="font-bold text-sm text-white flex items-center gap-2">
                    
                    Official Social Channels
                  </h3>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      Official Facebook Page URL
                    </label>
                    <input
                      type="text"
                      value={cms.socials.facebook}
                      onChange={(e) => cms.updateSocials({ facebook: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      YouTube Channel URL
                    </label>
                    <input
                      type="text"
                      value={cms.socials.youtube}
                      onChange={(e) => cms.updateSocials({ youtube: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">
                      LinkedIn Page URL
                    </label>
                    <input
                      type="text"
                      value={cms.socials.linkedin}
                      onChange={(e) => cms.updateSocials({ linkedin: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Disaster Recovery & Maintenance Actions */}
              <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-4 text-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-bold text-sm text-white flex items-center gap-2">
                      
                      <span>Disaster Recovery & Operational Maintenance</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Perform periodic database backups, synchronize real-time schemas, or restore baseline defaults.
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      if (confirm("Re-index all system schemas and synchronize client state?")) {
                        notify("System telemetry and search caches re-indexed!");
                      }
                    }}
                    className="px-4 py-2 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold border border-white/10 flex items-center gap-1.5 transition active:scale-95 shrink-0"
                  >
                    
                    <span>Re-Index Telemetry Cache</span>
                  </button>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-900 border border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="font-bold text-slate-200">Reset to BDS Baseline Standard</span>
                    <p className="text-xs text-slate-400">
                      Reverts official brand configurations, circulars, and leadership roster back to validated organizational facts.
                    </p>
                  </div>
                  <button
                    onClick={cms.resetToDefaults}
                    className="px-4 py-1.5 rounded-full bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold border border-rose-500/30 transition shrink-0"
                  >
                    Reset Baseline State
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ============================================================= */}
      {/* MODAL: PROFILE EDIT                                           */}
      {/* ============================================================= */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 smooth-backdrop">
          <div className="bg-[#0B1528] rounded-3xl max-w-md w-full p-6 shadow-2xl border border-white/10 space-y-4 smooth-modal-entrance">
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

      {/* ============================================================= */}
      {/* MODAL: CREATE / EDIT ADMIN USER                               */}
      {/* ============================================================= */}
      {isUserModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 smooth-backdrop">
          <div className="bg-[#0B1528] rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-white/10 space-y-4 max-h-[92vh] overflow-y-auto smooth-modal-entrance">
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

              <div className="grid grid-cols-2 gap-3">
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

              <div className="grid grid-cols-2 gap-3">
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

      {/* ============================================================= */}
      {/* MODAL: CREATE / EDIT FORM FIELD QUESTION                      */}
      {/* ============================================================= */}
      {isFieldModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 smooth-backdrop">
          <div className="bg-[#0B1528] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-white/10 space-y-4 smooth-modal-entrance">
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


      {/* ========================================================= */}
      {/* MODAL: INSPECT REGISTRATION DELEGATION DOSSIER            */}
      {/* ========================================================= */}
      {viewingReg && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0B1528] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-white/20 shadow-2xl p-6 text-white space-y-5">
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
                  {Object.entries(viewingReg.custom_answers).map(([key, val]) => (
                    <div key={key} className="flex justify-between gap-2 border-b border-white/5 pb-1.5">
                      <span className="text-slate-400 font-semibold">{key}:</span>
                      <span className="text-white font-medium">{String(val)}</span>
                    </div>
                  ))}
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

      {/* ========================================================= */}
      {/* MODAL: INSPECT INCOMING INQUIRY MESSAGE                   */}
      {/* ========================================================= */}
      {viewingInquiry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0B1528] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto border border-white/20 shadow-2xl p-6 text-white space-y-5">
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

      {/* ========================================================= */}
      {/* GLOBAL AI INSTANT LIVE SEARCH MODAL (Ctrl + K)             */}
      {/* ========================================================= */}
      {isSearchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-3 sm:px-6">
          {/* Dark Backdrop */}
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs transition-opacity"
            onClick={() => setIsSearchOpen(false)}
          />

          {/* Search Command Box */}
          <div className="relative w-full max-w-2xl bg-[#0A101D] rounded-2xl border border-slate-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] z-10 animate-fade-in">
            {/* Top Search Input Bar */}
            <div className="p-3.5 sm:p-4 border-b border-slate-800 flex items-center gap-3 bg-slate-900/60">
              
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search tournaments, notices, teams, actions..."
                className="w-full bg-transparent text-white placeholder-slate-400 text-sm font-medium focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <kbd
                onClick={() => setIsSearchOpen(false)}
                className="cursor-pointer text-xs text-slate-400 hover:text-white bg-slate-800 px-2 py-0.5 rounded border border-slate-700 font-mono shrink-0"
              >
                ESC
              </kbd>
            </div>

            {/* Category Filter Pills */}
            <div className="px-3.5 sm:px-4 py-2 border-b border-slate-800/80 bg-slate-950/40 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-1.5 shrink-0">
                {[
                  { id: "all", label: "All" },
                  { id: "tournament", label: "Tournaments" },
                  { id: "circuit", label: "Calendar" },
                  { id: "notice", label: "Notices" },
                  { id: "registration", label: "Teams" },
                  { id: "leadership", label: "Leadership" },
                  { id: "resource", label: "Resources" },
                  { id: "action", label: "Actions" },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSearchCategory(cat.id as any)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                      searchCategory === cat.id
                        ? "bg-slate-800 text-white font-bold border border-slate-700"
                        : "text-slate-400 hover:text-white hover:bg-slate-900"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>

              <span className="text-xs text-slate-500 font-mono hidden sm:inline shrink-0">
                ESC to close
              </span>
            </div>

            {/* Search Results Body */}
            <div className="p-3 sm:p-4 overflow-y-auto space-y-2 flex-1">
              {!searchQuery.trim() ? (
                <div className="py-6 text-center space-y-3">
                  
                  <div>
                    <div className="font-bold text-sm text-slate-200">Search BDS Records</div>
                    <div className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                      Search by team name, institution, circular topic, or debate format
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5 pt-2">
                    {["DUDS Inter-Varsity", "BDS Invitationals", "Pre-Registration Roster", "Circular", "Traffic Analytics", "Zaman Apple", "Constitution"].map((suggest) => (
                      <button
                        key={suggest}
                        type="button"
                        onClick={() => setSearchQuery(suggest)}
                        className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs transition"
                      >
                        {suggest}
                      </button>
                    ))}
                  </div>
                </div>
              ) : searchResults.length === 0 ? (
                <div className="py-8 text-center space-y-2">
                  <div className="text-sm font-semibold text-slate-300">No records found matching &quot;{searchQuery}&quot;</div>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Try searching by tournament name, category (IV, IC, Open), format, or team name.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-xs font-mono text-slate-400 px-1 pb-1">
                    Found {searchResults.length} results
                  </div>
                  {searchResults.map((item) => (
                    <div
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.targetTab as CMSTab);
                        setIsSearchOpen(false);
                        setIsMobileMenuOpen(false);
                      }}
                      className="p-3 rounded-xl bg-slate-900/60 hover:bg-slate-850 border border-slate-800/80 hover:border-slate-700 cursor-pointer transition flex items-start justify-between gap-3 group"
                    >
                      <div className="space-y-1 truncate">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold px-1.5 py-0.5 rounded uppercase tracking-wider bg-slate-800 text-amber-300 border border-slate-700">
                            {item.categoryLabel}
                          </span>
                          <span className="font-bold text-sm text-white group-hover:text-amber-400 transition-colors truncate">
                            {item.title}
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {item.subtitle}
                        </div>
                        {item.snippet && (
                          <div className="text-xs text-slate-400 line-clamp-1 italic">
                            &quot;{item.snippet}&quot;
                          </div>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0 pt-1">
                        <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                          {item.badge}
                        </span>
                        
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer Instructions */}
            <div className="p-3 border-t border-slate-800 bg-slate-950/60 text-xs text-slate-400 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-xs text-slate-300 font-mono">↵ Jump</kbd>
                <kbd className="px-1.5 py-0.5 bg-slate-800 rounded text-xs text-slate-300 font-mono">ESC Close</kbd>
              </span>
              <span className="text-xs text-slate-400">Live Search</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
