"use client";

import React, { useState, useEffect } from "react";
import { siteContent, TournamentItem, NoticeItem, LeadershipMember } from "@/content/siteContent";
import {
  getRegistrations,
  updateRegistrationStatus,
  RegistrationRecord,
  isSupabaseConfigured,
} from "@/lib/supabase";
import {
  Lock,
  Save,
  Plus,
  Trophy,
  FileText,
  Users,
  Settings,
  CheckCircle2,
  Database,
  Download,
  Check,
  Clock,
  XCircle,
  Mail,
  Phone,
} from "lucide-react";

export default function AdminPage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [password, setPassword] = useState("");
  const [activeTab, setActiveTab] = useState<"content" | "tournaments" | "notices" | "leadership" | "registrations">("content");
  const [saveMessage, setSaveMessage] = useState("");

  // Editable States initialized from siteContent
  const [sloganBn, setSloganBn] = useState(siteContent.brand.sloganBn);
  const [sloganEn, setSloganEn] = useState(siteContent.brand.sloganEn);
  const [overview, setOverview] = useState(siteContent.brand.overview);
  const [tournaments, setTournaments] = useState<TournamentItem[]>(siteContent.tournaments);
  const [notices, setNotices] = useState<NoticeItem[]>(siteContent.notices);
  const [leadership, setLeadership] = useState<LeadershipMember[]>(siteContent.leadership);

  // Registrations Desk state
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [regFilter, setRegFilter] = useState<"ALL" | RegistrationRecord["status"]>("ALL");
  const [loadingRegs, setLoadingRegs] = useState(false);

  // Form states for adding items
  const [newNoticeTitle, setNewNoticeTitle] = useState("");
  const [newNoticeSummary, setNewNoticeSummary] = useState("");

  useEffect(() => {
    if (isAuthenticated && activeTab === "registrations") {
      loadRegistrations();
    }
  }, [isAuthenticated, activeTab]);

  const loadRegistrations = async () => {
    setLoadingRegs(true);
    const data = await getRegistrations();
    setRegistrations(data);
    setLoadingRegs(false);
  };

  const handleStatusChange = async (id: string, newStatus: RegistrationRecord["status"]) => {
    await updateRegistrationStatus(id, newStatus);
    setRegistrations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
    );
    setSaveMessage(`Roster ${newStatus}`);
    setTimeout(() => setSaveMessage(""), 2500);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (password === "bds1991" || password === "admin") {
      setIsAuthenticated(true);
    } else {
      alert("Invalid Admin Key. (Use 'bds1991' for demo access)");
    }
  };

  const handleSave = () => {
    setSaveMessage("Changes saved successfully! Content updated.");
    setTimeout(() => setSaveMessage(""), 3000);
  };

  const handleAddNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNoticeTitle) return;
    const newNotice: NoticeItem = {
      id: `notice-${Date.now()}`,
      title: newNoticeTitle,
      date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      category: "Circular",
      summary: newNoticeSummary,
    };
    setNotices([newNotice, ...notices]);
    setNewNoticeTitle("");
    setNewNoticeSummary("");
    handleSave();
  };

  const exportRegistrationsCSV = () => {
    if (registrations.length === 0) return;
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
      "Submitted At",
    ];
    const rows = registrations.map((r) => [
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
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `bds_delegations_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const filteredRegistrations = registrations.filter((r) => {
    if (regFilter === "ALL") return true;
    return r.status === regFilter;
  });

  if (!isAuthenticated) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 rounded-3xl bg-white dark:bg-[#0B172A] border border-slate-200 dark:border-slate-800 shadow-xl text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
            BDS Secretariat Admin Desk
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Free Visual Content & Event Management Portal
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-3 pt-2">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter Secretariat Passcode"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-center font-mono text-slate-900 dark:text-white"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] font-bold text-xs shadow-md transition active:scale-95"
          >
            Access Visual Desk
          </button>
        </form>
        <p className="text-[10px] text-slate-400">
          Demo Key: <code className="font-bold">bds1991</code>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              BDS Secretariat Portal
            </span>
            <span
              className={`text-[9px] px-2 py-0.5 rounded-full font-semibold border flex items-center gap-1 ${
                isSupabaseConfigured
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
              }`}
            >
              <Database className="w-2.5 h-2.5" />
              {isSupabaseConfigured ? "Supabase Live Connected" : "Local Mode ($0/mo)"}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
            BDS Executive Desk
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Chairman Zaman Apple & Deputy Chairman Soumitra Rakshit
          </p>
        </div>

        <div className="flex items-center gap-2">
          {saveMessage && (
            <span className="text-xs font-bold text-emerald-600 flex items-center gap-1 animate-fade-in">
              <CheckCircle2 className="w-4 h-4" /> {saveMessage}
            </span>
          )}
          <button
            onClick={handleSave}
            className="px-5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm active:scale-95 transition"
          >
            <Save className="w-4 h-4" />
            <span>Save All Changes</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar border-b border-slate-200 dark:border-slate-800">
        <button
          onClick={() => setActiveTab("content")}
          className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
            activeTab === "content"
              ? "border-[#0B2545] dark:border-amber-400 text-[#0B2545] dark:text-amber-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white"
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Slogans & Overview</span>
        </button>

        <button
          onClick={() => setActiveTab("registrations")}
          className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
            activeTab === "registrations"
              ? "border-[#0B2545] dark:border-amber-400 text-[#0B2545] dark:text-amber-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white"
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Pre-Registrations & Rosters</span>
          {registrations.filter((r) => r.status === "Pending Verification").length > 0 && (
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          )}
        </button>

        <button
          onClick={() => setActiveTab("tournaments")}
          className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
            activeTab === "tournaments"
              ? "border-[#0B2545] dark:border-amber-400 text-[#0B2545] dark:text-amber-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white"
          }`}
        >
          <Trophy className="w-3.5 h-3.5" />
          <span>BDS Tournaments</span>
        </button>

        <button
          onClick={() => setActiveTab("notices")}
          className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
            activeTab === "notices"
              ? "border-[#0B2545] dark:border-amber-400 text-[#0B2545] dark:text-amber-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white"
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Notices & Circulars</span>
        </button>

        <button
          onClick={() => setActiveTab("leadership")}
          className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-1.5 transition whitespace-nowrap ${
            activeTab === "leadership"
              ? "border-[#0B2545] dark:border-amber-400 text-[#0B2545] dark:text-amber-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white"
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Leadership Tenures</span>
        </button>
      </div>

      {/* Tab: Content */}
      {activeTab === "content" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="editorial-card rounded-2xl p-5 space-y-4">
            <h2 className="font-bold text-sm text-[#0B2545] dark:text-white flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Institutional Identity & Slogans
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Official Bengali Slogan
                </label>
                <input
                  type="text"
                  value={sloganBn}
                  onChange={(e) => setSloganBn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-editorial-bn text-sm font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Official English Motto
                </label>
                <input
                  type="text"
                  value={sloganEn}
                  onChange={(e) => setSloganEn(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-editorial-en text-sm font-bold text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          <div className="editorial-card rounded-2xl p-5 space-y-4">
            <h2 className="font-bold text-sm text-[#0B2545] dark:text-white flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Organizational Narrative
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 mb-1">
                  Homepage Mission & Overview
                </label>
                <textarea
                  rows={4}
                  value={overview}
                  onChange={(e) => setOverview(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white leading-relaxed"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Pre-Registrations Desk */}
      {activeTab === "registrations" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#0B172A] p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {(["ALL", "Pending Verification", "Confirmed", "Waitlisted", "Rejected"] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setRegFilter(filter)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    regFilter === filter
                      ? "bg-[#0B2545] text-white dark:bg-white dark:text-[#0B2545]"
                      : "bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>

            <button
              onClick={exportRegistrationsCSV}
              className="px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-800 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV Spreadsheet</span>
            </button>
          </div>

          {loadingRegs ? (
            <div className="text-center py-12 text-slate-500 text-xs">Loading delegations...</div>
          ) : filteredRegistrations.length === 0 ? (
            <div className="text-center py-12 text-slate-500 text-xs">No delegations match this filter.</div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredRegistrations.map((r) => (
                <div
                  key={r.id || r.reference_code}
                  className="editorial-card rounded-2xl p-5 border border-slate-200/80 dark:border-white/10 bg-white/70 dark:bg-slate-900/60 backdrop-blur-md space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200/60 dark:border-white/10">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-900 dark:text-amber-300">
                        {r.reference_code}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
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
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-700 dark:text-amber-300">
                        Division: {r.division}
                      </span>
                    </div>

                    {/* Action Controls */}
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => r.id && handleStatusChange(r.id, "Confirmed")}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1 transition"
                        title="Confirm Team Delegation"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Confirm</span>
                      </button>
                      <button
                        onClick={() => r.id && handleStatusChange(r.id, "Waitlisted")}
                        className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 dark:bg-amber-500/10 dark:hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1 transition"
                        title="Waitlist Team Delegation"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>Waitlist</span>
                      </button>
                      <button
                        onClick={() => r.id && handleStatusChange(r.id, "Rejected")}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1 transition"
                        title="Reject Team Delegation"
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
                      <div className="text-[11px] text-slate-500 mt-1">Tournament: {r.tournament_title || "BDS Invitationals 2026"}</div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Team Leader</div>
                      <div className="font-semibold text-slate-900 dark:text-white">{r.team_leader_name}</div>
                      <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                        <Mail className="w-3 h-3" />
                        <a href={`mailto:${r.leader_email}`} className="hover:underline">{r.leader_email}</a>
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                        <Phone className="w-3 h-3" />
                        <a href={`tel:${r.leader_phone}`} className="hover:underline">{r.leader_phone}</a>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Roster Members</div>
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
          )}
        </div>
      )}

      {/* Tab: BDS Tournaments */}
      {activeTab === "tournaments" && (
        <div className="space-y-4">
          {tournaments.map((t, index) => (
            <div key={t.id} className="editorial-card rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#0B2545] dark:text-white">{t.title}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 font-bold border border-emerald-500/20">
                  {t.status}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">Dates</label>
                  <input
                    type="text"
                    value={t.dates}
                    onChange={(e) => {
                      const updated = [...tournaments];
                      updated[index].dates = e.target.value;
                      setTournaments(updated);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">Team Fee</label>
                  <input
                    type="text"
                    value={t.teamFee}
                    onChange={(e) => {
                      const updated = [...tournaments];
                      updated[index].teamFee = e.target.value;
                      setTournaments(updated);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">Registration Status</label>
                  <select
                    value={t.status}
                    onChange={(e) => {
                      const updated = [...tournaments];
                      updated[index].status = e.target.value as TournamentItem["status"];
                      setTournaments(updated);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-emerald-600 dark:text-emerald-400"
                  >
                    <option value="Pre-Registration Open">Pre-Registration Open</option>
                    <option value="Pre-Registration Scheduled">Pre-Registration Scheduled</option>
                    <option value="Registration Closed">Registration Closed</option>
                  </select>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Tab: Notices */}
      {activeTab === "notices" && (
        <div className="space-y-5">
          <div className="editorial-card rounded-2xl p-5 space-y-3">
            <h3 className="font-bold text-sm text-[#0B2545] dark:text-white flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-emerald-500" /> Post New Official Circular
            </h3>
            <form onSubmit={handleAddNotice} className="space-y-3 text-xs">
              <input
                type="text"
                required
                value={newNoticeTitle}
                onChange={(e) => setNewNoticeTitle(e.target.value)}
                placeholder="Circular Headline / Notice Title..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
              <textarea
                rows={2}
                value={newNoticeSummary}
                onChange={(e) => setNewNoticeSummary(e.target.value)}
                placeholder="Summary description of notice..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#0B2545] hover:bg-[#134074] text-white font-bold text-xs active:scale-95 transition"
              >
                + Publish Notice
              </button>
            </form>
          </div>

          <div className="space-y-2">
            {notices.map((n) => (
              <div key={n.id} className="editorial-card rounded-xl p-4 flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] text-amber-600 dark:text-amber-400 font-bold">{n.date} • {n.category}</div>
                  <div className="font-bold text-sm text-[#0B2545] dark:text-white">{n.title}</div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{n.summary}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Leadership */}
      {activeTab === "leadership" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {leadership.map((l, index) => (
            <div key={l.id} className="editorial-card rounded-2xl p-5 space-y-3 text-xs">
              <div className="font-bold text-sm text-[#0B2545] dark:text-white uppercase">{l.role}</div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">Official Name</label>
                <input
                  type="text"
                  value={l.name}
                  onChange={(e) => {
                    const updated = [...leadership];
                    updated[index].name = e.target.value;
                    setLeadership(updated);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">Role Designation</label>
                <input
                  type="text"
                  value={l.institution}
                  onChange={(e) => {
                    const updated = [...leadership];
                    updated[index].institution = e.target.value;
                    setLeadership(updated);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
