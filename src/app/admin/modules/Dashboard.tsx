"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronRight, FileUp, Plus, RotateCcw, SlidersHorizontal } from "lucide-react";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import { useCMS } from "@/context/CMSContext";

type Go = (tab: string, create?: boolean) => void;

interface DashboardScreenConfig {
  kpiStrip: boolean;
  needsAttention: boolean;
  quickActions: boolean;
  recentNotices: boolean;
  latestRegistrations: boolean;
  recentInquiries: boolean;
  systemHealth: boolean;
}

const DEFAULT_SCREEN_CONFIG: DashboardScreenConfig = {
  kpiStrip: true,
  needsAttention: true,
  quickActions: true,
  recentNotices: true,
  latestRegistrations: true,
  recentInquiries: false,
  systemHealth: false,
};

const SCREEN_OPTION_ITEMS: { key: keyof DashboardScreenConfig; label: string }[] = [
  { key: "kpiStrip", label: "At a Glance Strip" },
  { key: "needsAttention", label: "Needs Attention" },
  { key: "quickActions", label: "Quick Actions" },
  { key: "recentNotices", label: "Recent Notices" },
  { key: "latestRegistrations", label: "Latest Registrations" },
  { key: "recentInquiries", label: "Recent Inquiries" },
  { key: "systemHealth", label: "System & Sync Status" },
];

function Widget({
  title,
  delay = 0,
  children,
}: {
  title: string;
  delay?: number;
  children: React.ReactNode;
}) {
  return (
    <section
      className="wp-box wpa-stagger-in"
      style={{ animationDelay: `${delay}ms` }}
    >
      <h2 className="wp-box-head">{title}</h2>
      <div className="wp-box-body">{children}</div>
    </section>
  );
}

