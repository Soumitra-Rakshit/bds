"use client";

import React from "react";
import Link from "next/link";
import { CheckCircle2, ChevronRight, ExternalLink, FileUp, Plus } from "lucide-react";
import { useCMS } from "@/context/CMSContext";

type Go = (tab: string, create?: boolean) => void;

function Widget({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="wp-box">
      <h2 className="wp-box-head">{title}</h2>
      <div className="wp-box-body">{children}</div>
    </section>
  );
}

export function DashboardHome({ go, canAccess }: { go: Go; canAccess: (m: never) => boolean }) {
  const cms = useCMS();
  const can = (m: string) => (canAccess as unknown as (m: string) => boolean)(m);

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
        <h1 className="wp-h1">Overview</h1>
        <Link href="/" target="_blank" className="wp-btn">
          <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>Visit site</span>
        </Link>
      </div>

      {(cms.syncState === "saving" || cms.syncState === "unauthorized" || cms.syncState === "error") && (
        <div className={`wp-notice ${noticeTone}`} role="status">
          <span className={`wp-sync-dot ${cms.syncState === "saving" ? "is-saving" : ""}`} aria-hidden="true" />
          <span>{sync}</span>
        </div>
      )}

      {glance.length > 0 && (
        <div className="wp-kpi-strip" role="region" aria-label="At a glance">
          {glance.map((g) => (
            <button key={g.tab + g.label} type="button" className="wp-kpi-cell" onClick={() => go(g.tab)}>
              <span className="wp-kpi-num">{g.n}</span>
              <span className="wp-kpi-label">{g.label}</span>
            </button>
          ))}
        </div>
      )}

      <div className="wp-dash">
        <Widget title="Needs attention">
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

        <Widget title="Quick actions">
          <div className="wp-quick">
            {quick.map((q, idx) => (
              <button
                key={q.label}
                type="button"
                className={idx === 0 ? "wp-btn wp-btn-primary" : "wp-btn"}
                onClick={() => go(q.tab, true)}
              >
                {q.tab === "resources" ? <FileUp className="w-3.5 h-3.5" strokeWidth={1.75} /> : <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />}
                <span>{q.label}</span>
              </button>
            ))}
          </div>
        </Widget>

        {can("notices") && (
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

        {can("registrations") && (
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
      </div>
    </div>
  );
}
