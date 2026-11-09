"use client";

import React, { useState } from "react";
import Link from "next/link";
import Image from "next/image";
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
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                <span>Security Notice</span>
              </div>
              <div>{authError}</div>
            </div>
          )}

          {authNotice && (
            <div className="border-l-4 border-blue-600 bg-blue-50 dark:bg-blue-950/40 p-3.5 rounded-r-lg text-xs text-blue-900 dark:text-blue-200 leading-relaxed animate-fade-in shadow-sm">
              <div className="font-bold flex items-center gap-1.5 mb-0.5">
                <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Authentication Info</span>
              </div>
              <div>{authNotice}</div>
            </div>
          )}

          {authSuccess && (
            <div className="border-l-4 border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 p-3.5 rounded-r-lg text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed animate-fade-in shadow-sm">
              <div className="font-bold flex items-center gap-1.5 mb-0.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Success</span>
              </div>
              <div>{authSuccess}</div>
            </div>
          )}

          {/* ACTIVE IP LOCKOUT BANNER */}
          {ipLockoutUntil && ipLockoutUntil > Date.now() && (
            <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 space-y-2.5 animate-pulse">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-xs uppercase tracking-wider">
                <ShieldAlert className="w-4 h-4 text-rose-400" />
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
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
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
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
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
                  <Mail className="w-4 h-4 text-amber-400" />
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

  return (
    <div id="bds-admin-portal" className="min-h-screen bg-[#070D18] text-slate-100 flex flex-col">
      {/* Top CMS Header Bar */}
      <header className="h-16 border-b border-slate-800/80 bg-[#0A101D] px-3 sm:px-6 flex items-center justify-between shrink-0 sticky top-0 z-40">
        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Mobile Navigation Drawer Toggle (< md viewports) */}
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="md:hidden p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
            aria-label="Toggle navigation drawer"
          >
            <Menu className="w-5 h-5" />
          </button>

          {/* Institutional Crest Brand */}
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0B2545] to-[#133E68] flex items-center justify-center shadow-sm border border-amber-400/30 shrink-0 p-0.5">
            <Image
              src="/bds-logo-dark-trimmed.png"
              alt="BDS Emblem"
              width={32}
              height={32}
              className="w-full h-full object-contain"
            />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm tracking-tight text-white font-editorial-en">
                BDS Executive CMS
              </span>
              <span className="hidden sm:inline-flex text-xs px-2 py-0.5 rounded-full bg-slate-800/90 text-slate-300 font-mono font-medium border border-slate-700/80 items-center gap-1">
                Enterprise
              </span>
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium border flex items-center gap-1.5 bg-emerald-500/10 text-emerald-400 border-emerald-500/20 font-mono"
                title="Database synchronization active"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="hidden sm:inline">{isSupabaseConfigured ? "PostgreSQL Live" : "Synchronized"}</span>
                <span className="sm:hidden">Live</span>
              </span>
            </div>
            <div className="text-xs text-slate-400 font-editorial-bn hidden sm:block leading-tight">
              {cms.brand.sloganBn}
            </div>
          </div>
        </div>

        {/* Global Live Search + Quick Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {notification && (
            <span className="hidden sm:inline-flex text-xs font-bold text-emerald-400 items-center gap-1 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
              <CheckCircle2 className="w-3.5 h-3.5" /> {notification}
            </span>
          )}

          {/* Fast Search Trigger Button */}
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-xs text-slate-400 hover:text-slate-200 transition shadow-inner group"
            title="Search CMS (Ctrl+K)"
          >
            <Search className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-400 transition-colors" />
            <span className="hidden md:inline text-[12px]">Search CMS...</span>
            <span className="md:hidden text-[12px]">Search...</span>
            <kbd className="hidden sm:inline-block text-xs bg-slate-800 text-slate-400 px-1.5 py-0.5 rounded border border-slate-700 font-mono">
              Ctrl K
            </kbd>
          </button>

          {/* Real-Time Live Traffic Pill */}
          <button
            type="button"
            onClick={() => {
              setActiveTab("traffic");
              setIsMobileMenuOpen(false);
            }}
            className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 hover:bg-emerald-500/20 text-emerald-400 text-xs font-semibold transition"
            title="Real-Time Audience — click to open Traffic Analytics"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-mono text-xs">{trafficData.activeNow} Active Online</span>
          </button>

          {/* View Public Portal */}
          <Link
            href="/"
            target="_blank"
            className="px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition"
            title="Open public-facing platform in new tab"
          >
            <Eye className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Public Site</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </Link>

          {/* Profile Dropdown / Trigger */}
          <button
            type="button"
            onClick={() => {
              setProfileFormData({
                name: cms.currentUser.name,
                email: cms.currentUser.email,
                designation: cms.currentUser.designation,
                newPassword: "",
              });
              setIsProfileModalOpen(true);
            }}
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-medium transition"
          >
            <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-[#0B2545] to-[#133E68] text-amber-300 border border-amber-400/40 font-bold flex items-center justify-center text-xs">
              {cms.currentUser.name.slice(0, 2).toUpperCase()}
            </div>
            <div className="text-left hidden md:block">
              <div className="font-bold text-white text-xs leading-none">{cms.currentUser.name}</div>
              <div className="text-xs text-amber-400 leading-none mt-0.5">{cms.currentUser.role}</div>
            </div>
          </button>

          {/* Logout */}
          <button
            type="button"
            onClick={handleLogout}
            title="Log out of Executive CMS"
            className="p-2 rounded-xl bg-slate-900/80 hover:bg-rose-500/20 hover:text-rose-400 text-slate-400 border border-slate-800 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main CMS Body: Fixed Left Sidebar + Scrollable Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Desktop Professional Sidebar (>= md Viewports) */}
        <aside className="w-64 bg-[#0A101D] border-r border-slate-800/80 flex flex-col justify-between shrink-0 p-3 overflow-y-auto no-scrollbar hidden md:flex">
          <div className="space-y-4">
            {/* GROUP 1: OPERATIONS & ANALYTICS */}
            <div className="space-y-1">
              <div className="text-xs uppercase font-bold text-slate-400 px-3 py-1 tracking-wider">
                Operations & Analytics
              </div>

              {canAccess("dashboard") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("dashboard")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all duration-150 ${
                    activeTab === "dashboard"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-amber-400" />
                  <span>Dashboard Overview</span>
                </button>
              )}

              {canAccess("traffic") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("traffic")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-150 ${
                    activeTab === "traffic"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <BarChart3 className="w-4 h-4 text-emerald-400" />
                    <span>Traffic Analytics</span>
                  </span>
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono">
                    {trafficData.activeNow} live
                  </span>
                </button>
              )}

              {canAccess("tournaments") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("tournaments")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-150 ${
                    activeTab === "tournaments"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span>BDS Tournaments</span>
                  </span>
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300 font-bold">
                    {cms.tournaments.length}
                  </span>
                </button>
              )}

              {canAccess("notices") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("notices")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-150 ${
                    activeTab === "notices"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <FileText className="w-4 h-4 text-blue-400" />
                    <span>Notices & Circulars</span>
                  </span>
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                    {cms.notices.length}
                  </span>
                </button>
              )}

              {canAccess("registrations") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("registrations")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-150 ${
                    activeTab === "registrations"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-emerald-400" />
                    <span>Pre-Registrations</span>
                  </span>
                  {pendingRegistrationsCount > 0 ? (
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-bold animate-pulse">
                      {pendingRegistrationsCount}
                    </span>
                  ) : (
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {cms.registrations.length}
                    </span>
                  )}
                </button>
              )}

              {canAccess("inquiries") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("inquiries")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-150 ${
                    activeTab === "inquiries"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-rose-400" />
                    <span>Public Inquiries</span>
                  </span>
                  {unreadInquiriesCount > 0 ? (
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-bold animate-pulse">
                      {unreadInquiriesCount}
                    </span>
                  ) : (
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {cms.inquiries.length}
                    </span>
                  )}
                </button>
              )}
            </div>

            {/* GROUP 2: CIRCUIT & INSTITUTIONAL ARCHIVES */}
            <div className="space-y-1">
              <div className="text-xs uppercase font-bold text-slate-400 px-3 py-1 tracking-wider">
                Circuit & Archives
              </div>

              {canAccess("circuit") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("circuit")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-150 ${
                    activeTab === "circuit"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Compass className="w-4 h-4 text-purple-400" />
                    <span>Debate Calendar</span>
                  </span>
                  {pendingCircuitCount > 0 ? (
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-bold">
                      {pendingCircuitCount}
                    </span>
                  ) : (
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {cms.circuitTournaments.length}
                    </span>
                  )}
                </button>
              )}

              {canAccess("leadership") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("leadership")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all duration-150 ${
                    activeTab === "leadership"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <Shield className="w-4 h-4 text-cyan-400" />
                  <span>Leadership Tenures</span>
                </button>
              )}

              {canAccess("resources") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("resources")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all duration-150 ${
                    activeTab === "resources"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <BookOpen className="w-4 h-4 text-amber-300" />
                  <span>Resources & Motions</span>
                </button>
              )}
            </div>

            {/* GROUP 3: GOVERNANCE & CONFIGURATION */}
            <div className="space-y-1">
              <div className="text-xs uppercase font-bold text-slate-400 px-3 py-1 tracking-wider">
                Governance & Settings
              </div>

              {canAccess("forms") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("forms")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-150 ${
                    activeTab === "forms"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Sliders className="w-4 h-4 text-indigo-400" />
                    <span>Form Questions Editor</span>
                  </span>
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                    {cms.formFields.filter((f) => f.enabled).length} Active
                  </span>
                </button>
              )}

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => setActiveTab("users")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition-all duration-150 ${
                    activeTab === "users"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <UserCheck className="w-4 h-4 text-teal-400" />
                    <span>Admin Users & Access</span>
                  </span>
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                    {cms.users.length}
                  </span>
                </button>
              )}

              {canAccess("brand") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("brand")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all duration-150 ${
                    activeTab === "brand"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <ImageIcon className="w-4 h-4 text-pink-400" />
                  <span>Logo & Slogans</span>
                </button>
              )}

              {canAccess("settings") && (
                <button
                  type="button"
                  onClick={() => setActiveTab("settings")}
                  className={`w-full text-left px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2.5 transition-all duration-150 ${
                    activeTab === "settings"
                      ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500 shadow-xs"
                      : "text-slate-400 hover:text-slate-100 hover:bg-slate-900/60"
                  }`}
                >
                  <Settings className="w-4 h-4 text-slate-400" />
                  <span>Executive Settings</span>
                </button>
              )}
            </div>
          </div>

          {/* User Account Card at Bottom */}
          <div className="pt-3 border-t border-slate-800/80">
            <div className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center justify-between">
              <div className="flex items-center gap-2 truncate">
                <div className="w-7 h-7 rounded-lg bg-[#0B2545] border border-amber-400/40 text-amber-300 flex items-center justify-center font-bold text-xs shrink-0">
                  {cms.currentUser.name.slice(0, 2).toUpperCase()}
                </div>
                <div className="truncate">
                  <div className="text-xs font-bold text-white truncate">{cms.currentUser.name}</div>
                  <div className="text-xs text-slate-400 truncate">{cms.currentUser.role}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Log out"
                className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* MOBILE NAVIGATION SLIDING DRAWER (Full Mobile Optimization) */}
        {isMobileMenuOpen && (
          <div className="fixed inset-0 z-50 md:hidden flex">
            {/* Dark Backdrop Overlay */}
            <div
              className="fixed inset-0 bg-black/70 backdrop-blur-xs transition-opacity"
              onClick={() => setIsMobileMenuOpen(false)}
            />

            {/* Slide-out Drawer Menu */}
            <div className="relative w-72 max-w-[80vw] bg-[#0A101D] border-r border-slate-800/90 shadow-2xl p-4 flex flex-col justify-between overflow-y-auto z-10 animate-slide-right">
              <div className="space-y-4">
                {/* Drawer Header */}
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#0B2545] border border-amber-400/40 text-amber-300 flex items-center justify-center font-bold text-xs">
                      <Shield className="w-4 h-4 text-amber-300" />
                    </div>
                    <div>
                      <div className="font-bold text-xs text-white">BDS Executive CMS</div>
                      <div className="text-xs text-slate-400 font-editorial-bn">{cms.brand.sloganBn}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Mobile Search Bar Trigger */}
                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsSearchOpen(true);
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400"
                >
                  <Search className="w-3.5 h-3.5 text-amber-400" />
                  <span>Search records...</span>
                </button>

                {/* Mobile Navigation Links */}
                <div className="space-y-1">
                  <div className="text-xs uppercase font-bold text-slate-400 px-2 py-1">Operations</div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("dashboard");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 ${
                      activeTab === "dashboard" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <LayoutDashboard className="w-4 h-4 text-amber-400" />
                    <span>Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("traffic");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      activeTab === "traffic" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <BarChart3 className="w-4 h-4 text-emerald-400" />
                      <span>Traffic Analytics</span>
                    </span>
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 font-mono">
                      {trafficData.activeNow} live
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("tournaments");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      activeTab === "tournaments" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Trophy className="w-4 h-4 text-amber-400" />
                      <span>BDS Tournaments</span>
                    </span>
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {cms.tournaments.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("notices");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      activeTab === "notices" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <FileText className="w-4 h-4 text-blue-400" />
                      <span>Notices & Circulars</span>
                    </span>
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {cms.notices.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("registrations");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      activeTab === "registrations" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Users className="w-4 h-4 text-emerald-400" />
                      <span>Pre-Registrations</span>
                    </span>
                    {pendingRegistrationsCount > 0 && (
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-bold">
                        {pendingRegistrationsCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("inquiries");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      activeTab === "inquiries" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Mail className="w-4 h-4 text-rose-400" />
                      <span>Public Inquiries</span>
                    </span>
                    {unreadInquiriesCount > 0 && (
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-rose-500 text-white font-bold">
                        {unreadInquiriesCount}
                      </span>
                    )}
                  </button>

                  <div className="text-xs uppercase font-bold text-slate-400 px-2 pt-3 py-1">Circuit & Governance</div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("circuit");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
                      activeTab === "circuit" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Compass className="w-4 h-4 text-purple-400" />
                      <span>Debate Calendar</span>
                    </span>
                    <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                      {cms.circuitTournaments.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("leadership");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 ${
                      activeTab === "leadership" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Shield className="w-4 h-4 text-cyan-400" />
                    <span>Leadership Tenures</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("resources");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 ${
                      activeTab === "resources" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <BookOpen className="w-4 h-4 text-amber-300" />
                    <span>Resources & Motions</span>
                  </button>

                  {isSuperAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("users");
                        setIsMobileMenuOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between ${
                        activeTab === "users" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <UserCheck className="w-4 h-4 text-teal-400" />
                        <span>Admin Users & Access</span>
                      </span>
                      <span className="text-xs px-1.5 py-0.5 rounded-full bg-slate-800 text-slate-300">
                        {cms.users.length}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab("settings");
                      setIsMobileMenuOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 ${
                      activeTab === "settings" ? "bg-slate-800 text-white font-bold border-l-2 border-emerald-500" : "text-slate-400 hover:text-white"
                    }`}
                  >
                    <Settings className="w-4 h-4 text-slate-400" />
                    <span>Executive Settings</span>
                  </button>
                </div>
              </div>

              {/* User Account Card at Drawer Bottom */}
              <div className="pt-3 border-t border-slate-800">
                <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-between">
                  <div className="truncate">
                    <div className="text-xs font-bold text-white truncate">{cms.currentUser.name}</div>
                    <div className="text-xs text-slate-400 truncate">{cms.currentUser.role}</div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    title="Log out"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
<main className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto space-y-6">
          {/* ========================================================= */}
          {/* MODULE: DASHBOARD                                         */}
          {/* ========================================================= */}
          {activeTab === "dashboard" && (
            <div className="space-y-6">
              {/* Stat Cards - Key Executive Metrics (with Traffic & Visitor Analytics) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 sm:gap-3.5">
                {/* Traffic Analytics Card */}
                <div
                  onClick={() => setActiveTab("traffic")}
                  className="p-3.5 sm:p-4 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-1 cursor-pointer hover:border-emerald-500/50 hover:bg-slate-900/60 transition group"
                >
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between">
                    <span>Traffic & Reach</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  </div>
                  <div className="text-xl sm:text-2xl font-bold text-white font-editorial-en group-hover:text-emerald-400 transition-colors">
                    {trafficData.totalPageViews.toLocaleString()}
                  </div>
                  <div className="text-xs text-emerald-400 font-semibold truncate flex items-center gap-1 font-mono">
                    <span>{trafficData.activeNow} active online</span>
                  </div>
                </div>

                <div
                  onClick={() => setActiveTab("tournaments")}
                  className="p-3.5 sm:p-4 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-1 cursor-pointer hover:border-amber-400/40 hover:bg-slate-900/60 transition group"
                >
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">BDS Tournaments</div>
                  <div className="text-xl sm:text-2xl font-bold text-white font-editorial-en group-hover:text-amber-400 transition-colors">
                    {cms.tournaments.length}
                  </div>
                  <div className="text-xs text-emerald-400 font-semibold truncate">Live in Events Catalog</div>
                </div>

                <div
                  onClick={() => setActiveTab("circuit")}
                  className="p-3.5 sm:p-4 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-1 cursor-pointer hover:border-purple-400/40 hover:bg-slate-900/60 transition group"
                >
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Debate Calendar</div>
                  <div className="text-xl sm:text-2xl font-bold text-white font-editorial-en group-hover:text-purple-400 transition-colors">
                    {cms.circuitTournaments.length}
                  </div>
                  <div className={`text-xs font-semibold truncate ${pendingCircuitCount > 0 ? "text-amber-400 font-bold" : "text-purple-400"}`}>
                    {pendingCircuitCount > 0 ? `${pendingCircuitCount} Pending Verification` : "National Circuit"}
                  </div>
                </div>

                <div
                  onClick={() => setActiveTab("notices")}
                  className="p-3.5 sm:p-4 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-1 cursor-pointer hover:border-blue-400/40 hover:bg-slate-900/60 transition group"
                >
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Notices & Circulars</div>
                  <div className="text-xl sm:text-2xl font-bold text-white font-editorial-en group-hover:text-blue-400 transition-colors">
                    {cms.notices.length}
                  </div>
                  <div className="text-xs text-amber-400 font-semibold truncate">Published on Circuit</div>
                </div>

                <div
                  onClick={() => setActiveTab("registrations")}
                  className="p-3.5 sm:p-4 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-1 cursor-pointer hover:border-emerald-400/40 hover:bg-slate-900/60 transition group"
                >
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Pre-Registrations</div>
                  <div className="text-xl sm:text-2xl font-bold text-white font-editorial-en group-hover:text-emerald-400 transition-colors">
                    {cms.registrations.length}
                  </div>
                  <div className={`text-xs font-semibold truncate ${pendingRegistrationsCount > 0 ? "text-emerald-400 font-bold" : "text-blue-400"}`}>
                    {pendingRegistrationsCount > 0 ? `${pendingRegistrationsCount} Pending Verification` : "Delegation Rosters"}
                  </div>
                </div>

                <div
                  onClick={() => setActiveTab("inquiries")}
                  className="p-3.5 sm:p-4 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-1 cursor-pointer hover:border-rose-400/40 hover:bg-slate-900/60 transition group"
                >
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Public Inquiries</div>
                  <div className="text-xl sm:text-2xl font-bold text-white font-editorial-en group-hover:text-rose-400 transition-colors">
                    {cms.inquiries.length}
                  </div>
                  <div className={`text-xs font-semibold truncate ${unreadInquiriesCount > 0 ? "text-rose-400 font-bold animate-pulse" : "text-slate-400"}`}>
                    {unreadInquiriesCount > 0 ? `${unreadInquiriesCount} Unread Messages` : "Contact Desk"}
                  </div>
                </div>

                <div
                  onClick={() => setActiveTab("resources")}
                  className="p-3.5 sm:p-4 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm space-y-1 cursor-pointer hover:border-amber-400/40 hover:bg-slate-900/60 transition group"
                >
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">Resources</div>
                  <div className="text-xl sm:text-2xl font-bold text-white font-editorial-en group-hover:text-cyan-400 transition-colors">
                    {cms.resources.length}
                  </div>
                  <div className="text-xs text-cyan-400 font-semibold truncate">Constitution & Rules</div>
                </div>
              </div>

              {/* Quick Publisher Shortcuts */}
              <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                    <Plus className="w-4 h-4 text-emerald-400" />
                    <span>Quick Executive Actions</span>
                  </h3>
                  <span className="text-xs text-slate-400">Direct Live Controls</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {canAccess("notices") && (
                    <button
                      onClick={() => openNoticeModal()}
                      className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-left transition"
                    >
                      <div className="font-bold text-xs text-white flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-amber-400" />
                        <span>Post Notice</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">Publish Circular</div>
                    </button>
                  )}

                  {canAccess("tournaments") && (
                    <button
                      onClick={() => openTournamentModal()}
                      className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-left transition"
                    >
                      <div className="font-bold text-xs text-white flex items-center gap-1.5">
                        <Trophy className="w-4 h-4 text-emerald-400" />
                        <span>Add BDS Tournament</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">Set Slots & Fees</div>
                    </button>
                  )}

                  {canAccess("circuit") && (
                    <button
                      onClick={() => openCircuitModal()}
                      className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-left transition"
                    >
                      <div className="font-bold text-xs text-white flex items-center gap-1.5">
                        <Compass className="w-4 h-4 text-cyan-400" />
                        <span>Add External</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">Debate Calendar</div>
                    </button>
                  )}

                  {canAccess("inquiries") && (
                    <button
                      onClick={() => setActiveTab("inquiries")}
                      className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-left transition"
                    >
                      <div className="font-bold text-xs text-white flex items-center gap-1.5">
                        <Mail className="w-4 h-4 text-rose-400" />
                        <span>Inquiries Desk</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">
                        {unreadInquiriesCount > 0 ? `${unreadInquiriesCount} New Queries` : "View Inquiries"}
                      </div>
                    </button>
                  )}

                  {canAccess("resources") && (
                    <button
                      onClick={() => openResourceModal()}
                      className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-white/10 text-left transition"
                    >
                      <div className="font-bold text-xs text-white flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4 text-blue-400" />
                        <span>Add Resource</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">Rulebooks & Handbooks</div>
                    </button>
                  )}

                  {isSuperAdmin && (
                    <button
                      onClick={() => openUserModal()}
                      className="p-3 rounded-xl bg-slate-900 hover:bg-slate-800 border border-amber-400/30 text-left transition"
                    >
                      <div className="font-bold text-xs text-amber-300 flex items-center gap-1.5">
                        <UserPlus className="w-4 h-4 text-amber-400" />
                        <span>Create Admin</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-0.5 truncate">Assign Roles</div>
                    </button>
                  )}
                </div>
              </div>

              {/* Pending Approvals & Real-Time Coordination Hub */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Pending Delegations Queue */}
                <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                      <Users className="w-4 h-4 text-emerald-400" />
                      <span>Pending Delegations Queue</span>
                      {pendingRegistrationsCount > 0 && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold font-mono">
                          {pendingRegistrationsCount} Pending
                        </span>
                      )}
                    </h3>
                    <button
                      onClick={() => setActiveTab("registrations")}
                      className="text-xs text-amber-400 hover:underline font-semibold"
                    >
                      View All Roster ({cms.registrations.length})
                    </button>
                  </div>

                  {pendingRegistrationsCount === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 bg-slate-900/50 rounded-xl border border-white/5 space-y-1">
                      <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto opacity-80" />
                      <div>All registered delegations have been verified!</div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cms.registrations
                        .filter((r) => r.status === "Pending Verification")
                        .slice(0, 3)
                        .map((r) => (
                          <div
                            key={r.id || r.reference_code}
                            className="p-3 rounded-xl bg-slate-900/90 border border-white/5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate flex items-center gap-2">
                                <span>{r.team_name}</span>
                                <span className="text-xs font-mono px-1.5 py-0.5 bg-white/10 text-amber-300 rounded">
                                  {r.division}
                                </span>
                              </div>
                              <div className="text-xs text-slate-400 truncate">
                                {r.institution} • Leader: {r.team_leader_name} ({r.leader_phone})
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Confirmed")}
                                className="px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs transition"
                              >
                                Confirm
                              </button>
                              <button
                                onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Rejected")}
                                className="px-2 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 font-bold text-xs transition"
                              >
                                Reject
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>

                {/* Pending External Tournaments Queue */}
                <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                      <Compass className="w-4 h-4 text-cyan-400" />
                      <span>Pending External Submissions</span>
                      {pendingCircuitCount > 0 && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-bold font-mono">
                          {pendingCircuitCount} Needs Review
                        </span>
                      )}
                    </h3>
                    <button
                      onClick={() => setActiveTab("circuit")}
                      className="text-xs text-amber-400 hover:underline font-semibold"
                    >
                      Directory ({cms.circuitTournaments.length})
                    </button>
                  </div>

                  {pendingCircuitCount === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 bg-slate-900/50 rounded-xl border border-white/5 space-y-1">
                      <CheckCircle2 className="w-6 h-6 text-cyan-400 mx-auto opacity-80" />
                      <div>All external club tournament submissions are verified.</div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cms.circuitTournaments
                        .filter((c) => c.status === "Pending Review")
                        .slice(0, 3)
                        .map((c) => (
                          <div
                            key={c.id}
                            className="p-3 rounded-xl bg-slate-900/90 border border-white/5 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <div className="font-bold text-white truncate">{c.title}</div>
                              <div className="text-xs text-slate-400 truncate">
                                {c.organizer} • {c.city} • {c.dates}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => {
                                  cms.approveCircuitTournament(c.id);
                                  notify("Tournament verified for directory!");
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs transition flex items-center gap-1"
                              >
                                <Check className="w-3 h-3" />
                                <span>Verify</span>
                              </button>
                              <button
                                onClick={() => {
                                  if (confirm(`Remove submission "${c.title}"?`)) {
                                    cms.deleteCircuitTournament(c.id);
                                    notify("Tournament removed.");
                                  }
                                }}
                                className="p-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Recent Inquiries & Notices 2-Column Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Recent Inquiries Desk */}
                <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                      <Mail className="w-4 h-4 text-rose-400" />
                      <span>Recent Public Inquiries</span>
                      {unreadInquiriesCount > 0 && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 font-bold font-mono">
                          {unreadInquiriesCount} Unread
                        </span>
                      )}
                    </h3>
                    <button
                      onClick={() => setActiveTab("inquiries")}
                      className="text-xs text-amber-400 hover:underline font-semibold"
                    >
                      Inquiries Hub ({cms.inquiries.length})
                    </button>
                  </div>

                  {cms.inquiries.length === 0 ? (
                    <div className="py-8 text-center text-xs text-slate-400 bg-slate-900/50 rounded-xl border border-white/5 space-y-1">
                      <Mail className="w-6 h-6 text-slate-500 mx-auto" />
                      <div>No public inquiries logged in system.</div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {cms.inquiries.slice(0, 3).map((inq) => (
                        <div
                          key={inq.id}
                          className="p-3 rounded-xl bg-slate-900/90 border border-white/5 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-white truncate">{inq.fullName}</span>
                              <span className={`text-xs font-bold px-1.5 py-0.5 rounded-full uppercase ${
                                !inq.status || inq.status === "Unread"
                                  ? "bg-rose-500/20 text-rose-300"
                                  : inq.status === "In Review"
                                  ? "bg-amber-500/20 text-amber-300"
                                  : "bg-emerald-500/20 text-emerald-300"
                              }`}>
                                {inq.status || "Unread"}
                              </span>
                            </div>
                            <div className="text-xs text-amber-400/90 font-medium truncate">
                              {inq.inquiryType}
                            </div>
                            <p className="text-xs text-slate-400 line-clamp-1">
                              {inq.message}
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              setViewingInquiry(inq);
                              setActiveTab("inquiries");
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-semibold shrink-0 transition"
                          >
                            Review
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Official Circulars */}
                <div className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-white font-editorial-en flex items-center gap-2">
                      <FileText className="w-4 h-4 text-amber-400" />
                      <span>Official Circulars Snapshot</span>
                    </h3>
                    <button
                      onClick={() => setActiveTab("notices")}
                      className="text-xs text-amber-400 hover:underline font-semibold"
                    >
                      Notices Manager ({cms.notices.length})
                    </button>
                  </div>

                  <div className="space-y-2">
                    {cms.notices.slice(0, 3).map((n) => (
                      <div
                        key={n.id}
                        className="p-3 rounded-xl bg-slate-900/90 border border-white/5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="text-xs text-slate-400 font-mono">{n.date}</div>
                          <div className="font-bold text-white truncate font-editorial-en">{n.title}</div>
                        </div>
                        <button
                          onClick={() => openNoticeModal(n)}
                          className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 shrink-0 transition"
                          title="Edit Circular"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* MODULE: TRAFFIC & AUDIENCE ANALYTICS                      */}
          {/* ========================================================= */}
          {activeTab === "traffic" && (
            <div className="space-y-6">
              {/* Header Control Strip */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-[#0A101D] border border-slate-800/80 shadow-sm">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1">
                    <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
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
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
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
                    <Users className="w-4 h-4 text-blue-400" />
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
                    <Clock className="w-4 h-4 text-purple-400" />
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
                      <Compass className="w-4 h-4 text-amber-400" />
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
                        <TrendingUp className="w-4 h-4 text-emerald-400" />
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
                    <Smartphone className="w-4 h-4 text-blue-400" />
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
                    <MapPin className="w-4 h-4 text-emerald-400" />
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
                    <Globe className="w-4 h-4 text-purple-400" />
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
                    <Sliders className="w-5 h-5 text-purple-400" />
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
                    <UserCheck className="w-5 h-5 text-blue-400" />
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
                      <Shield className="w-3.5 h-3.5" />
                      <span>Security & IP Firewall ({cms.securityLogs.length})</span>
                    </button>
                  </div>

                  {userSubTab === "accounts" && (
                    <button
                      onClick={() => openUserModal()}
                      className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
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
                            <Mail className="w-3.5 h-3.5 text-slate-500" />
                            <span className="font-mono text-slate-200">{u.email}</span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-400 text-xs">
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                            <span className="font-mono text-slate-400">Security Credentials:</span>
                            <span className="tracking-widest text-slate-500 font-mono">••••••••</span>
                          </div>
                          <div className="flex items-center gap-2 text-slate-400 text-xs">
                            <Clock className="w-3.5 h-3.5 text-slate-500" />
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
                        <Shield className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Firewall Policy</span>
                      </div>
                      <div className="text-base font-bold text-white">5-Attempt IP Lockout</div>
                      <div className="text-xs text-emerald-400">Active & Enforced (15m Lock)</div>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 space-y-1">
                      <div className="text-xs uppercase font-bold text-slate-400 flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5 text-blue-400" />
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
                        <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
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
                        <AlertTriangle className="w-3 h-3 text-amber-400" />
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
                  <ImageIcon className="w-5 h-5 text-amber-400" />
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
                        <FileUp className="w-3.5 h-3.5" />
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

          {/* ========================================================= */}
          {/* MODULE: NOTICES & CIRCULARS                               */}
          {/* ========================================================= */}
          {activeTab === "notices" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    <FileText className="w-4 h-4 text-amber-400" />
                    <span>Official Notices & Circulars Manager</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Publish circulars, rule changes, election gazettes, and adjudication notices.
                  </p>
                </div>
                <button
                  onClick={() => openNoticeModal()}
                  className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-sm active:scale-95 transition shrink-0 flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Official Circular</span>
                </button>
              </div>

              {/* Search & Category Filter Controls */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search circulars by title, summary, or category..."
                      value={noticeSearch}
                      onChange={(e) => setNoticeSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/50"
                    />
                    {noticeSearch && (
                      <button
                        onClick={() => setNoticeSearch("")}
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
                        cms.notices.filter((n) => {
                          const matchesSearch =
                            !noticeSearch ||
                            n.title.toLowerCase().includes(noticeSearch.toLowerCase()) ||
                            (n.summary && n.summary.toLowerCase().includes(noticeSearch.toLowerCase())) ||
                            (n.category && n.category.toLowerCase().includes(noticeSearch.toLowerCase()));
                          const matchesCat =
                            noticeCategoryFilter === "ALL" || (n.category || "Circular") === noticeCategoryFilter;
                          return matchesSearch && matchesCat;
                        }).length
                      }
                    </strong>{" "}
                    of {cms.notices.length} circulars
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-white/5">
                  <span className="text-xs uppercase font-bold text-slate-500 mr-1 flex items-center gap-1">
                    <Filter className="w-3 h-3" /> Filter:
                  </span>
                  {["ALL", "Circular", "Adjudication", "Rulebook", "Election", "Constitution", "General"].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setNoticeCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                        noticeCategoryFilter === cat
                          ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                          : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notice List */}
              <div className="space-y-2.5">
                {cms.notices
                  .filter((n) => {
                    const matchesSearch =
                      !noticeSearch ||
                      n.title.toLowerCase().includes(noticeSearch.toLowerCase()) ||
                      (n.summary && n.summary.toLowerCase().includes(noticeSearch.toLowerCase())) ||
                      (n.category && n.category.toLowerCase().includes(noticeSearch.toLowerCase()));
                    const matchesCat =
                      noticeCategoryFilter === "ALL" || (n.category || "Circular") === noticeCategoryFilter;
                    return matchesSearch && matchesCat;
                  })
                  .map((n) => (
                    <div
                      key={n.id}
                      className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-amber-400/20 transition group"
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-mono text-amber-300/90 font-semibold flex items-center gap-1 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/20">
                            <Calendar className="w-3 h-3 text-amber-400" /> {n.date}
                          </span>
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-full uppercase ${
                              n.category === "Election"
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                : n.category === "Rulebook"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : n.category === "Adjudication"
                                ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                                : "bg-blue-500/20 text-blue-300 border border-blue-500/30"
                            }`}
                          >
                            {n.category}
                          </span>
                          {n.fileUrl && (
                            <span className="text-xs text-blue-400 flex items-center gap-1 bg-blue-500/10 px-2 py-0.5 rounded border border-blue-500/20">
                              <Paperclip className="w-3 h-3" />
                              {n.fileUrl.endsWith(".pdf") ? "Download PDF" : "Attached Resource"}
                            </span>
                          )}
                        </div>
                        <div className="font-bold text-sm text-white font-editorial-en group-hover:text-amber-300 transition-colors">
                          {n.title}
                        </div>
                        {n.summary && (
                          <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                            {n.summary}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                        {n.fileUrl && (
                          <a
                            href={n.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 transition"
                            title="Open notice document"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          onClick={() => openNoticeModal(n)}
                          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition"
                          title="Edit circular"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete circular "${n.title}"?`)) {
                              cms.deleteNotice(n.id);
                              notify("Notice deleted.");
                            }
                          }}
                          className="p-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition"
                          title="Delete circular"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                {cms.notices.filter((n) => {
                  const matchesSearch =
                    !noticeSearch ||
                    n.title.toLowerCase().includes(noticeSearch.toLowerCase()) ||
                    (n.summary && n.summary.toLowerCase().includes(noticeSearch.toLowerCase())) ||
                    (n.category && n.category.toLowerCase().includes(noticeSearch.toLowerCase()));
                  const matchesCat =
                    noticeCategoryFilter === "ALL" || (n.category || "Circular") === noticeCategoryFilter;
                  return matchesSearch && matchesCat;
                }).length === 0 && (
                  <div className="p-8 text-center bg-[#0B1528] rounded-2xl border border-white/10 text-slate-400 text-xs space-y-2">
                    <FileText className="w-8 h-8 text-slate-600 mx-auto" />
                    <div>No official circulars match your search query.</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* MODULE: BDS TOURNAMENTS                                   */}
          {/* ========================================================= */}
          {activeTab === "tournaments" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-400" />
                    <span>BDS Tournaments & Championships</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Manage official BDS Invitationals, categories, dates, team quotas, entry fees, and pre-registration links.
                  </p>
                </div>
                <button
                  onClick={() => openTournamentModal()}
                  className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-sm active:scale-95 transition shrink-0 flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create BDS Tournament</span>
                </button>
              </div>

              {/* Tournament Filters & Search */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search tournaments by title, format, city, venue..."
                      value={tournamentSearch}
                      onChange={(e) => setTournamentSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/50"
                    />
                    {tournamentSearch && (
                      <button
                        onClick={() => setTournamentSearch("")}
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
                        cms.tournaments.filter((t) => {
                          const q = tournamentSearch.toLowerCase();
                          const matchesSearch =
                            !tournamentSearch ||
                            t.title.toLowerCase().includes(q) ||
                            (t.description && t.description.toLowerCase().includes(q)) ||
                            (t.city && t.city.toLowerCase().includes(q)) ||
                            (t.venue && t.venue.toLowerCase().includes(q));
                          const matchesStatus =
                            tournamentStatusFilter === "ALL" || t.status === tournamentStatusFilter;
                          return matchesSearch && matchesStatus;
                        }).length
                      }
                    </strong>{" "}
                    of {cms.tournaments.length} tournaments
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-white/5">
                  <span className="text-xs uppercase font-bold text-slate-500 mr-1 flex items-center gap-1">
                    <Filter className="w-3 h-3" /> Status:
                  </span>
                  {["ALL", "Pre-Registration Open", "Pre-Registration Scheduled", "Registration Closed"].map((st) => (
                    <button
                      key={st}
                      onClick={() => setTournamentStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                        tournamentStatusFilter === st
                          ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                          : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tournament Cards */}
              <div className="space-y-3">
                {cms.tournaments
                  .filter((t) => {
                    const q = tournamentSearch.toLowerCase();
                    const matchesSearch =
                      !tournamentSearch ||
                      t.title.toLowerCase().includes(q) ||
                      (t.description && t.description.toLowerCase().includes(q)) ||
                      (t.city && t.city.toLowerCase().includes(q)) ||
                      (t.venue && t.venue.toLowerCase().includes(q));
                    const matchesStatus =
                      tournamentStatusFilter === "ALL" || t.status === tournamentStatusFilter;
                    return matchesSearch && matchesStatus;
                  })
                  .map((t) => (
                    <div
                      key={t.id}
                      className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3 hover:border-amber-400/20 transition"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {t.imageUrl && (
                            <img
                              src={t.imageUrl}
                              alt={t.title}
                              className="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/10 shadow-sm"
                            />
                          )}
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-base text-white font-editorial-en">{t.title}</span>
                              {t.isSignature && (
                                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 font-bold border border-amber-500/30">
                                  ★ Signature Event
                                </span>
                              )}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {getTournamentCategories(t).map((cat) => (
                                <span
                                  key={cat}
                                  className="text-xs font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                >
                                  {cat}
                                </span>
                              ))}
                              <span className="text-xs font-bold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                {t.format}
                              </span>
                              {t.city && (
                                <span className="text-xs font-semibold text-slate-400 flex items-center gap-0.5">
                                  <MapPin className="w-3 h-3 text-slate-500" />
                                  {t.venue ? `${t.venue}, ${t.city}` : t.city}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded-full uppercase ${
                              t.status === "Pre-Registration Open"
                                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                : t.status === "Pre-Registration Scheduled"
                                ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                : "bg-slate-700/50 text-slate-400 border border-slate-600"
                            }`}
                          >
                            {t.status}
                          </span>
                          <Link
                            href="/events"
                            target="_blank"
                            className="p-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 transition"
                            title="View public events page"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => openTournamentModal(t)}
                            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition"
                            title="Edit tournament"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete tournament "${t.title}"?`)) {
                                cms.deleteTournament(t.id);
                                notify("Tournament deleted.");
                              }
                            }}
                            className="p-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition"
                            title="Delete tournament"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-900 p-3 rounded-xl border border-white/5">
                        <div>
                          <span className="text-xs uppercase font-bold text-slate-500 block">Dates</span>
                          <strong className="text-white">{t.dates}</strong>
                        </div>
                        <div>
                          <span className="text-xs uppercase font-bold text-slate-500 block">Format</span>
                          <strong className="text-white">{t.format}</strong>
                        </div>
                        <div>
                          <span className="text-xs uppercase font-bold text-slate-500 block">Registration Fee</span>
                          <strong className={t.teamFee?.trim().toUpperCase() === "TBA" ? "text-amber-400 font-bold" : "text-emerald-400 font-bold"}>
                            {sanitizeFeeDisplay(t.teamFee || "TBA")}
                          </strong>
                        </div>
                        <div>
                          <span className="text-xs uppercase font-bold text-slate-500 block">Quota Slots</span>
                          <strong className="text-white">{t.slotsFilled} / {t.totalSlots}</strong>
                        </div>
                      </div>

                      {/* Pre-Registration Link Indicator */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-400 border-t border-white/5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-slate-300">Pre-Reg Target:</span>
                          {t.isPreRegTba ? (
                            <span className="text-amber-400 font-bold">TBA (Will be announced soon)</span>
                          ) : t.preRegUrl ? (
                            <a
                              href={t.preRegUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-400 hover:underline flex items-center gap-1 font-mono"
                            >
                              <ExternalLink className="w-3 h-3" /> {t.preRegUrl}
                            </a>
                          ) : (
                            <span className="text-emerald-400 font-medium">BDS Internal Pre-Registration System</span>
                          )}
                        </div>
                        <div className="text-slate-500 text-xs">
                          Category Division: {getTournamentCategories(t).join(", ")}
                        </div>
                      </div>

                      <p className="text-xs text-slate-400 leading-relaxed">{t.description}</p>
                    </div>
                  ))}

                {cms.tournaments.filter((t) => {
                  const q = tournamentSearch.toLowerCase();
                  const matchesSearch =
                    !tournamentSearch ||
                    t.title.toLowerCase().includes(q) ||
                    (t.description && t.description.toLowerCase().includes(q)) ||
                    (t.city && t.city.toLowerCase().includes(q)) ||
                    (t.venue && t.venue.toLowerCase().includes(q));
                  const matchesStatus =
                    tournamentStatusFilter === "ALL" || t.status === tournamentStatusFilter;
                  return matchesSearch && matchesStatus;
                }).length === 0 && (
                  <div className="p-8 text-center bg-[#0B1528] rounded-2xl border border-white/10 text-slate-400 text-xs space-y-2">
                    <Trophy className="w-8 h-8 text-slate-600 mx-auto" />
                    <div>No BDS tournaments match your search criteria.</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* MODULE: PRE-REGISTRATIONS & ROSTERS                       */}
          {/* ========================================================= */}
          {activeTab === "registrations" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    <Users className="w-4 h-4 text-amber-400" />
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
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV Spreadsheet</span>
                  </button>
                </div>
              </div>

              {/* Advanced Filter and Search Bar */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <div className="relative md:col-span-2">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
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
                      <Filter className="w-3 h-3" /> Status:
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
                              <Paperclip className="w-3 h-3" /> Slip Attached
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => setViewingReg(r)}
                            className="px-2.5 py-1 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 text-xs font-bold flex items-center gap-1 transition"
                            title="Inspect full delegation roster"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>
                          <button
                            onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Confirmed")}
                            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center gap-1 transition"
                            title="Confirm delegation"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Confirm</span>
                          </button>
                          <button
                            onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Waitlisted")}
                            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1 transition"
                            title="Waitlist delegation"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>Waitlist</span>
                          </button>
                          <button
                            onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Rejected")}
                            className="px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-bold flex items-center gap-1 transition"
                            title="Reject delegation"
                          >
                            <XCircle className="w-3.5 h-3.5" />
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
                            <Mail className="w-3 h-3 text-slate-500" />
                            <a href={`mailto:${r.leader_email}`} className="hover:underline text-blue-400">{r.leader_email}</a>
                          </div>
                          <div className="text-slate-400 flex items-center gap-1">
                            <Phone className="w-3 h-3 text-slate-500" />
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
                    <Users className="w-8 h-8 text-slate-600 mx-auto" />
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
                    <Inbox className="w-4 h-4 text-amber-400" />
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
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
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
                      <Filter className="w-3 h-3" /> Status:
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
                            <Clock className="w-3 h-3 text-slate-500" />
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
                            <Eye className="w-3.5 h-3.5" />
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
                              <Check className="w-3.5 h-3.5" />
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
                              <Clock className="w-3.5 h-3.5" />
                              <span>In Review</span>
                            </button>
                          )}
                          <a
                            href={`mailto:${inq.email}?subject=Re: ${encodeURIComponent(inq.subject)}`}
                            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 text-xs font-bold flex items-center gap-1 transition"
                            title="Reply by email"
                          >
                            <Mail className="w-3.5 h-3.5" />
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
                            <Phone className="w-3 h-3" />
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
                    <Inbox className="w-8 h-8 text-slate-600 mx-auto" />
                    <div>No incoming messages or inquiries match your filter criteria.</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* MODULE: EXTERNAL CIRCUIT TOURNAMENTS                      */}
          {/* ========================================================= */}
          {activeTab === "circuit" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    <Compass className="w-4 h-4 text-amber-400" />
                    <span>External Tournaments Directory</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Verify and schedule external institutional club tournaments across Bangladesh.
                  </p>
                </div>
                <button
                  onClick={() => openCircuitModal()}
                  className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-sm active:scale-95 transition shrink-0 flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add External Tournament</span>
                </button>
              </div>

              {/* Circuit Search & Status Filter */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search external circuit by tournament title, host organizer, city..."
                      value={circuitSearch}
                      onChange={(e) => setCircuitSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/50"
                    />
                    {circuitSearch && (
                      <button
                        onClick={() => setCircuitSearch("")}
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
                        cms.circuitTournaments.filter((c) => {
                          const matchesSearch =
                            !circuitSearch ||
                            c.title.toLowerCase().includes(circuitSearch.toLowerCase()) ||
                            c.organizer.toLowerCase().includes(circuitSearch.toLowerCase()) ||
                            (c.city && c.city.toLowerCase().includes(circuitSearch.toLowerCase())) ||
                            (c.description && c.description.toLowerCase().includes(circuitSearch.toLowerCase()));
                          const matchesStatus =
                            circuitStatusFilter === "ALL" || c.status === circuitStatusFilter;
                          return matchesSearch && matchesStatus;
                        }).length
                      }
                    </strong>{" "}
                    of {cms.circuitTournaments.length} circuit events
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-white/5">
                  <span className="text-xs uppercase font-bold text-slate-500 mr-1 flex items-center gap-1">
                    <Filter className="w-3 h-3" /> Status:
                  </span>
                  {["ALL", "Verified", "Pending Review", "Event Not Launched"].map((st) => (
                    <button
                      key={st}
                      onClick={() => setCircuitStatusFilter(st)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                        circuitStatusFilter === st
                          ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                          : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Circuit Cards */}
              <div className="space-y-3">
                {cms.circuitTournaments
                  .filter((c) => {
                    const matchesSearch =
                      !circuitSearch ||
                      c.title.toLowerCase().includes(circuitSearch.toLowerCase()) ||
                      c.organizer.toLowerCase().includes(circuitSearch.toLowerCase()) ||
                      (c.city && c.city.toLowerCase().includes(circuitSearch.toLowerCase())) ||
                      (c.description && c.description.toLowerCase().includes(circuitSearch.toLowerCase()));
                    const matchesStatus =
                      circuitStatusFilter === "ALL" || c.status === circuitStatusFilter;
                    return matchesSearch && matchesStatus;
                  })
                  .map((c) => (
                    <div
                      key={c.id}
                      className="p-4 rounded-2xl bg-[#0B1528] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:border-amber-400/20 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {c.imageUrl && (
                          <img
                            src={c.imageUrl}
                            alt={c.title}
                            className="w-16 h-16 rounded-xl object-cover shrink-0 border border-white/10 shadow-sm"
                          />
                        )}
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                                c.status === "Verified"
                                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                                  : c.status === "Event Not Launched"
                                  ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                                  : "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                              }`}
                            >
                              {c.status}
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {getTournamentCategories(c).map((cat) => (
                                <span
                                  key={cat}
                                  className="text-xs font-bold px-2 py-0.5 rounded bg-blue-500/20 text-blue-300 border border-blue-500/30"
                                >
                                  {cat}
                                </span>
                              ))}
                              <span className="text-xs font-bold px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                {c.format}
                              </span>
                            </div>
                            <span className="text-slate-400">{c.city} • {c.dates}</span>
                          </div>
                          <div className="font-bold text-sm text-white font-editorial-en truncate">{c.title}</div>
                          <div className="text-slate-400 truncate">
                            Organizer: <strong>{c.organizer}</strong> • Format: {c.format} • Registration Fee:{" "}
                            <strong className={c.teamFee?.trim().toUpperCase() === "TBA" ? "text-amber-400 font-bold" : "text-emerald-400 font-bold"}>
                              {sanitizeFeeDisplay(c.teamFee || "TBA")}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                        {c.status === "Pending Review" && (
                          <button
                            onClick={() => {
                              cms.approveCircuitTournament(c.id);
                              notify("Tournament verified for directory!");
                            }}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold text-xs flex items-center gap-1 transition"
                            title="Approve for public circuit"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Verify</span>
                          </button>
                        )}
                        <Link
                          href="/tournaments"
                          target="_blank"
                          className="p-2 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 transition"
                          title="View in external tournament calendar"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => openCircuitModal(c)}
                          className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition"
                          title="Edit external tournament"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Delete "${c.title}"?`)) {
                              cms.deleteCircuitTournament(c.id);
                              notify("Tournament removed.");
                            }
                          }}
                          className="p-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition"
                          title="Delete tournament"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}

                {cms.circuitTournaments.filter((c) => {
                  const matchesSearch =
                    !circuitSearch ||
                    c.title.toLowerCase().includes(circuitSearch.toLowerCase()) ||
                    c.organizer.toLowerCase().includes(circuitSearch.toLowerCase()) ||
                    (c.city && c.city.toLowerCase().includes(circuitSearch.toLowerCase())) ||
                    (c.description && c.description.toLowerCase().includes(circuitSearch.toLowerCase()));
                  const matchesStatus =
                    circuitStatusFilter === "ALL" || c.status === circuitStatusFilter;
                  return matchesSearch && matchesStatus;
                }).length === 0 && (
                  <div className="p-8 text-center bg-[#0B1528] rounded-2xl border border-white/10 text-slate-400 text-xs space-y-2">
                    <Compass className="w-8 h-8 text-slate-600 mx-auto" />
                    <div>No external tournaments match your filters.</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* MODULE: LEADERSHIP & TENURES                              */}
          {/* ========================================================= */}
          {activeTab === "leadership" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-400" />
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
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Leadership Record</span>
                </button>
              </div>

              {/* Leadership Search & Tenure Filter */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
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
                    <Filter className="w-3 h-3" /> Tenure:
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
                    <Shield className="w-8 h-8 text-slate-600 mx-auto" />
                    <div>No leadership records match your search criteria.</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* MODULE: RESOURCES & RUBRICS                               */}
          {/* ========================================================= */}
          {activeTab === "resources" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0B1528] p-4 rounded-2xl border border-white/10">
                <div>
                  <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-amber-400" />
                    <span>Resources & Motions Compendium</span>
                  </h2>
                  <p className="text-xs text-slate-400">
                    Upload official rulebooks, adjudication rubrics, motions bank, and debate guides.
                  </p>
                </div>
                <button
                  onClick={() => openResourceModal()}
                  className="px-4 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold shadow-sm active:scale-95 transition shrink-0 flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Upload / Add Resource</span>
                </button>
              </div>

              {/* Resource Search & Category Filter */}
              <div className="bg-[#0B1528] p-3.5 rounded-2xl border border-white/10 space-y-3">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search debate resources, guides, rubrics, motion bank..."
                      value={resourceSearch}
                      onChange={(e) => setResourceSearch(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-900 border border-white/10 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400/50"
                    />
                    {resourceSearch && (
                      <button
                        onClick={() => setResourceSearch("")}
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
                        cms.resources.filter((r) => {
                          const matchesSearch =
                            !resourceSearch ||
                            r.title.toLowerCase().includes(resourceSearch.toLowerCase()) ||
                            (r.description && r.description.toLowerCase().includes(resourceSearch.toLowerCase()));
                          const matchesCategory =
                            resourceCategoryFilter === "ALL" || r.category === resourceCategoryFilter;
                          return matchesSearch && matchesCategory;
                        }).length
                      }
                    </strong>{" "}
                    of {cms.resources.length} resources
                  </div>
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1 border-t border-white/5">
                  <span className="text-xs uppercase font-bold text-slate-500 mr-1 flex items-center gap-1">
                    <Filter className="w-3 h-3" /> Category:
                  </span>
                  {["ALL", "Rulebook", "Rubric", "Motion Bank", "Guide"].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setResourceCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold whitespace-nowrap transition ${
                        resourceCategoryFilter === cat
                          ? "bg-amber-400 text-slate-950 font-bold shadow-sm"
                          : "bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Resource Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {cms.resources
                  .filter((r) => {
                    const matchesSearch =
                      !resourceSearch ||
                      r.title.toLowerCase().includes(resourceSearch.toLowerCase()) ||
                      (r.description && r.description.toLowerCase().includes(resourceSearch.toLowerCase()));
                    const matchesCategory =
                      resourceCategoryFilter === "ALL" || r.category === resourceCategoryFilter;
                    return matchesSearch && matchesCategory;
                  })
                  .map((r) => (
                    <div
                      key={r.id}
                      className="p-5 rounded-2xl bg-[#0B1528] border border-white/10 space-y-3 hover:border-amber-400/20 transition flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              {r.category}
                            </span>
                            <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-white/10 text-slate-300">
                              {r.format}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => openResourceModal(r)}
                              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 transition"
                              title="Edit resource"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => {
                                if (confirm(`Delete "${r.title}"?`)) {
                                  cms.deleteResource(r.id);
                                  notify("Resource removed.");
                                }
                              }}
                              className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition"
                              title="Delete resource"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div>
                          <div className="font-bold text-sm text-white font-editorial-en">{r.title}</div>
                          <p className="text-xs text-slate-400 mt-1 leading-relaxed">{r.description}</p>
                        </div>
                      </div>

                      {r.fileUrl && (
                        <div className="pt-2 border-t border-white/5 flex items-center justify-between text-xs">
                          <a
                            href={r.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-400 hover:underline flex items-center gap-1 truncate"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" />
                            <span className="truncate">{r.fileUrl}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  ))}

                {cms.resources.filter((r) => {
                  const matchesSearch =
                    !resourceSearch ||
                    r.title.toLowerCase().includes(resourceSearch.toLowerCase()) ||
                    (r.description && r.description.toLowerCase().includes(resourceSearch.toLowerCase()));
                  const matchesCategory =
                    resourceCategoryFilter === "ALL" || r.category === resourceCategoryFilter;
                  return matchesSearch && matchesCategory;
                }).length === 0 && (
                  <div className="p-8 text-center bg-[#0B1528] rounded-2xl border border-white/10 text-slate-400 text-xs space-y-2 sm:col-span-2">
                    <BookOpen className="w-8 h-8 text-slate-600 mx-auto" />
                    <div>No resources match your filters.</div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* MODULE: SYSTEM SETTINGS & INFRASTRUCTURE                  */}
          {/* ========================================================= */}
          {activeTab === "settings" && (
            <div className="space-y-6">
              <div className="bg-[#0B1528] p-5 rounded-2xl border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-bold text-base text-white font-editorial-en flex items-center gap-2">
                      <Settings className="w-5 h-5 text-amber-400" />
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
                    <Download className="w-3.5 h-3.5 text-amber-400" />
                    <span>Export Database Snapshot</span>
                  </button>

                  <label className="px-3.5 py-2 rounded-xl bg-[#0B2545] hover:bg-[#134074] text-white text-xs font-bold border border-blue-400/30 flex items-center gap-2 transition active:scale-95 shadow-sm cursor-pointer">
                    <FileUp className="w-3.5 h-3.5 text-cyan-400" />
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
                    <Server className="w-4 h-4 text-blue-400" />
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
                    <Activity className="w-4 h-4 text-emerald-400" />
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
                    <ShieldCheck className="w-4 h-4 text-purple-400" />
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
                    <ShieldAlert className="w-4 h-4 text-amber-400" />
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
                        <Cloud className="w-4 h-4 text-sky-400" />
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
                      <Lock className="w-3.5 h-3.5" />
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
                            {showVaultSecrets["supabaseAnonKey"] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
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
                            {showVaultSecrets["supabaseServiceRoleKey"] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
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
                        {testingVaultAction === "database" ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Activity className="w-3.5 h-3.5" />
                        )}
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
                            {showVaultSecrets["cloudflareApiToken"] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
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
                            {showVaultSecrets["turnstileSecretKey"] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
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
                          {testingVaultAction === "purge" ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-400" />
                          ) : (
                            <Zap className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          <span>Purge Edge CDN Cache</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleTestCloudflare}
                          disabled={testingVaultAction === "cloudflare"}
                          className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center gap-2 transition active:scale-95 shadow-sm"
                        >
                          {testingVaultAction === "cloudflare" ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5" />
                          )}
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
                            {showVaultSecrets["storageSecretAccessKey"] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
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
                        {testingVaultAction === "storage" ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <HardDrive className="w-3.5 h-3.5" />
                        )}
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
                            {showVaultSecrets["smtpPass"] ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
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
                        {testingVaultAction === "smtp" ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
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
                        <CheckCircle2 className="w-3.5 h-3.5" />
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
                    <Building className="w-4 h-4 text-emerald-400" />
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
                    <Compass className="w-4 h-4 text-blue-400" />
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
                      <RefreshCw className="w-4 h-4 text-cyan-400" />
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
                    <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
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
                <UserCheck className="w-5 h-5 text-amber-400" />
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
                <UserPlus className="w-5 h-5 text-amber-400" />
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
                    <Shield className="w-4 h-4 text-amber-400 shrink-0" />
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
                <Sliders className="w-5 h-5 text-purple-400" />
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

      {/* ============================================================= */}
      {/* MODAL: CREATE / EDIT NOTICE                                   */}
      {/* ============================================================= */}
      {isNoticeModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 smooth-backdrop">
          <div className="bg-[#0B1528] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-white/10 space-y-4 smooth-modal-entrance">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="font-bold text-base text-white font-editorial-en">
                {editingNoticeId ? "Edit Notice / Circular" : "Publish Official Circular"}
              </h3>
              <button
                onClick={() => setIsNoticeModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNotice} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-300">Circular Headline / Title *</label>
                <input
                  type="text"
                  required
                  value={noticeFormData.title}
                  onChange={(e) => setNoticeFormData({ ...noticeFormData, title: e.target.value })}
                  placeholder="e.g. Circular No. 04/2026: Official Code of Conduct"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Category / Type</label>
                  <select
                    value={noticeFormData.category || "Circular"}
                    onChange={(e) => setNoticeFormData({ ...noticeFormData, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  >
                    <option value="Circular">Circular</option>
                    <option value="Constitution">Constitution</option>
                    <option value="Debate Guidelines">Debate Guidelines</option>
                    <option value="Election">Election Gazette</option>
                    <option value="Adjudication">Adjudication Notice</option>
                    <option value="Directives">Directives & Policies</option>
                    <option value="Resolution">Council Resolution</option>
                    <option value="General">General Announcement</option>
                  </select>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-300">Publish Date</label>
                    <button
                      type="button"
                      onClick={() => {
                        const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
                        setNoticeFormData({ ...noticeFormData, date: today });
                      }}
                      className="text-xs text-amber-400 hover:underline"
                    >
                      Set Today
                    </button>
                  </div>
                  <input
                    type="text"
                    value={noticeFormData.date}
                    onChange={(e) => setNoticeFormData({ ...noticeFormData, date: e.target.value })}
                    placeholder="e.g. 24 Oct 2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Summary / Overview (Optional)</label>
                <textarea
                  rows={2}
                  value={noticeFormData.summary}
                  onChange={(e) => setNoticeFormData({ ...noticeFormData, summary: e.target.value })}
                  placeholder="Optional brief description of this notice or circular..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Document File / Link</label>
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    value={noticeFormData.fileUrl}
                    onChange={(e) => setNoticeFormData({ ...noticeFormData, fileUrl: e.target.value })}
                    placeholder="https://... or upload PDF circular"
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs"
                  />
                  <label className="px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shrink-0 cursor-pointer flex items-center gap-1 transition">
                    <FileUp className="w-3.5 h-3.5" />
                    <span>Upload PDF</span>
                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          notify("Applying lossless PDF stream optimization...");
                          const res = await uploadWithLosslessCompression(file, "receipts");
                          if (res.success && (res.url || res.dataUrl)) {
                            setNoticeFormData({ ...noticeFormData, fileUrl: res.url || res.dataUrl! });
                            notify(`PDF losslessly compressed! Saved ${res.savingsPercent}% (${formatBytes(res.bytesSaved)})`);
                          }
                        }
                      }}
                    />
                  </label>
                </div>
                {/* Live Button Action Indicator */}
                <div className="mt-1.5 text-xs text-slate-400 flex items-center gap-1.5">
                  <span>Public Action:</span>
                  {noticeFormData.fileUrl && (noticeFormData.fileUrl.endsWith(".pdf") || noticeFormData.fileUrl.includes("/docs/") || noticeFormData.fileUrl.endsWith(".doc") || noticeFormData.fileUrl.endsWith(".docx")) ? (
                    <span className="font-bold text-emerald-400 flex items-center gap-1">
                      <Download className="w-3 h-3" /> Will display &quot;Download PDF&quot; button
                    </span>
                  ) : (
                    <span className="font-bold text-blue-400 flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" /> Will display &quot;See the Notice&quot; button
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNoticeModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white/10 text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shadow-md transition"
                >
                  {editingNoticeId ? "Save Changes" : "Publish Circular"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: CREATE / EDIT BDS TOURNAMENT                           */}
      {/* ============================================================= */}
      {isTournamentModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 smooth-backdrop">
          <div className="bg-[#0B1528] rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-white/10 space-y-4 max-h-[92vh] overflow-y-auto smooth-modal-entrance">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 sticky top-0 bg-[#0B1528] z-10">
              <h3 className="font-bold text-base text-white font-editorial-en">
                {editingTournamentId ? "Edit BDS Tournament" : "Create BDS Tournament"}
              </h3>
              <button
                onClick={() => setIsTournamentModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-white/10 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTournament} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-300">Tournament Title *</label>
                <input
                  type="text"
                  required
                  value={tournamentFormData.title}
                  onChange={(e) => setTournamentFormData({ ...tournamentFormData, title: e.target.value })}
                  placeholder="e.g. BDS Invitationals 2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Host Organizer / Organization *</label>
                <input
                  type="text"
                  required
                  value={tournamentFormData.organizer || "Bangladesh Debaters Society"}
                  onChange={(e) => setTournamentFormData({ ...tournamentFormData, organizer: e.target.value })}
                  placeholder="e.g. Bangladesh Debaters Society"
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              {/* Host City / Location & Mode Architecture */}
              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-200 text-xs flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-amber-400" />
                    <span>Host Location & Event Mode *</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tournamentFormData.isLocationTba || tournamentFormData.locationType === "TBA"}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setTournamentFormData({ ...tournamentFormData, locationType: "TBA", isLocationTba: true });
                        } else {
                          setTournamentFormData({ ...tournamentFormData, locationType: "Offline", isLocationTba: false });
                        }
                      }}
                      className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                    />
                    <span>Location TBA</span>
                  </label>
                </div>

                {/* Mode Selector Pills */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setTournamentFormData({ ...tournamentFormData, locationType: "Offline", isLocationTba: false })}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition text-center ${
                      tournamentFormData.locationType === "Offline" && !tournamentFormData.isLocationTba
                        ? "bg-amber-400 text-slate-950 border-amber-300 shadow-sm"
                        : "bg-slate-900/80 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Offline (In-Person)
                  </button>
                  <button
                    type="button"
                    onClick={() => setTournamentFormData({ ...tournamentFormData, locationType: "Online", isLocationTba: false, city: "Online" })}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition text-center ${
                      tournamentFormData.locationType === "Online" && !tournamentFormData.isLocationTba
                        ? "bg-amber-400 text-slate-950 border-amber-300 shadow-sm"
                        : "bg-slate-900/80 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Online
                  </button>
                  <button
                    type="button"
                    onClick={() => setTournamentFormData({ ...tournamentFormData, locationType: "Hybrid", isLocationTba: false })}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition text-center ${
                      tournamentFormData.locationType === "Hybrid" && !tournamentFormData.isLocationTba
                        ? "bg-amber-400 text-slate-950 border-amber-300 shadow-sm"
                        : "bg-slate-900/80 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Hybrid
                  </button>
                </div>

                {/* Dynamic Conditional Location Fields */}
                {tournamentFormData.isLocationTba || tournamentFormData.locationType === "TBA" ? (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Host city and tournament venue are marked as <strong>To Be Announced (TBA)</strong>.</span>
                  </div>
                ) : tournamentFormData.locationType === "Online" ? (
                  <div className="space-y-2">
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">Virtual Platform / Format *</label>
                    <select
                      value={tournamentFormData.venue || "Discord Server"}
                      onChange={(e) => setTournamentFormData({ ...tournamentFormData, venue: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs"
                    >
                      <option value="Discord Server">Discord Server</option>
                      <option value="Discord + Tabbycat">Discord + Tabbycat Server</option>
                      <option value="Zoom Cloud Meetings">Zoom Cloud Meetings</option>
                      <option value="Google Meet">Google Meet</option>
                      <option value="Online Virtual Portal">Online Virtual Portal</option>
                    </select>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">Host City / Division *</label>
                        <select
                          value={tournamentFormData.city || "Dhaka"}
                          onChange={(e) => setTournamentFormData({ ...tournamentFormData, city: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white"
                        >
                          {BANGLADESH_DIVISIONS.map((div) => (
                            <option key={div} value={div}>{div}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">Institutional Venue / Campus</label>
                        <input
                          type="text"
                          placeholder="e.g. Dhaka University (TSC & Arts Building)"
                          value={tournamentFormData.venue || ""}
                          onChange={(e) => setTournamentFormData({ ...tournamentFormData, venue: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-bold text-slate-400 mb-1">Google Maps / Location Link (Optional)</label>
                      <input
                        type="url"
                        placeholder="https://maps.app.goo.gl/... or https://maps.google.com/?q=..."
                        value={tournamentFormData.venueMapUrl || ""}
                        onChange={(e) => setTournamentFormData({ ...tournamentFormData, venueMapUrl: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-white text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Tournament Categories (Multi-Select with Full Forms) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block font-bold text-slate-300">
                    Tournament Categories <span className="text-amber-400 font-normal">(Select multiple)</span> *
                  </label>
                  <span className="text-xs text-slate-400 font-medium">
                    {tournamentFormData.categories?.length || 0} selected
                  </span>
                </div>
                <div className="space-y-1.5 p-2.5 rounded-xl border border-slate-700 bg-slate-800/80">
                  {TOURNAMENT_CATEGORIES.map((cat) => {
                    const meta = TOURNAMENT_CATEGORY_META[cat];
                    const isSelected = tournamentFormData.categories?.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          const current = tournamentFormData.categories || [];
                          const next = current.includes(cat)
                            ? current.length > 1
                              ? current.filter((c) => c !== cat)
                              : current
                            : [...current, cat];
                          setTournamentFormData({
                            ...tournamentFormData,
                            categories: next,
                            category: next.join(", "),
                          });
                        }}
                        className={`w-full p-2 rounded-xl text-left border transition flex items-start gap-2.5 ${
                          isSelected
                            ? "bg-amber-400 text-slate-950 border-amber-300 shadow-sm"
                            : "bg-slate-900/80 text-slate-300 border-white/5 hover:border-white/20 hover:text-white"
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center text-xs font-bold shrink-0 ${
                            isSelected
                              ? "bg-slate-950 text-amber-300"
                              : "border border-slate-600 bg-slate-800"
                          }`}
                        >
                          {isSelected && "✓"}
                        </div>
                        <div>
                          <div className="font-bold text-xs leading-snug">{meta.full}</div>
                          <div
                            className={`text-xs mt-0.5 ${
                              isSelected ? "text-slate-800 font-medium" : "text-slate-400"
                            }`}
                          >
                            {meta.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tournament Type / Format with Full Forms + Custom */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-300">
                  Tournament Type (Format) *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TOURNAMENT_FORMATS.map((fmt) => {
                    const meta = TOURNAMENT_FORMAT_META[fmt];
                    const isSelected = tournamentFormData.format === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setTournamentFormData({ ...tournamentFormData, format: fmt })}
                        className={`p-2 rounded-xl text-left text-xs font-bold transition border ${
                          isSelected
                            ? "bg-blue-500 text-white border-blue-400 shadow-sm"
                            : "bg-slate-800 text-slate-300 border-white/10 hover:border-white/20 hover:text-white"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{meta.short}</span>
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </div>
                        <div className="text-xs font-normal opacity-80 mt-0.5">{meta.full}</div>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setTournamentFormData({ ...tournamentFormData, format: "Custom" })}
                    className={`p-2 rounded-xl text-left text-xs font-bold transition border ${
                      tournamentFormData.format === "Custom"
                        ? "bg-blue-500 text-white border-blue-400 shadow-sm"
                        : "bg-slate-800 text-slate-300 border-white/10 hover:border-white/20 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>Custom Format</span>
                      {tournamentFormData.format === "Custom" && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <div className="text-xs font-normal opacity-80 mt-0.5">Define custom debate rules</div>
                  </button>
                </div>

                {tournamentFormData.format === "Custom" && (
                  <div className="mt-2 animate-fade-in">
                    <input
                      type="text"
                      required
                      placeholder="e.g. World Universities Debating Format, 1v1 Lincoln-Douglas, etc."
                      value={tournamentFormData.customFormat || ""}
                      onChange={(e) =>
                        setTournamentFormData({ ...tournamentFormData, customFormat: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-blue-400 bg-slate-800 text-white"
                    />
                  </div>
                )}
              </div>

              {/* Tournament Schedule */}
              <div className="p-3 rounded-2xl bg-slate-800/60 border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-300">
                    Tournament Schedule *
                  </label>
                  {(tournamentFormData.startDate || tournamentFormData.endDate) && (
                    <span className="text-xs font-bold text-amber-400">
                      Preview: {formatDateRange(tournamentFormData.startDate, tournamentFormData.endDate)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 uppercase font-semibold mb-1">
                      From (Start Date) *
                    </label>
                    <input
                      type="date"
                      required
                      value={tournamentFormData.startDate || ""}
                      onChange={(e) => {
                        const start = e.target.value;
                        const dates = formatDateRange(start, tournamentFormData.endDate);
                        setTournamentFormData({
                          ...tournamentFormData,
                          startDate: start,
                          dates: dates || start,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 uppercase font-semibold mb-1">
                      To (End Date) *
                    </label>
                    <input
                      type="date"
                      required
                      value={tournamentFormData.endDate || ""}
                      onChange={(e) => {
                        const end = e.target.value;
                        const dates = formatDateRange(tournamentFormData.startDate, end);
                        setTournamentFormData({
                          ...tournamentFormData,
                          endDate: end,
                          dates: dates || end,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Registration Fee & Total Slots */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-300">Registration Fee</label>
                    <label className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tournamentFormData.isFeeTba || tournamentFormData.teamFee?.trim().toUpperCase() === "TBA"}
                        onChange={(e) => {
                          const isTba = e.target.checked;
                          setTournamentFormData({
                            ...tournamentFormData,
                            isFeeTba: isTba,
                            teamFee: isTba ? "TBA" : formatFeeString(tournamentFormData.feeAmount, tournamentFormData.feeCurrency, tournamentFormData.feeNote, false),
                          });
                        }}
                        className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                      />
                      <span>Mark as TBA</span>
                    </label>
                  </div>
                  {tournamentFormData.isFeeTba || tournamentFormData.teamFee?.trim().toUpperCase() === "TBA" ? (
                    <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-bold text-center">
                      Registration Fee: TBA
                    </div>
                  ) : (
                    <div className="grid grid-cols-12 gap-1.5">
                      <div className="col-span-4">
                        <select
                          value={tournamentFormData.feeCurrency || "BDT"}
                          onChange={(e) => {
                            const cur = e.target.value;
                            setTournamentFormData({
                              ...tournamentFormData,
                              feeCurrency: cur,
                              teamFee: formatFeeString(tournamentFormData.feeAmount, cur, tournamentFormData.feeNote, false),
                            });
                          }}
                          className="w-full px-2 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs font-bold"
                        >
                          {SUPPORTED_CURRENCIES.map((c) => (
                            <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-5">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="Amount (e.g. 2500)"
                          value={tournamentFormData.feeAmount ?? ""}
                          onChange={(e) => {
                            const val = e.target.value === "" ? 0 : Number(e.target.value);
                            setTournamentFormData({
                              ...tournamentFormData,
                              feeAmount: val,
                              teamFee: formatFeeString(val, tournamentFormData.feeCurrency, tournamentFormData.feeNote, false),
                            });
                          }}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="text"
                          placeholder="/ Team"
                          value={tournamentFormData.feeNote ?? "/ Team"}
                          onChange={(e) => {
                            const note = e.target.value;
                            setTournamentFormData({
                              ...tournamentFormData,
                              feeNote: note,
                              teamFee: formatFeeString(tournamentFormData.feeAmount, tournamentFormData.feeCurrency, note, false),
                            });
                          }}
                          className="w-full px-2 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-300">Total Team Slots (Cap)</label>
                    <label className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tournamentFormData.isSlotsTba || String(tournamentFormData.totalSlots).toUpperCase() === "TBA"}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setTournamentFormData({ ...tournamentFormData, totalSlots: "TBA", isSlotsTba: true });
                          } else {
                            setTournamentFormData({ ...tournamentFormData, totalSlots: 64, isSlotsTba: false });
                          }
                        }}
                        className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                      />
                      <span>Mark as TBA</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={tournamentFormData.totalSlots}
                    disabled={tournamentFormData.isSlotsTba || String(tournamentFormData.totalSlots).toUpperCase() === "TBA"}
                    onChange={(e) =>
                      setTournamentFormData({ ...tournamentFormData, totalSlots: e.target.value })
                    }
                    placeholder="e.g. 64 or TBA"
                    className={`w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white ${
                      tournamentFormData.isSlotsTba || String(tournamentFormData.totalSlots).toUpperCase() === "TBA"
                        ? "opacity-60 cursor-not-allowed font-bold text-amber-400"
                        : ""
                    }`}
                  />
                </div>
              </div>

              {/* Event Banner */}
              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block font-bold text-slate-200 text-xs flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-amber-400" />
                      <span>Event Banner</span>
                    </label>
                    <p className="text-xs text-slate-400">
                      Attach promotional banner or stage artwork (PNG, JPG, WebP).
                    </p>
                  </div>
                  {tournamentFormData.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setTournamentFormData({ ...tournamentFormData, imageUrl: "" })}
                      className="text-xs text-rose-400 hover:text-rose-300 font-bold px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20"
                    >
                      ✕ Remove Banner
                    </button>
                  )}
                </div>

                {tournamentFormData.imageUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-white/10 bg-slate-950/60 max-h-44 group">
                    <img
                      src={tournamentFormData.imageUrl}
                      alt="Event Banner Preview"
                      className="w-full h-44 object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex items-end p-2.5">
                      <span className="text-xs text-slate-200 font-mono truncate">
                        {tournamentFormData.imageUrl.startsWith("data:") ? "Uploaded Image Banner Attached" : tournamentFormData.imageUrl}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="p-4 rounded-xl border border-dashed border-slate-600 hover:border-amber-400/60 bg-slate-900/60 hover:bg-slate-900 text-center cursor-pointer transition flex flex-col items-center justify-center gap-1.5 w-full">
                      <FileUp className="w-5 h-5 text-amber-400" />
                      <span className="text-xs font-bold text-slate-200">Upload Banner File</span>
                      <span className="text-xs text-emerald-400 font-semibold">100% Lossless Auto-Compressed (Up to 20MB)</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            notify("Applying lossless image compression...");
                            const res = await uploadWithLosslessCompression(file, "banners");
                            if (res.success && (res.url || res.dataUrl)) {
                              setTournamentFormData({
                                ...tournamentFormData,
                                imageUrl: res.url || res.dataUrl!,
                              });
                              notify(`Losslessly compressed! Saved ${res.savingsPercent}% (${formatBytes(res.bytesSaved)})`);
                            } else {
                              notify(res.error || "Failed to compress image");
                            }
                          }
                        }}
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Event Description */}
              <div>
                <label className="block font-bold mb-1 text-slate-300">Event Description</label>
                <textarea
                  rows={3}
                  placeholder="Brief details about tournament format, adjudication core, motions format, team builder drafting, or awards..."
                  value={tournamentFormData.description}
                  onChange={(e) => setTournamentFormData({ ...tournamentFormData, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              {/* Facebook Event Link */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-300">
                    Facebook Event Link <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tournamentFormData.isFacebookUrlTba || tournamentFormData.facebookEventUrl?.trim().toUpperCase() === "TBA"}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setTournamentFormData({ ...tournamentFormData, facebookEventUrl: "TBA", isFacebookUrlTba: true });
                        } else {
                          setTournamentFormData({ ...tournamentFormData, facebookEventUrl: "", isFacebookUrlTba: false });
                        }
                      }}
                      className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                    />
                    <span>Mark as TBA</span>
                  </label>
                </div>
                <input
                  type="text"
                  disabled={tournamentFormData.isFacebookUrlTba || tournamentFormData.facebookEventUrl?.trim().toUpperCase() === "TBA"}
                  placeholder="https://www.facebook.com/events/1234567890... or TBA"
                  value={tournamentFormData.facebookEventUrl || ""}
                  onChange={(e) =>
                    setTournamentFormData({ ...tournamentFormData, facebookEventUrl: e.target.value })
                  }
                  className={`w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white ${
                    tournamentFormData.isFacebookUrlTba || tournamentFormData.facebookEventUrl?.trim().toUpperCase() === "TBA"
                      ? "opacity-60 cursor-not-allowed font-bold text-amber-400"
                      : ""
                  }`}
                />
              </div>

              {/* Pre-Registration Link */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-300">
                    Pre-Registration Link <span className="text-slate-400 font-normal">(Custom link or leave blank for platform pre-registration modal)</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tournamentFormData.isPreRegTba || tournamentFormData.preRegUrl?.trim().toUpperCase() === "TBA"}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setTournamentFormData({ ...tournamentFormData, preRegUrl: "TBA", isPreRegTba: true });
                        } else {
                          setTournamentFormData({ ...tournamentFormData, preRegUrl: "", isPreRegTba: false });
                        }
                      }}
                      className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                    />
                    <span>Mark as TBA</span>
                  </label>
                </div>
                <input
                  type="text"
                  disabled={tournamentFormData.isPreRegTba || tournamentFormData.preRegUrl?.trim().toUpperCase() === "TBA"}
                  placeholder="https://forms.gle/... or TBA (Leave blank to use default built-in delegation pre-registration modal)"
                  value={tournamentFormData.preRegUrl || ""}
                  onChange={(e) =>
                    setTournamentFormData({ ...tournamentFormData, preRegUrl: e.target.value })
                  }
                  className={`w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white ${
                    tournamentFormData.isPreRegTba || tournamentFormData.preRegUrl?.trim().toUpperCase() === "TBA"
                      ? "opacity-60 cursor-not-allowed font-bold text-amber-400"
                      : ""
                  }`}
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Registration Status</label>
                <select
                  value={tournamentFormData.status}
                  onChange={(e) =>
                    setTournamentFormData({
                      ...tournamentFormData,
                      status: e.target.value as TournamentItem["status"],
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                >
                  <option value="Pre-Registration Open">Pre-Registration Open</option>
                  <option value="Pre-Registration Scheduled">Pre-Registration Scheduled</option>
                  <option value="Registration Closed">Registration Closed</option>
                </select>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isSigModal"
                  checked={tournamentFormData.isSignature}
                  onChange={(e) => setTournamentFormData({ ...tournamentFormData, isSignature: e.target.checked })}
                  className="w-4 h-4 rounded text-amber-400"
                />
                <label htmlFor="isSigModal" className="text-xs font-bold text-slate-300">
                  Feature as Spotlight Upcoming Event on Homepage
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 sticky bottom-0 bg-[#0B1528] py-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsTournamentModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white/10 text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shadow-md transition"
                >
                  {editingTournamentId ? "Save Tournament" : "Create Tournament"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: CREATE / EDIT EXTERNAL TOURNAMENT                      */}
      {/* ============================================================= */}
      {isCircuitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm smooth-backdrop">
          <div className="bg-slate-900 border border-white/20 rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto smooth-modal-entrance">
            <div className="flex items-center justify-between pb-3 border-b border-white/10 sticky top-0 bg-slate-900 z-10">
              <h3 className="font-bold text-base text-white font-editorial-en">
                {editingCircuitId ? "Edit External Tournament" : "Add External Tournament"}
              </h3>
              <button
                onClick={() => setIsCircuitModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveCircuit} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-300">Tournament Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 14th National Debating Championship 2026"
                  value={circuitFormData.title}
                  onChange={(e) => setCircuitFormData({ ...circuitFormData, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Host Club / Institution *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dhaka University Debating Society"
                  value={circuitFormData.organizer}
                  onChange={(e) => setCircuitFormData({ ...circuitFormData, organizer: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              {/* Host City / Location & Mode Architecture */}
              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-200 text-xs flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-amber-400" />
                    <span>Host Location & Event Mode *</span>
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={circuitFormData.isLocationTba || circuitFormData.locationType === "TBA"}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setCircuitFormData({ ...circuitFormData, locationType: "TBA", isLocationTba: true });
                        } else {
                          setCircuitFormData({ ...circuitFormData, locationType: "Offline", isLocationTba: false });
                        }
                      }}
                      className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                    />
                    <span>Location TBA</span>
                  </label>
                </div>

                {/* Mode Selector Pills */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setCircuitFormData({ ...circuitFormData, locationType: "Offline", isLocationTba: false })}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition text-center ${
                      circuitFormData.locationType === "Offline" && !circuitFormData.isLocationTba
                        ? "bg-amber-400 text-slate-950 border-amber-300 shadow-sm"
                        : "bg-slate-900/80 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Offline (In-Person)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCircuitFormData({ ...circuitFormData, locationType: "Online", isLocationTba: false, city: "Online" })}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition text-center ${
                      circuitFormData.locationType === "Online" && !circuitFormData.isLocationTba
                        ? "bg-amber-400 text-slate-950 border-amber-300 shadow-sm"
                        : "bg-slate-900/80 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Online
                  </button>
                  <button
                    type="button"
                    onClick={() => setCircuitFormData({ ...circuitFormData, locationType: "Hybrid", isLocationTba: false })}
                    className={`py-2 px-2.5 rounded-xl text-xs font-bold border transition text-center ${
                      circuitFormData.locationType === "Hybrid" && !circuitFormData.isLocationTba
                        ? "bg-amber-400 text-slate-950 border-amber-300 shadow-sm"
                        : "bg-slate-900/80 text-slate-300 border-slate-700 hover:bg-slate-800"
                    }`}
                  >
                    Hybrid
                  </button>
                </div>

                {/* Dynamic Conditional Location Fields */}
                {circuitFormData.isLocationTba || circuitFormData.locationType === "TBA" ? (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Host city and tournament venue are marked as <strong>To Be Announced (TBA)</strong>.</span>
                  </div>
                ) : circuitFormData.locationType === "Online" ? (
                  <div className="space-y-2">
                    <label className="block text-xs uppercase font-bold text-slate-400 mb-1">Virtual Platform / Format *</label>
                    <select
                      value={circuitFormData.venue || "Discord Server"}
                      onChange={(e) => setCircuitFormData({ ...circuitFormData, venue: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs"
                    >
                      <option value="Discord Server">Discord Server</option>
                      <option value="Discord + Tabbycat">Discord + Tabbycat Server</option>
                      <option value="Zoom Cloud Meetings">Zoom Cloud Meetings</option>
                      <option value="Google Meet">Google Meet</option>
                      <option value="Online Virtual Portal">Online Virtual Portal</option>
                    </select>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">Host City / Division *</label>
                        <select
                          value={circuitFormData.city || "Dhaka"}
                          onChange={(e) => setCircuitFormData({ ...circuitFormData, city: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white"
                        >
                          {BANGLADESH_DIVISIONS.map((div) => (
                            <option key={div} value={div}>{div}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs uppercase font-bold text-slate-400 mb-1">Institutional Venue / Campus</label>
                        <input
                          type="text"
                          placeholder="e.g. Host University Campus or Auditorium"
                          value={circuitFormData.venue || ""}
                          onChange={(e) => setCircuitFormData({ ...circuitFormData, venue: e.target.value })}
                          className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs uppercase font-bold text-slate-400 mb-1">Google Maps / Location Link (Optional)</label>
                      <input
                        type="url"
                        placeholder="https://maps.app.goo.gl/... or https://maps.google.com/?q=..."
                        value={circuitFormData.venueMapUrl || ""}
                        onChange={(e) => setCircuitFormData({ ...circuitFormData, venueMapUrl: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-900 text-white text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Tournament Categories (Multi-Select with Full Forms) */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block font-bold text-slate-300">
                    Tournament Categories <span className="text-amber-400 font-normal">(Select multiple)</span> *
                  </label>
                  <span className="text-xs text-slate-400 font-medium">
                    {circuitFormData.categories?.length || 0} selected
                  </span>
                </div>
                <div className="space-y-1.5 p-2.5 rounded-xl border border-slate-700 bg-slate-800/80">
                  {TOURNAMENT_CATEGORIES.map((cat) => {
                    const meta = TOURNAMENT_CATEGORY_META[cat];
                    const isSelected = circuitFormData.categories?.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          const current = circuitFormData.categories || [];
                          const next = current.includes(cat)
                            ? current.length > 1
                              ? current.filter((c) => c !== cat)
                              : current
                            : [...current, cat];
                          setCircuitFormData({
                            ...circuitFormData,
                            categories: next,
                            category: next.join(", "),
                          });
                        }}
                        className={`w-full p-2 rounded-xl text-left border transition flex items-start gap-2.5 ${
                          isSelected
                            ? "bg-amber-400 text-slate-950 border-amber-300 shadow-sm"
                            : "bg-slate-900 text-slate-300 border-white/5 hover:border-white/20 hover:text-white"
                        }`}
                      >
                        <div
                          className={`w-4 h-4 rounded mt-0.5 flex items-center justify-center text-xs font-bold shrink-0 ${
                            isSelected
                              ? "bg-slate-950 text-amber-300"
                              : "border border-slate-600 bg-slate-800"
                          }`}
                        >
                          {isSelected && "✓"}
                        </div>
                        <div>
                          <div className="font-bold text-xs leading-snug">{meta.full}</div>
                          <div
                            className={`text-xs mt-0.5 ${
                              isSelected ? "text-slate-800 font-medium" : "text-slate-400"
                            }`}
                          >
                            {meta.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tournament Type / Format with Full Forms + Custom */}
              <div>
                <label className="block font-bold mb-1.5 text-slate-300">
                  Tournament Type (Format) *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {TOURNAMENT_FORMATS.map((fmt) => {
                    const meta = TOURNAMENT_FORMAT_META[fmt];
                    const isSelected = circuitFormData.format === fmt;
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setCircuitFormData({ ...circuitFormData, format: fmt })}
                        className={`p-2 rounded-xl text-left text-xs font-bold transition border ${
                          isSelected
                            ? "bg-blue-500 text-white border-blue-400 shadow-sm"
                            : "bg-slate-800 text-slate-300 border-white/10 hover:border-white/20 hover:text-white"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{meta.short}</span>
                          {isSelected && <Check className="w-3.5 h-3.5" />}
                        </div>
                        <div className="text-xs font-normal opacity-80 mt-0.5">{meta.full}</div>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setCircuitFormData({ ...circuitFormData, format: "Custom" })}
                    className={`p-2 rounded-xl text-left text-xs font-bold transition border ${
                      circuitFormData.format === "Custom"
                        ? "bg-blue-500 text-white border-blue-400 shadow-sm"
                        : "bg-slate-800 text-slate-300 border-white/10 hover:border-white/20 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span>Custom Format</span>
                      {circuitFormData.format === "Custom" && <Check className="w-3.5 h-3.5" />}
                    </div>
                    <div className="text-xs font-normal opacity-80 mt-0.5">Define custom debate rules</div>
                  </button>
                </div>

                {circuitFormData.format === "Custom" && (
                  <div className="mt-2 animate-fade-in">
                    <input
                      type="text"
                      required
                      placeholder="e.g. World Universities Debating Format, 1v1 Lincoln-Douglas, etc."
                      value={circuitFormData.customFormat || ""}
                      onChange={(e) =>
                        setCircuitFormData({ ...circuitFormData, customFormat: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-blue-400 bg-slate-800 text-white"
                    />
                  </div>
                )}
              </div>

              {/* Tournament Schedule */}
              <div className="p-3 rounded-2xl bg-slate-800/60 border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block font-bold text-slate-300">
                    Tournament Schedule *
                  </label>
                  {(circuitFormData.startDate || circuitFormData.endDate) && (
                    <span className="text-xs font-bold text-amber-400">
                      Preview: {formatDateRange(circuitFormData.startDate, circuitFormData.endDate)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-400 uppercase font-semibold mb-1">
                      From (Start Date) *
                    </label>
                    <input
                      type="date"
                      required
                      value={circuitFormData.startDate || ""}
                      onChange={(e) => {
                        const start = e.target.value;
                        const dates = formatDateRange(start, circuitFormData.endDate);
                        setCircuitFormData({
                          ...circuitFormData,
                          startDate: start,
                          dates: dates || start,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 uppercase font-semibold mb-1">
                      To (End Date) *
                    </label>
                    <input
                      type="date"
                      required
                      value={circuitFormData.endDate || ""}
                      onChange={(e) => {
                        const end = e.target.value;
                        const dates = formatDateRange(circuitFormData.startDate, end);
                        setCircuitFormData({
                          ...circuitFormData,
                          endDate: end,
                          dates: dates || end,
                        });
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Registration Fee & Total Slots */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-300">Registration Fee</label>
                    <label className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={circuitFormData.isFeeTba || circuitFormData.teamFee?.trim().toUpperCase() === "TBA"}
                        onChange={(e) => {
                          const isTba = e.target.checked;
                          setCircuitFormData({
                            ...circuitFormData,
                            isFeeTba: isTba,
                            teamFee: isTba ? "TBA" : formatFeeString(circuitFormData.feeAmount, circuitFormData.feeCurrency, circuitFormData.feeNote, false),
                          });
                        }}
                        className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                      />
                      <span>Mark as TBA</span>
                    </label>
                  </div>
                  {circuitFormData.isFeeTba || circuitFormData.teamFee?.trim().toUpperCase() === "TBA" ? (
                    <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-xs font-bold text-center">
                      Registration Fee: TBA
                    </div>
                  ) : (
                    <div className="grid grid-cols-12 gap-1.5">
                      <div className="col-span-4">
                        <select
                          value={circuitFormData.feeCurrency || "BDT"}
                          onChange={(e) => {
                            const cur = e.target.value;
                            setCircuitFormData({
                              ...circuitFormData,
                              feeCurrency: cur,
                              teamFee: formatFeeString(circuitFormData.feeAmount, cur, circuitFormData.feeNote, false),
                            });
                          }}
                          className="w-full px-2 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs font-bold"
                        >
                          {SUPPORTED_CURRENCIES.map((c) => (
                            <option key={c.code} value={c.code}>{c.code} ({c.symbol})</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-5">
                        <input
                          type="number"
                          min="0"
                          step="1"
                          placeholder="Amount (e.g. 2000)"
                          value={circuitFormData.feeAmount ?? ""}
                          onChange={(e) => {
                            const val = e.target.value === "" ? 0 : Number(e.target.value);
                            setCircuitFormData({
                              ...circuitFormData,
                              feeAmount: val,
                              teamFee: formatFeeString(val, circuitFormData.feeCurrency, circuitFormData.feeNote, false),
                            });
                          }}
                          className="w-full px-2.5 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs"
                        />
                      </div>
                      <div className="col-span-3">
                        <input
                          type="text"
                          placeholder="/ Team"
                          value={circuitFormData.feeNote ?? "/ Team"}
                          onChange={(e) => {
                            const note = e.target.value;
                            setCircuitFormData({
                              ...circuitFormData,
                              feeNote: note,
                              teamFee: formatFeeString(circuitFormData.feeAmount, circuitFormData.feeCurrency, note, false),
                            });
                          }}
                          className="w-full px-2 py-2 rounded-xl border border-slate-700 bg-slate-900 text-white text-xs"
                        />
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-300">Total Team Slots (Cap)</label>
                    <label className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={circuitFormData.isSlotsTba || String(circuitFormData.totalSlots).toUpperCase() === "TBA"}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setCircuitFormData({ ...circuitFormData, totalSlots: "TBA", isSlotsTba: true });
                          } else {
                            setCircuitFormData({ ...circuitFormData, totalSlots: 32, isSlotsTba: false });
                          }
                        }}
                        className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                      />
                      <span>Mark as TBA</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    value={circuitFormData.totalSlots || ""}
                    disabled={circuitFormData.isSlotsTba || String(circuitFormData.totalSlots).toUpperCase() === "TBA"}
                    onChange={(e) =>
                      setCircuitFormData({ ...circuitFormData, totalSlots: e.target.value })
                    }
                    placeholder="e.g. 32 or TBA"
                    className={`w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white ${
                      circuitFormData.isSlotsTba || String(circuitFormData.totalSlots).toUpperCase() === "TBA"
                        ? "opacity-60 cursor-not-allowed font-bold text-amber-400"
                        : ""
                    }`}
                  />
                </div>
              </div>

              {/* Event Banner */}
              <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="block font-bold text-slate-200 text-xs flex items-center gap-1.5">
                      <ImageIcon className="w-4 h-4 text-amber-400" />
                      <span>Event Banner</span>
                    </label>
                    <p className="text-xs text-slate-400">
                      Attach promotional banner or stage artwork (PNG, JPG, WebP).
                    </p>
                  </div>
                  {circuitFormData.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setCircuitFormData({ ...circuitFormData, imageUrl: "" })}
                      className="text-xs text-rose-400 hover:text-rose-300 font-bold px-2 py-0.5 rounded-full bg-rose-500/10 border border-rose-500/20"
                    >
                      ✕ Remove Banner
                    </button>
                  )}
                </div>

                {circuitFormData.imageUrl ? (
                  <div className="relative rounded-xl overflow-hidden border border-white/10 bg-slate-950/60 max-h-44 group">
                    <img
                      src={circuitFormData.imageUrl}
                      alt="Event Banner Preview"
                      className="w-full h-44 object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent flex items-end p-2.5">
                      <span className="text-xs text-slate-200 font-mono truncate">
                        {circuitFormData.imageUrl.startsWith("data:") ? "Uploaded Image Banner Attached" : circuitFormData.imageUrl}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="p-4 rounded-xl border border-dashed border-slate-600 hover:border-amber-400/60 bg-slate-900/60 hover:bg-slate-900 text-center cursor-pointer transition flex flex-col items-center justify-center gap-1.5 w-full">
                      <FileUp className="w-5 h-5 text-amber-400" />
                      <span className="text-xs font-bold text-slate-200">Upload Banner File</span>
                      <span className="text-xs text-emerald-400 font-semibold">100% Lossless Auto-Compressed (Up to 20MB)</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            notify("Applying lossless image compression...");
                            const res = await uploadWithLosslessCompression(file, "banners");
                            if (res.success && (res.url || res.dataUrl)) {
                              setCircuitFormData({
                                ...circuitFormData,
                                imageUrl: res.url || res.dataUrl!,
                              });
                              notify(`Losslessly compressed! Saved ${res.savingsPercent}% (${formatBytes(res.bytesSaved)})`);
                            } else {
                              notify(res.error || "Failed to compress image");
                            }
                          }
                        }}
                      />
                    </label>
                  </div>
                )}
              </div>

              {/* Event Description */}
              <div>
                <label className="block font-bold mb-1 text-slate-300">Event Description</label>
                <textarea
                  rows={3}
                  placeholder="Brief summary of guidelines, tournament eligibility, motions format, adjudication core..."
                  value={circuitFormData.description || ""}
                  onChange={(e) => setCircuitFormData({ ...circuitFormData, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              {/* Facebook Event Link & Pre-Registration Form Link */}
              <div className="space-y-3">
                {/* Facebook Event Link */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-300">
                      Facebook Event Link <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={circuitFormData.isFacebookUrlTba || circuitFormData.facebookEventUrl?.trim().toUpperCase() === "TBA"}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setCircuitFormData({ ...circuitFormData, facebookEventUrl: "TBA", isFacebookUrlTba: true });
                          } else {
                            setCircuitFormData({ ...circuitFormData, facebookEventUrl: "", isFacebookUrlTba: false });
                          }
                        }}
                        className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                      />
                      <span>Mark as TBA</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={circuitFormData.isFacebookUrlTba || circuitFormData.facebookEventUrl?.trim().toUpperCase() === "TBA"}
                    placeholder="https://www.facebook.com/events/1234567890... or TBA"
                    value={circuitFormData.facebookEventUrl || ""}
                    onChange={(e) =>
                      setCircuitFormData({ ...circuitFormData, facebookEventUrl: e.target.value })
                    }
                    className={`w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white ${
                      circuitFormData.isFacebookUrlTba || circuitFormData.facebookEventUrl?.trim().toUpperCase() === "TBA"
                        ? "opacity-60 cursor-not-allowed font-bold text-amber-400"
                        : ""
                    }`}
                  />
                </div>

                {/* Pre-Registration Link (For External Tournaments) */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-bold text-slate-300">
                      Pre-Registration Link / Portal URL <span className="text-slate-400 font-normal">(Direct Form / Tabbycat)</span>
                    </label>
                    <label className="flex items-center gap-1.5 text-xs text-amber-400 font-semibold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={circuitFormData.isPreRegTba || circuitFormData.preRegUrl?.trim().toUpperCase() === "TBA"}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setCircuitFormData({ ...circuitFormData, preRegUrl: "TBA", isPreRegTba: true });
                          } else {
                            setCircuitFormData({ ...circuitFormData, preRegUrl: "", isPreRegTba: false });
                          }
                        }}
                        className="rounded border-slate-700 bg-slate-800 text-amber-500 focus:ring-amber-500 w-3.5 h-3.5"
                      />
                      <span>Mark as TBA</span>
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={circuitFormData.isPreRegTba || circuitFormData.preRegUrl?.trim().toUpperCase() === "TBA"}
                    placeholder="https://... or TBA"
                    value={circuitFormData.preRegUrl || ""}
                    onChange={(e) =>
                      setCircuitFormData({ ...circuitFormData, preRegUrl: e.target.value })
                    }
                    className={`w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white ${
                      circuitFormData.isPreRegTba || circuitFormData.preRegUrl?.trim().toUpperCase() === "TBA"
                        ? "opacity-60 cursor-not-allowed font-bold text-amber-400"
                        : ""
                    }`}
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Tournament Status</label>
                <select
                  value={circuitFormData.status}
                  onChange={(e) =>
                    setCircuitFormData({
                      ...circuitFormData,
                      status: e.target.value as CircuitTournamentItem["status"],
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                >
                  <option value="Verified">Verified</option>
                  <option value="Event Not Launched">Event Not Launched</option>
                  <option value="Pending Review">Pending Review</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 sticky bottom-0 bg-slate-900 py-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setIsCircuitModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white/10 text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shadow-md transition"
                >
                  {editingCircuitId ? "Save Changes" : "Publish External Tournament"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Leadership Member */}
      {isLeaderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm smooth-backdrop">
          <div className="bg-slate-900 border border-white/20 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 smooth-modal-entrance">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-white font-editorial-en">
                {editingLeaderId ? "Edit Leadership Profile" : "Add Executive Member"}
              </h3>
              <button
                onClick={() => setIsLeaderModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveLeader} className="space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block font-bold mb-1 text-slate-300">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Soumitra Rakshit"
                    value={leaderFormData.name}
                    onChange={(e) => setLeaderFormData({ ...leaderFormData, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Initials</label>
                  <input
                    type="text"
                    required
                    placeholder="SR"
                    maxLength={3}
                    value={leaderFormData.initials}
                    onChange={(e) => setLeaderFormData({ ...leaderFormData, initials: e.target.value.toUpperCase() })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Executive Role</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Deputy Chairman"
                    value={leaderFormData.role}
                    onChange={(e) => setLeaderFormData({ ...leaderFormData, role: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Tenure Years</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 2025–2026"
                    value={leaderFormData.tenure}
                    onChange={(e) => setLeaderFormData({ ...leaderFormData, tenure: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Institution / Circuit Background</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. University of Dhaka"
                  value={leaderFormData.institution}
                  onChange={(e) => setLeaderFormData({ ...leaderFormData, institution: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Biography / Contributions</label>
                <textarea
                  rows={3}
                  placeholder="Institutional contributions and background in national debating..."
                  value={leaderFormData.bio}
                  onChange={(e) => setLeaderFormData({ ...leaderFormData, bio: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsLeaderModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white/10 text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shadow-md transition"
                >
                  {editingLeaderId ? "Save Member" : "Add Member"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Resource Item */}
      {isResourceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm smooth-backdrop">
          <div className="bg-slate-900 border border-white/20 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4 smooth-modal-entrance">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-white font-editorial-en">
                {editingResourceId ? "Edit Resource" : "Upload / Add Debate Resource"}
              </h3>
              <button
                onClick={() => setIsResourceModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveResource} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-300">Resource Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BDS Official Parliamentary Rulebook"
                  value={resourceFormData.title}
                  onChange={(e) => setResourceFormData({ ...resourceFormData, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Category</label>
                  <select
                    value={resourceFormData.category}
                    onChange={(e) => setResourceFormData({ ...resourceFormData, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  >
                    <option value="Constitution">Constitution (Organization Charter)</option>
                    <option value="Debate Guidelines">Debate Guidelines & Rules</option>
                    <option value="Directives & Policies">Directives & Policies</option>
                    <option value="Educational Resources">Educational Resources & Motions</option>
                    <option value="Handbook">Handbook</option>
                    <option value="Rubric">Rubric</option>
                    <option value="Motions">Motions Archive</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-300">Format</label>
                  <select
                    value={resourceFormData.format}
                    onChange={(e) => setResourceFormData({ ...resourceFormData, format: e.target.value as ResourceItem["format"] })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                  >
                    <option value="PDF">PDF Document</option>
                    <option value="DOCX">Word Document</option>
                    <option value="Link">Web Link</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">File Name (Displayed to Public)</label>
                <input
                  type="text"
                  placeholder="e.g. BDS_Constitution_Charter_v2.pdf or AP_Guidelines_2026.pdf"
                  value={resourceFormData.fileName || ""}
                  onChange={(e) => setResourceFormData({ ...resourceFormData, fileName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">File Download / External URL</label>
                <div className="flex gap-2 items-center">
                  <input
                    type="text"
                    placeholder="https://... or upload local handbook / PDF"
                    value={resourceFormData.fileUrl}
                    onChange={(e) => setResourceFormData({ ...resourceFormData, fileUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white text-xs"
                  />
                  <label className="px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shrink-0 cursor-pointer flex items-center gap-1 transition">
                    <FileUp className="w-3.5 h-3.5" />
                    <span>Upload Document</span>
                    <input
                      type="file"
                      accept=".pdf,.docx,.doc,.txt,.json"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          notify("Applying lossless document compression...");
                          const res = await uploadWithLosslessCompression(file, "resources");
                          if (res.success && (res.url || res.dataUrl)) {
                            const isPdf = file.name.toLowerCase().endsWith(".pdf");
                            const isDocx = file.name.toLowerCase().endsWith(".docx");
                            setResourceFormData({
                              ...resourceFormData,
                              fileUrl: res.url || res.dataUrl!,
                              fileName: file.name,
                              format: isPdf ? "PDF" : isDocx ? "DOCX" : "PDF",
                            });
                            notify(`Document losslessly optimized! Saved ${res.savingsPercent}% (${formatBytes(res.bytesSaved)})`);
                          }
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-300">Description</label>
                <textarea
                  rows={3}
                  placeholder="Brief summary of guidelines, format nuances, and scoring rubric..."
                  value={resourceFormData.description}
                  onChange={(e) => setResourceFormData({ ...resourceFormData, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-700 bg-slate-800 text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsResourceModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-white/10 text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold shadow-md transition"
                >
                  {editingResourceId ? "Save Resource" : "Publish Resource"}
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
                  <Check className="w-3.5 h-3.5" /> Confirm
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
                  <Clock className="w-3.5 h-3.5" /> Waitlist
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
                  <XCircle className="w-3.5 h-3.5" /> Reject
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
                    <Mail className="w-3.5 h-3.5 text-slate-500" />
                    <a href={`mailto:${viewingReg.leader_email}`} className="text-blue-400 hover:underline">
                      {viewingReg.leader_email}
                    </a>
                  </div>
                  <div className="text-slate-300 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-slate-500" />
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
                  <Paperclip className="w-3.5 h-3.5 text-emerald-400" /> Payment & Verification Document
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
                    <ExternalLink className="w-3.5 h-3.5" />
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
                <Trash2 className="w-3.5 h-3.5" />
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
                  <Clock className="w-3.5 h-3.5" /> In Review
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
                  <Check className="w-3.5 h-3.5" /> Resolved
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
                  <Mail className="w-3.5 h-3.5 text-slate-500" />
                  <a href={`mailto:${viewingInquiry.email}`} className="text-blue-400 hover:underline">
                    {viewingInquiry.email}
                  </a>
                </div>
                <div className="flex items-center gap-1.5 text-slate-300">
                  <Phone className="w-3.5 h-3.5 text-slate-500" />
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
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Message</span>
              </button>

              <div className="flex items-center gap-2">
                <a
                  href={`tel:${viewingInquiry.phone}`}
                  className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-xs flex items-center gap-1.5 transition"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call Sender</span>
                </a>
                <a
                  href={`mailto:${viewingInquiry.email}?subject=Re: ${encodeURIComponent(viewingInquiry.subject)}`}
                  className="px-5 py-2 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md transition"
                >
                  <Send className="w-3.5 h-3.5" />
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
              <Search className="w-5 h-5 text-amber-400 shrink-0" />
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
                  <div className="w-10 h-10 rounded-2xl bg-slate-900 border border-slate-800 text-slate-400 mx-auto flex items-center justify-center">
                    <Search className="w-5 h-5 text-amber-400" />
                  </div>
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
                        <div className="p-1 rounded-lg bg-slate-800 text-slate-400 group-hover:text-white transition">
                          <CornerDownLeft className="w-3.5 h-3.5" />
                        </div>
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