export function DashboardHome({ go, canAccess }: { go: Go; canAccess: (m: never) => boolean }) {
  const cms = useCMS();
  const can = (m: string) => (canAccess as unknown as (m: string) => boolean)(m);
  const storageKey = `bds_dash_screen_v1_${cms.currentUser.id || "default"}`;

  const [screenOpen, setScreenOpen] = useState(false);
  const [screenCfg, setScreenCfg] = useState<DashboardScreenConfig>(DEFAULT_SCREEN_CONFIG);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        setScreenCfg({ ...DEFAULT_SCREEN_CONFIG, ...parsed });
      }
    } catch {}
  }, [storageKey]);

  const toggleScreenWidget = (key: keyof DashboardScreenConfig) => {
    setScreenCfg((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const resetScreenWidgets = () => {
    setScreenCfg(DEFAULT_SCREEN_CONFIG);
    try {
      localStorage.setItem(storageKey, JSON.stringify(DEFAULT_SCREEN_CONFIG));
    } catch {}
  };

  const pendingEvents = cms.circuitTournaments.filter((c) => c.status === "Pending Review").length;
  const pendingRegs = cms.registrations.filter((r) => r.status === "Pending Verification").length;
  const unread = (cms.inquiries || []).filter((i) => !i.status || i.status === "Unread").length;

  const attention = [
    { n: pendingEvents, text: pendingEvents === 1 ? "external tournament awaiting approval" : "external tournaments awaiting approval", tab: "circuit", show: can("circuit") },
    { n: pendingRegs, text: pendingRegs === 1 ? "team registration to verify" : "team registrations to verify", tab: "registrations", show: can("registrations") },
    { n: unread, text: unread === 1 ? "unread inquiry" : "unread inquiries", tab: "inquiries", show: can("inquiries") },
  ].filter((a) => a.show && a.n > 0);

  const glance = [
    { n: cms.tournaments.length, label: cms.tournaments.length === 1 ? "BDS tournament" : "BDS tournaments", tab: "tournaments", show: can("tournaments") },
    { n: cms.circuitTournaments.length - pendingEvents, label: "external tournaments", tab: "circuit", show: can("circuit") },
    { n: cms.notices.length, label: cms.notices.length === 1 ? "notice" : "notices", tab: "notices", show: can("notices") },
    { n: cms.resources.length, label: cms.resources.length === 1 ? "resource" : "resources", tab: "resources", show: can("resources") },
    { n: cms.registrations.length, label: "team registrations", tab: "registrations", show: can("registrations") },
  ].filter((g) => g.show);

  const quick = [
    { label: "Add notice", tab: "notices", show: can("notices") },
    { label: "Add BDS tournament", tab: "tournaments", show: can("tournaments") },
    { label: "Add external tournament", tab: "circuit", show: can("circuit") },
    { label: "Upload resource", tab: "resources", show: can("resources") },
  ].filter((q) => q.show);

  const sync =
    cms.syncState === "saving"
      ? "Publishing your latest change…"
      : cms.syncState === "saved"
      ? "All changes are live on the public site."
      : cms.syncState === "unauthorized"
      ? "Session expired — changes are saved in this browser only. Log out and sign in again to publish."
      : cms.syncState === "error"
      ? "Could not reach the Rust API server. Changes are kept locally and will publish on your next save."
      : "Connected to Rust API. Changes you save are published to the public site immediately.";

  const noticeTone =
    cms.syncState === "unauthorized" || cms.syncState === "error"
      ? "is-error"
      : cms.syncState === "saved"
      ? "is-success"
      : "is-info";

  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <LiquidInkHeading as="h1" text="Overview" className="wp-h1" delayMs={40} staggerMs={110} />
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            className={`wp-btn ${screenOpen ? "is-active" : ""}`}
            onClick={() => setScreenOpen((v) => !v)}
            aria-expanded={screenOpen}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.8} />
            <span>Screen Options</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${screenOpen ? "rotate-180" : ""}`}
              strokeWidth={1.8}
            />
          </button>
        </div>
      </div>

      {screenOpen && (
        <section className="wp-box wpa-subview-enter" aria-label="Dashboard screen options">
          <div className="wp-box-head flex items-center justify-between gap-2">
            <span>Screen Options — Show on Dashboard</span>
            <button
              type="button"
              className="wp-link"
              style={{ fontSize: "12px" }}
              onClick={resetScreenWidgets}
            >
              <RotateCcw className="w-3 h-3 inline mr-1" />
              Reset Default
            </button>
          </div>
          <div className="wp-box-body">
            <div className="wp-checks">
              {SCREEN_OPTION_ITEMS.map((item) => (
                <label key={item.key} className="wp-check cursor-pointer">
                  <input
                    type="checkbox"
                    checked={screenCfg[item.key]}
                    onChange={() => toggleScreenWidget(item.key)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        </section>
      )}

      {(cms.syncState === "saving" || cms.syncState === "unauthorized" || cms.syncState === "error") && (
        <div className={`wp-notice ${noticeTone}`} role="status">
          <span className={`wp-sync-dot ${cms.syncState === "saving" ? "is-saving" : ""}`} aria-hidden="true" />
          <span>{sync}</span>
        </div>
      )}

      {screenCfg.kpiStrip && glance.length > 0 && (
        <div className="wp-kpi-strip wpa-stagger-in" role="region" aria-label="At a glance">
          {glance.map((g, idx) => (
            <button
              key={g.tab + g.label}
              type="button"
              className="wp-kpi-cell wpa-stagger-in"
              style={{ animationDelay: `${idx * 45}ms` }}
              onClick={() => go(g.tab)}
            >
              <span className="wp-kpi-num">{g.n}</span>
              <span className="wp-kpi-label">{g.label}</span>
            </button>
          ))}
        </div>
      )}

      <div className="wp-dash">
        {screenCfg.needsAttention && (
          <Widget title="Needs attention" delay={80}>
            {attention.length === 0 ? (
              <p className="wp-allclear">
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span>All caught up — nothing is waiting for review.</span>
              </p>
            ) : (
              <ul className="wp-attn-list">
                {attention.map((a) => (
                  <li key={a.tab}>
                    <button type="button" className="wp-attn-row" onClick={() => go(a.tab)}>
                      <span className="wp-attn-left">
                        <span className="wp-attn-count">{a.n}</span>
                        <span>{a.text}</span>
                      </span>
                      <ChevronRight className="w-4 h-4 shrink-0 opacity-50" strokeWidth={1.75} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Widget>
        )}

        {screenCfg.quickActions && (
          <Widget title="Quick actions">
            <div className="wp-quick">
              {quick.map((q, idx) => (
                <button
                  key={q.label}
                  type="button"
                  className={idx === 0 ? "wp-btn wp-btn-primary" : "wp-btn wp-btn-shader"}
                  onClick={() => go(q.tab, true)}
                >
                  {q.tab === "resources" ? <FileUp className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />}
                  <span>{q.label}</span>
                </button>
              ))}
            </div>
          </Widget>
        )}

        {screenCfg.recentNotices && can("notices") && (
          <Widget title="Recent notices">
            <ul className="wp-list">
              {cms.notices.slice(0, 5).map((n) => (
                <li key={n.id} className="wp-feed-row">
                  <div className="wp-feed-main">
                    <button type="button" className="wp-feed-title" onClick={() => go("notices")}>
                      {n.title}
                    </button>
                  </div>
                  <span className="wp-feed-meta">{n.date}</span>
                </li>
              ))}
              {cms.notices.length === 0 && <li className="wp-muted">No notices yet.</li>}
            </ul>
          </Widget>
        )}

        {screenCfg.latestRegistrations && can("registrations") && (
          <Widget title="Latest registrations">
            <ul className="wp-list">
              {cms.registrations.slice(0, 5).map((r) => (
                <li key={r.id || r.reference_code} className="wp-feed-row">
                  <div className="wp-feed-main">
                    <button type="button" className="wp-feed-title" onClick={() => go("registrations")}>
                      {r.team_name}
                    </button>
                    <div className="wp-feed-sub">{r.institution}</div>
                  </div>
                  <span className={`wp-status ${r.status === "Pending Verification" ? "is-pending" : ""}`}>
                    {r.status}
                  </span>
                </li>
              ))}
              {cms.registrations.length === 0 && <li className="wp-muted">No registrations yet.</li>}
            </ul>
          </Widget>
        )}

        {screenCfg.recentInquiries && can("inquiries") && (
          <Widget title="Recent inquiries">
            <ul className="wp-list">
              {(cms.inquiries || []).slice(0, 5).map((inq) => (
                <li key={inq.id} className="wp-feed-row">
                  <div className="wp-feed-main">
                    <button type="button" className="wp-feed-title" onClick={() => go("inquiries")}>
                      {inq.subject || inq.fullName}
                    </button>
                    <div className="wp-feed-sub">{inq.fullName} · {inq.inquiryType}</div>
                  </div>
                  <span className={`wp-status ${!inq.status || inq.status === "Unread" ? "is-pending" : ""}`}>
                    {inq.status || "Unread"}
                  </span>
                </li>
              ))}
              {(!cms.inquiries || cms.inquiries.length === 0) && <li className="wp-muted">No inquiries yet.</li>}
            </ul>
          </Widget>
        )}

        {screenCfg.systemHealth && (
          <Widget title="System & sync health">
            <div className="space-y-2.5 text-[13px]">
              <div className="flex items-center justify-between">
                <span className="text-[var(--wp-muted)]">Backend Sync</span>
                <span className="wp-status">{cms.syncState === "idle" || cms.syncState === "saved" ? "Connected" : cms.syncState}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--wp-muted)]">Trash Retention</span>
                <span className="font-semibold">{cms.trashRetentionDays} days ({cms.trash.length} items)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--wp-muted)]">Signed-in Role</span>
                <span className="font-semibold">{cms.currentUser.role}</span>
              </div>
            </div>
          </Widget>
        )}
      </div>
    </div>
  );
}
