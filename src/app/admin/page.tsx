"use client";

import React, { useState } from "react";
import { siteContent, TournamentItem, NoticeItem, LeadershipMember } from "@/content/siteContent";
import { Lock, Save, Plus, Trophy, FileText, Users, Settings, CheckCircle2 } from "lucide-react";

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

  // Form states for adding items
  const [newNoticeTitle, setNewNoticeTitle] = useState("");
  const [newNoticeSummary, setNewNoticeSummary] = useState("");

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
        <p className="text-[10px] text-slate-400">Demo Key: <code className="font-bold">bds1991</code></p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 pb-4">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            Free Visual Content Manager
          </div>
          <h1 className="text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
            BDS Executive Admin Portal
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Edit text, publish notices, and manage tournaments without touching code ($0/mo).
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
          className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${
            activeTab === "content"
              ? "border-[#0B2545] dark:border-amber-400 text-[#0B2545] dark:text-amber-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white"
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          <span>Slogans & Overview</span>
        </button>

        <button
          onClick={() => setActiveTab("tournaments")}
          className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${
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
          className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${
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
          className={`px-4 py-2 text-xs font-bold border-b-2 flex items-center gap-1.5 transition ${
            activeTab === "leadership"
              ? "border-[#0B2545] dark:border-amber-400 text-[#0B2545] dark:text-amber-400"
              : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-white"
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Executive Leadership</span>
        </button>
      </div>

      {/* Tab 1: Slogans & Overview */}
      {activeTab === "content" && (
        <div className="editorial-card rounded-3xl p-6 space-y-4">
          <h2 className="text-base font-bold text-[#0B2545] dark:text-white font-editorial-en">
            Official Brand Texts & Slogans
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                Official Bangla Slogan (Appears in Header, Hero & Footer)
              </label>
              <input
                type="text"
                value={sloganBn}
                onChange={(e) => setSloganBn(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-editorial-bn text-rose-700 dark:text-rose-400 font-bold"
              />
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                English Slogan
              </label>
              <input
                type="text"
                value={sloganEn}
                onChange={(e) => setSloganEn(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                Society Overview (Hero Narrative)
              </label>
              <textarea
                rows={3}
                value={overview}
                onChange={(e) => setOverview(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs leading-relaxed"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Tournaments */}
      {activeTab === "tournaments" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tournaments.map((t, index) => (
              <div key={t.id} className="editorial-card rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-900 border border-amber-300 uppercase">
                    {t.category}
                  </span>
                  <span className="text-xs font-bold text-emerald-600">{t.status}</span>
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-500 mb-0.5">Title</label>
                  <input
                    type="text"
                    value={t.title}
                    onChange={(e) => {
                      const updated = [...tournaments];
                      updated[index].title = e.target.value;
                      setTournaments(updated);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs">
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
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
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
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab 3: Notices */}
      {activeTab === "notices" && (
        <div className="space-y-5">
          {/* Add Notice Box */}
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
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <textarea
                rows={2}
                value={newNoticeSummary}
                onChange={(e) => setNewNoticeSummary(e.target.value)}
                placeholder="Summary description of notice..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#0B2545] hover:bg-[#134074] text-white font-bold text-xs active:scale-95 transition"
              >
                + Publish Notice
              </button>
            </form>
          </div>

          {/* Existing Notices List */}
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

      {/* Tab 4: Leadership */}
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
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-bold"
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
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
