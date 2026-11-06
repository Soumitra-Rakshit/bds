"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useCMS, ResourceItem } from "@/context/CMSContext";
import { TournamentItem, CircuitTournamentItem, NoticeItem, LeadershipMember } from "@/content/siteContent";
import { RegistrationRecord, isSupabaseConfigured } from "@/lib/supabase";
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
  Check,
  Building,
  Mail,
  Phone,
  Tag,
  Paperclip,
} from "lucide-react";

type CMSTab =
  | "dashboard"
  | "tournaments"
  | "notices"
  | "registrations"
  | "circuit"
  | "leadership"
  | "resources"
  | "customizer";

export default function AdminPage() {
  const cms = useCMS();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [activeTab, setActiveTab] = useState<CMSTab>("dashboard");
  const [searchQuery, setSearchQuery] = useState("");
  const [notification, setNotification] = useState("");

  // Modal States
  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeFormData, setNoticeFormData] = useState<Omit<NoticeItem, "id">>({
    title: "",
    category: "Circular",
    date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    summary: "",
    fileUrl: "",
  });

  const [isTournamentModalOpen, setIsTournamentModalOpen] = useState(false);
  const [editingTournamentId, setEditingTournamentId] = useState<string | null>(null);
  const [tournamentFormData, setTournamentFormData] = useState<Omit<TournamentItem, "id">>({
    title: "",
    category: "Open",
    format: "Asian Parliamentary (3v3)",
    dates: "",
    teamFee: "৳ ২,৫০০ (BDT)",
    slotsFilled: 0,
    totalSlots: 64,
    status: "Pre-Registration Open",
    isSignature: false,
    description: "",
  });

  const [isCircuitModalOpen, setIsCircuitModalOpen] = useState(false);
  const [editingCircuitId, setEditingCircuitId] = useState<string | null>(null);
  const [circuitFormData, setCircuitFormData] = useState<Omit<CircuitTournamentItem, "id">>({
    title: "",
    organizer: "",
    category: "Open",
    format: "Asian Parliamentary",
    dates: "",
    city: "Dhaka",
    status: "Sanctioned",
  });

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

  const [isResourceModalOpen, setIsResourceModalOpen] = useState(false);
  const [editingResourceId, setEditingResourceId] = useState<string | null>(null);
  const [resourceFormData, setResourceFormData] = useState<Omit<ResourceItem, "id">>({
    title: "",
    category: "Handbook",
    format: "PDF",
    fileUrl: "",
    description: "",
    updatedAt: "2026",
  });

  // Registrations Filter
  const [regFilter, setRegFilter] = useState<"ALL" | RegistrationRecord["status"]>("ALL");

  const notify = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(""), 3000);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === "bds1991" || password === "admin") {
      setIsAuthenticated(true);
    } else {
      alert("Invalid Admin Key. (Use 'bds1991' for secretariat access)");
    }
  };

  // -------------------------------------------------------------
  // NOTICE HANDLERS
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
      notify("Notice updated successfully!");
    } else {
      cms.addNotice(noticeFormData);
      notify("New notice published to site!");
    }
    setIsNoticeModalOpen(false);
  };

  // -------------------------------------------------------------
  // TOURNAMENT HANDLERS
  // -------------------------------------------------------------
  const openTournamentModal = (item?: TournamentItem) => {
    if (item) {
      setEditingTournamentId(item.id);
      setTournamentFormData({
        title: item.title,
        category: item.category,
        format: item.format,
        dates: item.dates,
        teamFee: item.teamFee,
        slotsFilled: item.slotsFilled,
        totalSlots: item.totalSlots,
        status: item.status,
        isSignature: Boolean(item.isSignature),
        description: item.description,
      });
    } else {
      setEditingTournamentId(null);
      setTournamentFormData({
        title: "",
        category: "Open",
        format: "Asian Parliamentary (3v3)",
        dates: "",
        teamFee: "৳ ২,৫০০ (BDT) / Team",
        slotsFilled: 0,
        totalSlots: 64,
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

    if (editingTournamentId) {
      cms.updateTournament(editingTournamentId, tournamentFormData);
      notify("Tournament updated successfully!");
    } else {
      cms.addTournament(tournamentFormData);
      notify("New BDS tournament created!");
    }
    setIsTournamentModalOpen(false);
  };

  // -------------------------------------------------------------
  // CIRCUIT TOURNAMENT HANDLERS
  // -------------------------------------------------------------
  const openCircuitModal = (item?: CircuitTournamentItem) => {
    if (item) {
      setEditingCircuitId(item.id);
      setCircuitFormData({
        title: item.title,
        organizer: item.organizer,
        category: item.category,
        format: item.format,
        dates: item.dates,
        city: item.city,
        status: item.status,
      });
    } else {
      setEditingCircuitId(null);
      setCircuitFormData({
        title: "",
        organizer: "",
        category: "Open",
        format: "Asian Parliamentary",
        dates: "",
        city: "Dhaka",
        status: "Sanctioned",
      });
    }
    setIsCircuitModalOpen(true);
  };

  const handleSaveCircuit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!circuitFormData.title) return;

    if (editingCircuitId) {
      cms.updateCircuitTournament(editingCircuitId, circuitFormData);
      notify("Circuit tournament updated!");
    } else {
      cms.addCircuitTournament(circuitFormData);
      notify("New circuit tournament registered!");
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
        bio: item.bio || "",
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

    const initials =
      leaderFormData.initials ||
      leaderFormData.name
        .split(" ")
        .map((p) => p[0])
        .join("")
        .toUpperCase()
        .slice(0, 2);

    if (editingLeaderId) {
      cms.updateLeadership(editingLeaderId, { ...leaderFormData, initials });
      notify("Leadership member updated!");
    } else {
      cms.addLeadership({ ...leaderFormData, initials });
      notify("New leadership record added!");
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
        fileUrl: item.fileUrl || "",
        description: item.description,
        updatedAt: item.updatedAt,
      });
    } else {
      setEditingResourceId(null);
      setResourceFormData({
        title: "",
        category: "Handbook",
        format: "PDF",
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
      notify("New resource published!");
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
  // LOGIN SCREEN
  // -------------------------------------------------------------
  if (!isAuthenticated) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full p-8 rounded-3xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-800 shadow-2xl text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#0B2545] text-amber-300 flex items-center justify-center mx-auto shadow-md border border-amber-400/20">
            <Lock className="w-7 h-7" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Content Management System
            </div>
            <h1 className="text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
              BDS Secretariat CMS
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              WordPress-Style Full CMS for Bangladesh Debaters Society
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-3 pt-2">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter Secretariat Passcode"
              className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-center font-mono text-slate-900 dark:text-white"
            />
            <button
              type="submit"
              className="w-full py-3 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] font-bold text-xs shadow-md transition active:scale-95"
            >
              Access BDS CMS Hub
            </button>
          </form>
          <div className="pt-2 text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
            <span>Passcode:</span>
            <code className="font-bold bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-700 dark:text-slate-300">
              bds1991
            </code>
          </div>
        </div>
      </div>
    );
  }

  // -------------------------------------------------------------
  // FULL WORDPRESS-STYLE CMS PANEL
  // -------------------------------------------------------------
  const pendingRegistrationsCount = cms.registrations.filter((r) => r.status === "Pending Verification").length;
  const pendingCircuitCount = cms.circuitTournaments.filter((c) => c.status === "Pending Review").length;

  return (
    <div className="min-h-screen bg-slate-50/50 dark:bg-[#071324] -my-6 -mx-4 sm:-mx-8 p-4 sm:p-6 lg:p-8">
      {/* CMS Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0B2545] text-amber-300 flex items-center justify-center shadow-md border border-amber-400/20">
            <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                BDS CMS Core
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold border border-amber-500/20">
                v2.0 Full-Featured
              </span>
              <span
                className={`text-[9px] px-2 py-0.5 rounded-full font-semibold border flex items-center gap-1 ${
                  isSupabaseConfigured
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                    : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20"
                }`}
              >
                <Database className="w-2.5 h-2.5" />
                {isSupabaseConfigured ? "Supabase Live Cloud" : "Local Browser Storage ($0/mo)"}
              </span>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-editorial-bn">
              {cms.brand.sloganBn} • Secretariat Control Hub
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {notification && (
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 animate-fade-in bg-emerald-50 dark:bg-emerald-500/10 px-3 py-1.5 rounded-full border border-emerald-500/20">
              <CheckCircle2 className="w-3.5 h-3.5" /> {notification}
            </span>
          )}

          <Link
            href="/"
            target="_blank"
            className="px-3.5 py-1.5 rounded-full bg-slate-200/70 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/15 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>View Live Site</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </Link>

          <button
            onClick={cms.resetToDefaults}
            title="Reset to BDS Defaults"
            className="p-2 rounded-full bg-slate-200/70 hover:bg-rose-100 hover:text-rose-600 dark:bg-white/10 dark:hover:bg-rose-500/20 dark:hover:text-rose-400 text-slate-600 dark:text-slate-300 text-xs transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main CMS Layout: Left Sidebar + Right Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 pt-6">
        {/* Left Sidebar Navigation */}
        <div className="lg:col-span-1 space-y-1 bg-white/70 dark:bg-[#0B172A]/70 backdrop-blur-xl p-3 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-sm h-fit">
          <div className="text-[10px] uppercase font-bold text-slate-500 px-3 py-1.5 tracking-wider">
            CMS Modules
          </div>

          <button
            onClick={() => setActiveTab("dashboard")}
            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition ${
              activeTab === "dashboard"
                ? "bg-[#0B2545] text-white shadow-sm"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <LayoutDashboard className="w-4 h-4" />
              <span>Dashboard</span>
            </span>
          </button>

          <button
            onClick={() => setActiveTab("notices")}
            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition ${
              activeTab === "notices"
                ? "bg-[#0B2545] text-white shadow-sm"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <FileText className="w-4 h-4" />
              <span>Notices & Circulars</span>
            </span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-200 dark:bg-white/20 text-slate-700 dark:text-slate-200">
              {cms.notices.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("tournaments")}
            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition ${
              activeTab === "tournaments"
                ? "bg-[#0B2545] text-white shadow-sm"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Trophy className="w-4 h-4" />
              <span>BDS Tournaments</span>
            </span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 font-bold">
              {cms.tournaments.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab("registrations")}
            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition ${
              activeTab === "registrations"
                ? "bg-[#0B2545] text-white shadow-sm"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Users className="w-4 h-4" />
              <span>Pre-Registrations</span>
            </span>
            {pendingRegistrationsCount > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-emerald-500 text-white font-bold animate-pulse">
                {pendingRegistrationsCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("circuit")}
            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition ${
              activeTab === "circuit"
                ? "bg-[#0B2545] text-white shadow-sm"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Compass className="w-4 h-4" />
              <span>External Circuit</span>
            </span>
            {pendingCircuitCount > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-amber-500 text-white font-bold">
                {pendingCircuitCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab("leadership")}
            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition ${
              activeTab === "leadership"
                ? "bg-[#0B2545] text-white shadow-sm"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Shield className="w-4 h-4" />
              <span>Leadership & Tenures</span>
            </span>
          </button>

          <button
            onClick={() => setActiveTab("resources")}
            className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition ${
              activeTab === "resources"
                ? "bg-[#0B2545] text-white shadow-sm"
                : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <BookOpen className="w-4 h-4" />
              <span>Resources Bank</span>
            </span>
          </button>

          <div className="pt-2 border-t border-slate-200/80 dark:border-white/10">
            <button
              onClick={() => setActiveTab("customizer")}
              className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2.5 transition ${
                activeTab === "customizer"
                  ? "bg-[#0B2545] text-white shadow-sm"
                  : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Site Customizer</span>
            </button>
          </div>
        </div>

        {/* Right Content Workspace */}
        <div className="lg:col-span-4 space-y-6">
          {/* ========================================================= */}
          {/* TAB 1: DASHBOARD OVERVIEW                                 */}
          {/* ========================================================= */}
          {activeTab === "dashboard" && (
            <div className="space-y-6">
              {/* Quick Stat Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    BDS Tournaments
                  </div>
                  <div className="text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
                    {cms.tournaments.length}
                  </div>
                  <div className="text-[10px] text-emerald-600 font-semibold">1 Active Signature</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Circulars & Notices
                  </div>
                  <div className="text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
                    {cms.notices.length}
                  </div>
                  <div className="text-[10px] text-amber-600 font-semibold">Published to Circuit</div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Team Delegations
                  </div>
                  <div className="text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
                    {cms.registrations.length}
                  </div>
                  <div className="text-[10px] text-blue-600 font-semibold">
                    {pendingRegistrationsCount} Pending Verification
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-1">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Circuit Tournaments
                  </div>
                  <div className="text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
                    {cms.circuitTournaments.length}
                  </div>
                  <div className="text-[10px] text-purple-600 font-semibold">
                    {cms.circuitTournaments.filter((c) => c.status === "Sanctioned").length} Sanctioned
                  </div>
                </div>
              </div>

              {/* Quick Actions & Recent Notices */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-5 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en flex items-center gap-2">
                      <Plus className="w-4 h-4 text-emerald-500" />
                      <span>Quick Publisher</span>
                    </h3>
                    <span className="text-[10px] text-slate-400">Instant Live Publish</span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Create new items that instantly update the public website.
                  </p>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      onClick={() => openNoticeModal()}
                      className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-left border border-slate-200/80 dark:border-white/10 transition"
                    >
                      <div className="font-bold text-xs text-[#0B2545] dark:text-white flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-amber-500" />
                        <span>Post Notice</span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">Circular / Gazette</div>
                    </button>

                    <button
                      onClick={() => openTournamentModal()}
                      className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-left border border-slate-200/80 dark:border-white/10 transition"
                    >
                      <div className="font-bold text-xs text-[#0B2545] dark:text-white flex items-center gap-1.5">
                        <Trophy className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Add Tournament</span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">BDS Championship</div>
                    </button>

                    <button
                      onClick={() => openLeaderModal()}
                      className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-left border border-slate-200/80 dark:border-white/10 transition"
                    >
                      <div className="font-bold text-xs text-[#0B2545] dark:text-white flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5 text-blue-500" />
                        <span>Add Leader</span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">EC / Council Member</div>
                    </button>

                    <button
                      onClick={() => openResourceModal()}
                      className="p-3 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-white/5 dark:hover:bg-white/10 text-left border border-slate-200/80 dark:border-white/10 transition"
                    >
                      <div className="font-bold text-xs text-[#0B2545] dark:text-white flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-purple-500" />
                        <span>Add Resource</span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">Rulebook / Motion</div>
                    </button>
                  </div>
                </div>

                {/* Recent Pre-Registrations Snapshot */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en flex items-center gap-2">
                      <Users className="w-4 h-4 text-blue-500" />
                      <span>Recent Delegations</span>
                    </h3>
                    <button
                      onClick={() => setActiveTab("registrations")}
                      className="text-[10px] text-blue-600 dark:text-blue-400 font-bold hover:underline"
                    >
                      View All ({cms.registrations.length})
                    </button>
                  </div>

                  <div className="space-y-2">
                    {cms.registrations.slice(0, 3).map((r) => (
                      <div
                        key={r.id || r.reference_code}
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/60 dark:border-white/5 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{r.team_name}</div>
                          <div className="text-[10px] text-slate-500">{r.institution} • {r.division}</div>
                        </div>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
                            r.status === "Confirmed"
                              ? "bg-emerald-500/10 text-emerald-600"
                              : "bg-amber-500/10 text-amber-600"
                          }`}
                        >
                          {r.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 2: NOTICES & CIRCULARS (FULL CMS)                     */}
          {/* ========================================================= */}
          {activeTab === "notices" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0B172A] p-4 rounded-2xl border border-slate-200 dark:border-white/10">
                <div>
                  <h2 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                    Official Notices & Circulars Manager
                  </h2>
                  <p className="text-xs text-slate-500">
                    Publish circulars, rule changes, election gazettes, and adjudication notices.
                  </p>
                </div>
                <button
                  onClick={() => openNoticeModal()}
                  className="px-4 py-2 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Create Official Circular</span>
                </button>
              </div>

              {/* Notices List */}
              <div className="space-y-2.5">
                {cms.notices.map((n) => (
                  <div
                    key={n.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                          {n.category}
                        </span>
                        <span className="text-[10px] text-slate-500 font-semibold">{n.date}</span>
                        {n.fileUrl && (
                          <span className="text-[10px] text-blue-600 dark:text-blue-400 flex items-center gap-0.5">
                            <Paperclip className="w-3 h-3" /> Attached PDF
                          </span>
                        )}
                      </div>
                      <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">
                        {n.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 max-w-2xl">{n.summary}</p>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                      <button
                        onClick={() => openNoticeModal(n)}
                        className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 transition"
                        title="Edit Notice"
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
                        className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition"
                        title="Delete Notice"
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
          {/* TAB 3: BDS TOURNAMENTS (FULL CMS)                         */}
          {/* ========================================================= */}
          {activeTab === "tournaments" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0B172A] p-4 rounded-2xl border border-slate-200 dark:border-white/10">
                <div>
                  <h2 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                    BDS Tournaments & Championships
                  </h2>
                  <p className="text-xs text-slate-500">
                    Manage official BDS Invitationals, categories, dates, team quotas, and entry fees.
                  </p>
                </div>
                <button
                  onClick={() => openTournamentModal()}
                  className="px-4 py-2 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Create BDS Tournament</span>
                </button>
              </div>

              <div className="space-y-3">
                {cms.tournaments.map((t) => (
                  <div
                    key={t.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                          {t.title}
                        </span>
                        {t.isSignature && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold border border-amber-500/20">
                            ★ Signature BDS
                          </span>
                        )}
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300">
                          {t.category}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                          {t.status}
                        </span>
                        <button
                          onClick={() => openTournamentModal(t)}
                          className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 transition"
                          title="Edit Tournament"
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
                          className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition"
                          title="Delete Tournament"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-white/5 p-3 rounded-xl">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Dates</span>
                        <strong className="text-slate-900 dark:text-white">{t.dates}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Format</span>
                        <strong className="text-slate-900 dark:text-white">{t.format}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Team Fee</span>
                        <strong className="text-emerald-600 font-bold">{t.teamFee}</strong>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block">Cap / Slots</span>
                        <strong className="text-slate-900 dark:text-white">
                          {t.slotsFilled} / {t.totalSlots} Teams
                        </strong>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {t.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 4: PRE-REGISTRATIONS & ROSTERS                        */}
          {/* ========================================================= */}
          {activeTab === "registrations" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0B172A] p-4 rounded-2xl border border-slate-200 dark:border-white/10">
                <div>
                  <h2 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                    Institutional Pre-Registrations & Rosters
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verify applicant delegations, assign status, and export full roster spreadsheets.
                  </p>
                </div>
                <button
                  onClick={exportCSV}
                  className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition active:scale-95 shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV Spreadsheet</span>
                </button>
              </div>

              {/* Status Filter Pills */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {(["ALL", "Pending Verification", "Confirmed", "Waitlisted", "Rejected"] as const).map((filter) => (
                  <button
                    key={filter}
                    onClick={() => setRegFilter(filter)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                      regFilter === filter
                        ? "bg-[#0B2545] text-white dark:bg-white dark:text-[#0B2545]"
                        : "bg-white dark:bg-white/10 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10"
                    }`}
                  >
                    {filter}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {cms.registrations
                  .filter((r) => (regFilter === "ALL" ? true : r.status === regFilter))
                  .map((r) => (
                    <div
                      key={r.id || r.reference_code}
                      className="p-5 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/60 dark:border-white/10">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-amber-300">
                            {r.reference_code}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                              r.status === "Confirmed"
                                ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                                : r.status === "Waitlisted"
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                                : r.status === "Rejected"
                                ? "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20"
                                : "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20"
                            }`}
                          >
                            {r.status}
                          </span>
                          <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300">
                            Division: {r.division}
                          </span>
                        </div>

                        {/* Status Change Buttons */}
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Confirmed")}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 transition"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Confirm</span>
                          </button>
                          <button
                            onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Waitlisted")}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1 transition"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            <span>Waitlist</span>
                          </button>
                          <button
                            onClick={() => r.id && cms.changeRegistrationStatus(r.id, "Rejected")}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1 transition"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                        <div>
                          <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">
                            {r.team_name}
                          </div>
                          <div className="text-slate-600 dark:text-slate-400">{r.institution}</div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            Tournament: {r.tournament_title || "BDS Invitationals 2026"}
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[10px] uppercase font-bold text-slate-400">Team Leader</div>
                          <div className="font-semibold text-slate-900 dark:text-white">{r.team_leader_name}</div>
                          <div className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                            <Mail className="w-3 h-3" />
                            <a href={`mailto:${r.leader_email}`} className="hover:underline">{r.leader_email}</a>
                          </div>
                          <div className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                            <Phone className="w-3 h-3" />
                            <a href={`tel:${r.leader_phone}`} className="hover:underline">{r.leader_phone}</a>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="text-[10px] uppercase font-bold text-slate-400">Roster Members</div>
                          <div className="text-slate-700 dark:text-slate-300">
                            • Speaker 2: <strong className="font-semibold">{r.speaker_2_name}</strong>
                          </div>
                          <div className="text-slate-700 dark:text-slate-300">
                            • Speaker 3: <strong className="font-semibold">{r.speaker_3_name}</strong>
                          </div>
                          {r.adjudicator_name && (
                            <div className="text-slate-700 dark:text-slate-300">
                              • Adjudicator: <strong className="font-semibold">{r.adjudicator_name}</strong>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 5: EXTERNAL CIRCUIT TOURNAMENTS                       */}
          {/* ========================================================= */}
          {activeTab === "circuit" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0B172A] p-4 rounded-2xl border border-slate-200 dark:border-white/10">
                <div>
                  <h2 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                    National Debate Circuit Directory
                  </h2>
                  <p className="text-xs text-slate-500">
                    Sanction external institutional club tournaments and verify circuit schedules.
                  </p>
                </div>
                <button
                  onClick={() => openCircuitModal()}
                  className="px-4 py-2 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Circuit Tournament</span>
                </button>
              </div>

              <div className="space-y-3">
                {cms.circuitTournaments.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            c.status === "Sanctioned"
                              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                              : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                          }`}
                        >
                          {c.status}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300">
                          {c.category}
                        </span>
                        <span className="text-slate-500">{c.city} • {c.dates}</span>
                      </div>
                      <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">
                        {c.title}
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">
                        Organizer: <strong>{c.organizer}</strong> • Format: {c.format}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-center">
                      {c.status === "Pending Review" && (
                        <button
                          onClick={() => {
                            cms.approveCircuitTournament(c.id);
                            notify("Tournament sanctioned on circuit!");
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1 transition"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Sanction</span>
                        </button>
                      )}
                      <button
                        onClick={() => openCircuitModal(c)}
                        className="p-2 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 transition"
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
                        className="p-2 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition"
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
          {/* TAB 6: LEADERSHIP & TENURES                               */}
          {/* ========================================================= */}
          {activeTab === "leadership" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0B172A] p-4 rounded-2xl border border-slate-200 dark:border-white/10">
                <div>
                  <h2 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                    Executive Leadership & Tenures
                  </h2>
                  <p className="text-xs text-slate-500">
                    Chairman Zaman Apple, Deputy Chairman Soumitra Rakshit, and Council Members.
                  </p>
                </div>
                <button
                  onClick={() => openLeaderModal()}
                  className="px-4 py-2 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Add Leadership Record</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {cms.leadership.map((l) => (
                  <div
                    key={l.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold flex items-center justify-center border border-amber-500/20 text-sm">
                          {l.initials}
                        </div>
                        <div>
                          <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">
                            {l.name}
                          </div>
                          <div className="text-xs text-amber-600 dark:text-amber-400 font-semibold">{l.role}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openLeaderModal(l)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 transition"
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
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
                      <div>Institution: <strong>{l.institution}</strong></div>
                      <div>Tenure: <span className="font-semibold text-slate-800 dark:text-slate-200">{l.tenure}</span></div>
                      {l.bio && <p className="text-[11px] text-slate-500 pt-1 leading-relaxed">{l.bio}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 7: RESOURCES & MOTIONS BANK                           */}
          {/* ========================================================= */}
          {activeTab === "resources" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0B172A] p-4 rounded-2xl border border-slate-200 dark:border-white/10">
                <div>
                  <h2 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                    Resources & Motions Compendium
                  </h2>
                  <p className="text-xs text-slate-500">
                    Upload official rulebooks, adjudication rubrics, motions bank, and debate guides.
                  </p>
                </div>
                <button
                  onClick={() => openResourceModal()}
                  className="px-4 py-2 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ Upload / Add Resource</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {cms.resources.map((r) => (
                  <div
                    key={r.id}
                    className="p-5 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">
                          {r.category}
                        </span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                          {r.format}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openResourceModal(r)}
                          className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-300 transition"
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
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">
                        {r.title}
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                        {r.description}
                      </p>
                    </div>

                    {r.fileUrl && (
                      <div className="pt-1 text-[11px] text-blue-600 dark:text-blue-400 flex items-center gap-1">
                        <ExternalLink className="w-3 h-3" />
                        <span className="truncate">{r.fileUrl}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* TAB 8: SITE CUSTOMIZER (LIKE WORDPRESS CUSTOMIZER)        */}
          {/* ========================================================= */}
          {activeTab === "customizer" && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-[#0B172A] p-4 rounded-2xl border border-slate-200 dark:border-white/10">
                <h2 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                  Site Identity & Global Customizer
                </h2>
                <p className="text-xs text-slate-500">
                  Update slogans, founding narrative, contact desk, and social media channels instantly across every page.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Brand Identity */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-4 text-xs">
                  <h3 className="font-bold text-sm text-[#0B2545] dark:text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    Institutional Slogans & Tagline
                  </h3>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Official Bengali Slogan
                    </label>
                    <input
                      type="text"
                      value={cms.brand.sloganBn}
                      onChange={(e) => cms.updateBrand({ sloganBn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-editorial-bn text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Official English Motto
                    </label>
                    <input
                      type="text"
                      value={cms.brand.sloganEn}
                      onChange={(e) => cms.updateBrand({ sloganEn: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-editorial-en text-sm font-bold text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Institutional Tagline
                    </label>
                    <input
                      type="text"
                      value={cms.brand.tagline}
                      onChange={(e) => cms.updateBrand({ tagline: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Organizational Overview Narrative
                    </label>
                    <textarea
                      rows={4}
                      value={cms.brand.overview}
                      onChange={(e) => cms.updateBrand({ overview: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white leading-relaxed"
                    />
                  </div>
                </div>

                {/* Contact & Secretariat Desk */}
                <div className="p-5 rounded-2xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-white/10 shadow-sm space-y-4 text-xs">
                  <h3 className="font-bold text-sm text-[#0B2545] dark:text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Secretariat & Channels
                  </h3>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Secretariat Physical Office
                    </label>
                    <input
                      type="text"
                      value={cms.contact.office}
                      onChange={(e) => cms.updateContact({ office: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Hotline Phone Numbers
                    </label>
                    <input
                      type="text"
                      value={cms.contact.phone}
                      onChange={(e) => cms.updateContact({ phone: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Official Secretariat Email
                    </label>
                    <input
                      type="email"
                      value={cms.contact.email}
                      onChange={(e) => cms.updateContact({ email: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] uppercase font-bold text-slate-500 mb-1">
                      Official Facebook Page URL
                    </label>
                    <input
                      type="text"
                      value={cms.socials.facebook}
                      onChange={(e) => cms.updateSocials({ facebook: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ============================================================= */}
      {/* MODAL: CREATE / EDIT NOTICE                                   */}
      {/* ============================================================= */}
      {isNoticeModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B172A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                {editingNoticeId ? "Edit Notice / Circular" : "Publish Official Circular"}
              </h3>
              <button
                onClick={() => setIsNoticeModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveNotice} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Circular Headline / Title *
                </label>
                <input
                  type="text"
                  required
                  value={noticeFormData.title}
                  onChange={(e) => setNoticeFormData({ ...noticeFormData, title: e.target.value })}
                  placeholder="e.g. Circular No. 04/2026: Official Code of Conduct"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                    Category *
                  </label>
                  <select
                    value={noticeFormData.category}
                    onChange={(e) =>
                      setNoticeFormData({ ...noticeFormData, category: e.target.value as NoticeItem["category"] })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Circular">Circular</option>
                    <option value="Tournament">Tournament</option>
                    <option value="Adjudication">Adjudication</option>
                    <option value="Election">Election</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                    Publish Date
                  </label>
                  <input
                    type="text"
                    value={noticeFormData.date}
                    onChange={(e) => setNoticeFormData({ ...noticeFormData, date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Notice Summary / Description *
                </label>
                <textarea
                  rows={3}
                  required
                  value={noticeFormData.summary}
                  onChange={(e) => setNoticeFormData({ ...noticeFormData, summary: e.target.value })}
                  placeholder="Detailed executive summary of the circular..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300 flex items-center justify-between">
                  <span>PDF / Document Attachment URL</span>
                  <span className="text-[10px] text-slate-400 font-normal">Optional</span>
                </label>
                <input
                  type="url"
                  value={noticeFormData.fileUrl}
                  onChange={(e) => setNoticeFormData({ ...noticeFormData, fileUrl: e.target.value })}
                  placeholder="https://.../circular-signed.pdf"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNoticeModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#0B2545] hover:bg-[#134074] text-white font-bold shadow-md transition"
                >
                  {editingNoticeId ? "Save Changes" : "Publish Circular"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: CREATE / EDIT TOURNAMENT                               */}
      {/* ============================================================= */}
      {isTournamentModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B172A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                {editingTournamentId ? "Edit BDS Tournament" : "Create BDS Tournament"}
              </h3>
              <button
                onClick={() => setIsTournamentModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTournament} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Tournament Title *
                </label>
                <input
                  type="text"
                  required
                  value={tournamentFormData.title}
                  onChange={(e) => setTournamentFormData({ ...tournamentFormData, title: e.target.value })}
                  placeholder="e.g. BDS Invitationals 2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Division Category</label>
                  <select
                    value={tournamentFormData.category}
                    onChange={(e) =>
                      setTournamentFormData({
                        ...tournamentFormData,
                        category: e.target.value as TournamentItem["category"],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Open">Open</option>
                    <option value="IC">IC (Inter Club)</option>
                    <option value="IS">IS (Inter School)</option>
                    <option value="ISC">ISC (Inter School & College)</option>
                    <option value="ISC Open">ISC Open</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Format</label>
                  <input
                    type="text"
                    value={tournamentFormData.format}
                    onChange={(e) => setTournamentFormData({ ...tournamentFormData, format: e.target.value })}
                    placeholder="e.g. Asian Parliamentary (3v3)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Dates</label>
                  <input
                    type="text"
                    value={tournamentFormData.dates}
                    onChange={(e) => setTournamentFormData({ ...tournamentFormData, dates: e.target.value })}
                    placeholder="e.g. 18–20 Dec 2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Team Fee</label>
                  <input
                    type="text"
                    value={tournamentFormData.teamFee}
                    onChange={(e) => setTournamentFormData({ ...tournamentFormData, teamFee: e.target.value })}
                    placeholder="e.g. ৳ ২,৫০০ (BDT)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Total Slots</label>
                  <input
                    type="number"
                    value={tournamentFormData.totalSlots}
                    onChange={(e) =>
                      setTournamentFormData({ ...tournamentFormData, totalSlots: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Slots Filled</label>
                  <input
                    type="number"
                    value={tournamentFormData.slotsFilled}
                    onChange={(e) =>
                      setTournamentFormData({ ...tournamentFormData, slotsFilled: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Status</label>
                  <select
                    value={tournamentFormData.status}
                    onChange={(e) =>
                      setTournamentFormData({
                        ...tournamentFormData,
                        status: e.target.value as TournamentItem["status"],
                      })
                    }
                    className="w-full px-2 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-[11px]"
                  >
                    <option value="Pre-Registration Open">Pre-Reg Open</option>
                    <option value="Pre-Registration Scheduled">Scheduled</option>
                    <option value="Registration Closed">Closed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Description</label>
                <textarea
                  rows={3}
                  value={tournamentFormData.description}
                  onChange={(e) => setTournamentFormData({ ...tournamentFormData, description: e.target.value })}
                  placeholder="Institutional briefing..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isSig"
                  checked={tournamentFormData.isSignature}
                  onChange={(e) => setTournamentFormData({ ...tournamentFormData, isSignature: e.target.checked })}
                  className="w-4 h-4 rounded text-[#0B2545]"
                />
                <label htmlFor="isSig" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Feature as Signature BDS Tournament on Homepage
                </label>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsTournamentModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#0B2545] hover:bg-[#134074] text-white font-bold shadow-md transition"
                >
                  {editingTournamentId ? "Save Tournament" : "Create Tournament"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: CREATE / EDIT CIRCUIT TOURNAMENT                       */}
      {/* ============================================================= */}
      {isCircuitModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B172A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                {editingCircuitId ? "Edit Circuit Tournament" : "Add External Circuit Tournament"}
              </h3>
              <button
                onClick={() => setIsCircuitModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCircuit} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Tournament Title *
                </label>
                <input
                  type="text"
                  required
                  value={circuitFormData.title}
                  onChange={(e) => setCircuitFormData({ ...circuitFormData, title: e.target.value })}
                  placeholder="e.g. DUDS National IV"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Host Club / Institution *
                </label>
                <input
                  type="text"
                  required
                  value={circuitFormData.organizer}
                  onChange={(e) => setCircuitFormData({ ...circuitFormData, organizer: e.target.value })}
                  placeholder="e.g. Dhaka University Debating Society"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Category</label>
                  <select
                    value={circuitFormData.category}
                    onChange={(e) =>
                      setCircuitFormData({
                        ...circuitFormData,
                        category: e.target.value as CircuitTournamentItem["category"],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Open">Open</option>
                    <option value="IC">IC</option>
                    <option value="IS">IS</option>
                    <option value="ISC">ISC</option>
                    <option value="ISC Open">ISC Open</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Format</label>
                  <input
                    type="text"
                    value={circuitFormData.format}
                    onChange={(e) => setCircuitFormData({ ...circuitFormData, format: e.target.value })}
                    placeholder="e.g. Asian Parliamentary"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Dates</label>
                  <input
                    type="text"
                    value={circuitFormData.dates}
                    onChange={(e) => setCircuitFormData({ ...circuitFormData, dates: e.target.value })}
                    placeholder="e.g. 12–14 Nov 2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">City / District</label>
                  <input
                    type="text"
                    value={circuitFormData.city}
                    onChange={(e) => setCircuitFormData({ ...circuitFormData, city: e.target.value })}
                    placeholder="e.g. Dhaka, Chittagong"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Status</label>
                <select
                  value={circuitFormData.status}
                  onChange={(e) =>
                    setCircuitFormData({
                      ...circuitFormData,
                      status: e.target.value as CircuitTournamentItem["status"],
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="Sanctioned">Sanctioned (Approved for Circuit)</option>
                  <option value="Pending Review">Pending Review</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCircuitModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#0B2545] hover:bg-[#134074] text-white font-bold shadow-md transition"
                >
                  Save Circuit Tournament
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: CREATE / EDIT LEADER                                   */}
      {/* ============================================================= */}
      {isLeaderModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B172A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                {editingLeaderId ? "Edit Leadership Record" : "Add Executive Member / Tenure"}
              </h3>
              <button
                onClick={() => setIsLeaderModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveLeader} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Full Name *</label>
                <input
                  type="text"
                  required
                  value={leaderFormData.name}
                  onChange={(e) => setLeaderFormData({ ...leaderFormData, name: e.target.value })}
                  placeholder="e.g. Zaman Apple"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Executive Role *</label>
                  <input
                    type="text"
                    required
                    value={leaderFormData.role}
                    onChange={(e) => setLeaderFormData({ ...leaderFormData, role: e.target.value })}
                    placeholder="e.g. Chairman, Deputy Chairman"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Tenure Years</label>
                  <input
                    type="text"
                    value={leaderFormData.tenure}
                    onChange={(e) => setLeaderFormData({ ...leaderFormData, tenure: e.target.value })}
                    placeholder="e.g. 2025–2026"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Institution / Organization
                </label>
                <input
                  type="text"
                  value={leaderFormData.institution}
                  onChange={(e) => setLeaderFormData({ ...leaderFormData, institution: e.target.value })}
                  placeholder="e.g. Bangladesh Debaters Society"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Institutional Biography / Mandate
                </label>
                <textarea
                  rows={3}
                  value={leaderFormData.bio}
                  onChange={(e) => setLeaderFormData({ ...leaderFormData, bio: e.target.value })}
                  placeholder="Portfolio responsibilities and debate achievements..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsLeaderModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#0B2545] hover:bg-[#134074] text-white font-bold shadow-md transition"
                >
                  Save Leadership Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================= */}
      {/* MODAL: CREATE / EDIT RESOURCE                                 */}
      {/* ============================================================= */}
      {isResourceModalOpen && (
        <div className="fixed inset-0 z-[100] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B172A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                {editingResourceId ? "Edit Resource" : "Upload / Add Debate Resource"}
              </h3>
              <button
                onClick={() => setIsResourceModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveResource} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Resource Document Title *
                </label>
                <input
                  type="text"
                  required
                  value={resourceFormData.title}
                  onChange={(e) => setResourceFormData({ ...resourceFormData, title: e.target.value })}
                  placeholder="e.g. Asian Parliamentary Rulebook 2026"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Category</label>
                  <select
                    value={resourceFormData.category}
                    onChange={(e) =>
                      setResourceFormData({
                        ...resourceFormData,
                        category: e.target.value as ResourceItem["category"],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Handbook">Handbook</option>
                    <option value="Rubric">Rubric</option>
                    <option value="Motions">Motions Bank</option>
                    <option value="Constitution">Constitution</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Format</label>
                  <select
                    value={resourceFormData.format}
                    onChange={(e) =>
                      setResourceFormData({
                        ...resourceFormData,
                        format: e.target.value as ResourceItem["format"],
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="PDF">PDF</option>
                    <option value="DOCX">DOCX</option>
                    <option value="Link">External Link</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                  Download / Document Link URL
                </label>
                <input
                  type="url"
                  value={resourceFormData.fileUrl}
                  onChange={(e) => setResourceFormData({ ...resourceFormData, fileUrl: e.target.value })}
                  placeholder="https://bds.org.bd/docs/..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Description</label>
                <textarea
                  rows={3}
                  value={resourceFormData.description}
                  onChange={(e) => setResourceFormData({ ...resourceFormData, description: e.target.value })}
                  placeholder="Overview of document contents and guidelines..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsResourceModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full bg-[#0B2545] hover:bg-[#134074] text-white font-bold shadow-md transition"
                >
                  Save Resource
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
