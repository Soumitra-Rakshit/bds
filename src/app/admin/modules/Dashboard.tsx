"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  FileUp,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import { useCMS } from "@/context/CMSContext";

type Go = (tab: string, create?: boolean) => void;

type WidgetKey =
  | "kpiStrip"
  | "needsAttention"
  | "quickActions"
  | "upcomingTournaments"
  | "recentNotices"
  | "latestRegistrations"
  | "recentInquiries"
  | "heroSpotlight"
  | "teamOnline"
  | "recentResources"
  | "securitySnapshot"
  | "systemHealth";

interface DashboardScreenConfig {
  widgets: Record<WidgetKey, boolean>;
  columns: 1 | 2 | 3;
  listLimit: 3 | 5 | 8 | 10;
  density: "comfortable" | "compact";
}

const DEFAULT_WIDGETS: Record<WidgetKey, boolean> = {
  kpiStrip: true,
  needsAttention: true,
  quickActions: true,
  upcomingTournaments: true,
  recentNotices: true,
  latestRegistrations: true,
  recentInquiries: false,
  heroSpotlight: false,
  teamOnline: false,
  recentResources: false,
  securitySnapshot: false,
  systemHealth: false,
};

const DEFAULT_SCREEN_CONFIG: DashboardScreenConfig = {
  widgets: DEFAULT_WIDGETS,
  columns: 2,
  listLimit: 5,
  density: "comfortable",
};

