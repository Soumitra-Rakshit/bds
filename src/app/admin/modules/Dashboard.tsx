"use client";

import React from "react";
import Link from "next/link";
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
    { n: pendingEvents, text: pendingEvents === 1 ? "event awaiting approval" : "events awaiting approval", tab: "circuit", show: can("circuit") },
    { n: pendingRegs, text: pendingRegs === 1 ? "team registration to verify" : "team registrations to verify", tab: "registrations", show: can("registrations") },
    { n: unread, text: unread === 1 ? "unread inquiry" : "unread inquiries", tab: "inquiries", show: can("inquiries") },
  ].filter((a) => a.show && a.n > 0);

  const glance = [
    { n: cms.tournaments.length, label: cms.tournaments.length === 1 ? "BDS tournament" : "BDS tournaments", tab: "tournaments", show: can("tournaments") },
    { n: cms.circuitTournaments.length - pendingEvents, label: "calendar events", tab: "circuit", show: can("circuit") },
    { n: cms.notices.length, label: cms.notices.length === 1 ? "notice" : "notices", tab: "notices", show: can("notices") },
    { n: cms.resources.length, label: cms.resources.length === 1 ? "resource" : "resources", tab: "resources", show: can("resources") },
    { n: cms.registrations.length, label: "team registrations", tab: "registrations", show: can("registrations") },
  ].filter((g) => g.show);

  const quick = [
    { label: "Add notice", tab: "notices", show: can("notices") },
    { label: "Add tournament", tab: "tournaments", show: can("tournaments") },
    { label: "Add calendar event", tab: "circuit", show: can("circuit") },
    { label: "Upload resource", tab: "resources", show: can("resources") },
  ].filter((q) => q.show);

  const sync =
    cms.syncState === "saving"
      ? "Publishing your latest change…"
      : cms.syncState === "saved"
      ? "All changes are live on the public site."
      : cms.syncState === "unauthorized"
      ? "Your session expired — changes are saved in this browser only. Log out and sign in again to publish."
      : cms.syncState === "error"
      ? "Could not reach the server. Changes are kept in this browser and will publish on your next save."
      : "Connected. Changes you save are published to the public site within seconds.";

  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <h1 className="wp-h1">Dashboard</h1>
        <Link href="/" target="_blank" className="wp-btn">Visit site</Link>
      </div>

      <div className={`wp-notice ${cms.syncState === "unauthorized" || cms.syncState === "error" ? "is-error" : "is-info"}`}>{sync}</div>

      <div className="wp-dash">
        <Widget title="Needs attention">
          {attention.length === 0 ? (
            <p className="wp-muted">Nothing is waiting for you.</p>
          ) : (
            <ul className="wp-list">
              {attention.map((a) => (
                <li key={a.tab}>
                  <button type="button" className="wp-link" onClick={() => go(a.tab)}>
                    <strong>{a.n}</strong> {a.text}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Widget>

        <Widget title="At a glance">
          <ul className="wp-glance">
            {glance.map((g) => (
              <li key={g.tab + g.label}>
                <button type="button" className="wp-link" onClick={() => go(g.tab)}>
                  <strong>{g.n}</strong> {g.label}
                </button>
              </li>
            ))}
          </ul>
        </Widget>

        <Widget title="Quick actions">
          <div className="wp-quick">
            {quick.map((q) => (
              <button key={q.label} type="button" className="wp-btn" onClick={() => go(q.tab, true)}>{q.label}</button>
            ))}
          </div>
        </Widget>

        {can("notices") && (
          <Widget title="Recent notices">
            <ul className="wp-list">
              {cms.notices.slice(0, 5).map((n) => (
                <li key={n.id}>
                  <button type="button" className="wp-link" onClick={() => go("notices")}>{n.title}</button>
                  <span className="wp-muted"> · {n.date}</span>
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
                <li key={r.id || r.reference_code}>
                  <button type="button" className="wp-link" onClick={() => go("registrations")}>{r.team_name}</button>
                  <span className="wp-muted"> · {r.institution} · {r.status}</span>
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