const SCREEN_OPTION_ITEMS: { key: WidgetKey; label: string; module?: string }[] = [
  { key: "kpiStrip", label: "At a Glance Strip" },
  { key: "needsAttention", label: "Needs Attention" },
  { key: "quickActions", label: "Quick Actions" },
  { key: "upcomingTournaments", label: "Upcoming Tournaments" },
  { key: "recentNotices", label: "Recent Notices", module: "notices" },
  { key: "latestRegistrations", label: "Latest Registrations", module: "registrations" },
  { key: "recentInquiries", label: "Recent Inquiries", module: "inquiries" },
  { key: "heroSpotlight", label: "Hero Section Photos", module: "tournaments" },
  { key: "teamOnline", label: "Active & Online Admins", module: "users" },
  { key: "recentResources", label: "Recent Resources", module: "resources" },
  { key: "securitySnapshot", label: "Security Activity", module: "users" },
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
  const storageKey = `bds_dash_screen_v2_${cms.currentUser.id || "default"}`;
  const legacyKey = `bds_dash_screen_v1_${cms.currentUser.id || "default"}`;

  const [screenOpen, setScreenOpen] = useState(false);
  const [screenCfg, setScreenCfg] = useState<DashboardScreenConfig>(DEFAULT_SCREEN_CONFIG);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        setScreenCfg({
          widgets: { ...DEFAULT_WIDGETS, ...(parsed.widgets || {}) },
          columns: parsed.columns === 1 || parsed.columns === 3 ? parsed.columns : 2,
          listLimit: [3, 5, 8, 10].includes(parsed.listLimit) ? parsed.listLimit : 5,
          density: parsed.density === "compact" ? "compact" : "comfortable",
        });
        return;
      }
      const legacy = localStorage.getItem(legacyKey);
      if (legacy) {
        const parsed = JSON.parse(legacy);
        setScreenCfg({
          ...DEFAULT_SCREEN_CONFIG,
          widgets: { ...DEFAULT_WIDGETS, ...parsed },
        });
      }
    } catch {}
  }, [storageKey, legacyKey]);

  const persistConfig = (next: DashboardScreenConfig) => {
    setScreenCfg(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {}
  };

  const toggleScreenWidget = (key: WidgetKey) => {
    persistConfig({
      ...screenCfg,
      widgets: { ...screenCfg.widgets, [key]: !screenCfg.widgets[key] },
    });
  };

  const applyPreset = (preset: "executive" | "operations" | "minimal" | "all") => {
    if (preset === "executive") {
      persistConfig(DEFAULT_SCREEN_CONFIG);
    } else if (preset === "operations") {
      persistConfig({
        ...screenCfg,
        widgets: {
          ...DEFAULT_WIDGETS,
          kpiStrip: true,
          needsAttention: true,
          quickActions: true,
          upcomingTournaments: true,
          recentNotices: false,
          latestRegistrations: true,
          recentInquiries: true,
          heroSpotlight: false,
          teamOnline: true,
          recentResources: false,
          securitySnapshot: false,
          systemHealth: true,
        },
      });
    } else if (preset === "minimal") {
      persistConfig({
        ...screenCfg,
        widgets: {
          kpiStrip: true,
          needsAttention: true,
          quickActions: true,
          upcomingTournaments: false,
          recentNotices: false,
          latestRegistrations: false,
          recentInquiries: false,
          heroSpotlight: false,
          teamOnline: false,
          recentResources: false,
          securitySnapshot: false,
          systemHealth: false,
        },
      });
    } else {
      const allOn = Object.keys(DEFAULT_WIDGETS).reduce((acc, k) => {
        acc[k as WidgetKey] = true;
        return acc;
      }, {} as Record<WidgetKey, boolean>);
      persistConfig({ ...screenCfg, widgets: allOn });
    }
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

  const upcomingEvents = useMemo(() => {
    const bds = cms.tournaments.map((t) => ({
      id: t.id,
      title: t.title,
      date: t.startDate || t.dates || "TBA",
      tab: "tournaments",
      badge: "BDS",
    }));
    const ext = cms.circuitTournaments
      .filter((c) => c.status !== "Pending Review")
      .map((c) => ({
        id: c.id,
        title: c.title,
        date: c.startDate || c.dates || "TBA",
        tab: "circuit",
        badge: "Circuit",
      }));
    return [...bds, ...ext].slice(0, screenCfg.listLimit);
  }, [cms.tournaments, cms.circuitTournaments, screenCfg.listLimit]);

  const onlineAdmins = useMemo(
    () =>
      cms.users.filter(
        (u) => u.status !== "Inactive" && (u.id === cms.currentUser.id || Boolean(u.isOnline))
      ),
    [cms.users, cms.currentUser.id]
  );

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

  const visibleOptionItems = SCREEN_OPTION_ITEMS.filter((item) => !item.module || can(item.module));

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
            <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Screen Options</span>
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${screenOpen ? "rotate-180" : ""}`}
              strokeWidth={1.6}
            />
          </button>
        </div>
      </div>

      {screenOpen && (
        <section className="wp-box wpa-subview-enter" aria-label="Dashboard screen options">
          <div className="wp-box-head flex flex-wrap items-center justify-between gap-2">
            <span>Screen Options — Show on Dashboard</span>
            <div className="flex items-center gap-3 flex-wrap text-xs">
              <button type="button" className="wp-link" onClick={() => applyPreset("executive")}>
                Executive
              </button>
              <button type="button" className="wp-link" onClick={() => applyPreset("operations")}>
                Operations
              </button>
              <button type="button" className="wp-link" onClick={() => applyPreset("minimal")}>
                Minimal
              </button>
              <button type="button" className="wp-link" onClick={() => applyPreset("all")}>
                Show All
              </button>
              <button
                type="button"
                className="wp-link"
                onClick={() => persistConfig(DEFAULT_SCREEN_CONFIG)}
              >
                <RotateCcw className="w-3 h-3 inline mr-1" />
                Reset
              </button>
            </div>
          </div>
          <div className="wp-box-body space-y-4">
            <div className="wp-checks">
              {visibleOptionItems.map((item) => (
                <label key={item.key} className="wp-check cursor-pointer">
                  <input
                    type="checkbox"
                    checked={screenCfg.widgets[item.key]}
                    onChange={() => toggleScreenWidget(item.key)}
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>

            <div className="pt-3 border-t border-[var(--wp-line-soft)] flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="text-[var(--wp-muted)] font-semibold">Columns:</span>
                {([1, 2, 3] as const).map((cols) => (
                  <button
                    key={cols}
                    type="button"
                    onClick={() => persistConfig({ ...screenCfg, columns: cols })}
                    className={`wp-btn !min-h-[28px] !px-2.5 text-xs ${
                      screenCfg.columns === cols ? "wp-btn-primary" : ""
                    }`}
                  >
                    {cols}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[var(--wp-muted)] font-semibold">Items per widget:</span>
                {([3, 5, 8, 10] as const).map((limit) => (
                  <button
                    key={limit}
                    type="button"
                    onClick={() => persistConfig({ ...screenCfg, listLimit: limit })}
                    className={`wp-btn !min-h-[28px] !px-2.5 text-xs ${
                      screenCfg.listLimit === limit ? "wp-btn-primary" : ""
                    }`}
                  >
                    {limit}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-[var(--wp-muted)] font-semibold">Density:</span>
                {(["comfortable", "compact"] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => persistConfig({ ...screenCfg, density: d })}
                    className={`wp-btn !min-h-[28px] !px-2.5 text-xs capitalize ${
                      screenCfg.density === d ? "wp-btn-primary" : ""
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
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

      {screenCfg.widgets.kpiStrip && glance.length > 0 && (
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

      <div
        className={`wp-dash wp-dash-cols-${screenCfg.columns} ${
          screenCfg.density === "compact" ? "is-compact-dash" : ""
        }`}
      >
        {screenCfg.widgets.needsAttention && (
          <Widget title="Needs attention" delay={80}>
            {attention.length === 0 ? (
              <p className="wp-allclear">
                <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.6} />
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
                      <ChevronRight className="w-4 h-4 shrink-0 opacity-50" strokeWidth={1.6} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Widget>
        )}

        {screenCfg.widgets.quickActions && (
          <Widget title="Quick actions">
            <div className="wp-quick">
              {quick.map((q, idx) => (
                <button
                  key={q.label}
                  type="button"
                  className={idx === 0 ? "wp-btn wp-btn-primary" : "wp-btn wp-btn-shader"}
                  onClick={() => go(q.tab, true)}
                >
                  {q.tab === "resources" ? <FileUp className="w-3.5 h-3.5" strokeWidth={1.6} /> : <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />}
                  <span>{q.label}</span>
                </button>
              ))}
            </div>
          </Widget>
        )}

        {screenCfg.widgets.upcomingTournaments && (
          <Widget title="Upcoming tournaments">
            <ul className="wp-list">
              {upcomingEvents.map((ev) => (
                <li key={ev.id} className="wp-feed-row">
                  <div className="wp-feed-main">
                    <button type="button" className="wp-feed-title" onClick={() => go(ev.tab)}>
                      {ev.title}
                    </button>
                    <div className="wp-feed-sub">{ev.date}</div>
                  </div>
                  <span className="wp-status">{ev.badge}</span>
                </li>
              ))}
              {upcomingEvents.length === 0 && <li className="wp-muted">No upcoming tournaments.</li>}
            </ul>
          </Widget>
        )}

        {screenCfg.widgets.recentNotices && can("notices") && (
          <Widget title="Recent notices">
            <ul className="wp-list">
              {cms.notices.slice(0, screenCfg.listLimit).map((n) => (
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

        {screenCfg.widgets.latestRegistrations && can("registrations") && (
          <Widget title="Latest registrations">
            <ul className="wp-list">
              {cms.registrations.slice(0, screenCfg.listLimit).map((r) => (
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

        {screenCfg.widgets.recentInquiries && can("inquiries") && (
          <Widget title="Recent inquiries">
            <ul className="wp-list">
              {(cms.inquiries || []).slice(0, screenCfg.listLimit).map((inq) => (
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

        {screenCfg.widgets.heroSpotlight && can("tournaments") && (
          <Widget title="Hero section photos">
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2">
                {cms.heroMemories.slice(0, 4).map((m) => (
                  <div key={m.id} className="aspect-[3/4] rounded-lg overflow-hidden border border-[var(--wp-line)] bg-slate-900">
                    <img src={m.src} alt={m.alt} className="w-full h-full object-cover" loading="lazy" />
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--wp-muted)] flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>{cms.heroMemories.length} active hero photos</span>
                </span>
                <button type="button" className="wp-link" onClick={() => go("hero")}>
                  Manage Hero
                </button>
              </div>
            </div>
          </Widget>
        )}

        {screenCfg.widgets.teamOnline && can("users") && (
          <Widget title="Active & online admins">
            <div className="space-y-2.5">
              <ul className="wp-list">
                {onlineAdmins.slice(0, screenCfg.listLimit).map((u) => (
                  <li key={u.id} className="wp-feed-row">
                    <div className="wp-feed-main flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      <button type="button" className="wp-feed-title" onClick={() => go("users")}>
                        {u.name}
                      </button>
                    </div>
                    <span className="wp-feed-meta">{u.role}</span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between text-xs pt-1 border-t border-[var(--wp-line-soft)]">
                <span className="text-[var(--wp-muted)] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>{onlineAdmins.length} online · {cms.users.length} total</span>
                </span>
                <button type="button" className="wp-link" onClick={() => go("users")}>
                  Manage Users
                </button>
              </div>
            </div>
          </Widget>
        )}

        {screenCfg.widgets.recentResources && can("resources") && (
          <Widget title="Recent resources">
            <ul className="wp-list">
              {cms.resources.slice(0, screenCfg.listLimit).map((res) => (
                <li key={res.id} className="wp-feed-row">
                  <div className="wp-feed-main">
                    <button type="button" className="wp-feed-title" onClick={() => go("resources")}>
                      {res.title}
                    </button>
                    <div className="wp-feed-sub">{res.category}</div>
                  </div>
                </li>
              ))}
              {cms.resources.length === 0 && <li className="wp-muted">No resources yet.</li>}
            </ul>
          </Widget>
        )}

        {screenCfg.widgets.securitySnapshot && can("users") && (
          <Widget title="Security activity">
            <ul className="wp-list">
              {cms.securityLogs.slice(0, screenCfg.listLimit).map((log) => (
                <li key={log.id} className="wp-feed-row">
                  <div className="wp-feed-main">
                    <button type="button" className="wp-feed-title flex items-center gap-1.5" onClick={() => go("users")}>
                      <Shield className="w-3.5 h-3.5 shrink-0 opacity-70" />
                      <span>{log.event}</span>
                    </button>
                    <div className="wp-feed-sub">{log.targetUser} · {log.ipAddress}</div>
                  </div>
                  <span className={`wp-status ${log.status === "WARNING" || log.status === "BLOCKED" ? "is-pending" : ""}`}>
                    {log.status}
                  </span>
                </li>
              ))}
              {cms.securityLogs.length === 0 && <li className="wp-muted">No security logs yet.</li>}
            </ul>
          </Widget>
        )}

        {screenCfg.widgets.systemHealth && (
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
              <div className="pt-2 border-t border-[var(--wp-line-soft)] flex justify-end">
                <button
                  type="button"
                  onClick={() => cms.syncNow()}
                  className="wp-btn !min-h-[30px] !px-3 text-xs inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sync Now</span>
                </button>
              </div>
            </div>
          </Widget>
        )}
      </div>
    </div>
  );
}
