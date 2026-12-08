"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, History, ChevronRight, Database, GitCommitHorizontal, Shield, UserCheck } from "lucide-react";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import { MODULE_METADATA, useCMS } from "@/context/CMSContext";
import { secureFetch } from "@/lib/securityClient";
import { AdminExpandableSearch } from "../components/AdminPolish";

export interface AuditHistoryEntry {
  id: string;
  timestamp: number;
  actorId: string;
  actorName: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  module: string;
  summary: string;
  targetId?: string;
  ipAddress: string;
}

export function AuditHistoryManager({ notify }: { notify: (msg: string) => void }) {
  const cms = useCMS();
  const notifyRef = useRef(notify);
  notifyRef.current = notify;
  const [entries, setEntries] = useState<AuditHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [actorFilter, setActorFilter] = useState("all");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const loadHistory = useCallback(async (showToast = false) => {
    setLoading(true);
    setError("");
    try {
      const res = await secureFetch("/api/audit-history?limit=1000");
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "Could not load change history. Try refreshing.");
        return;
      }
      setEntries(Array.isArray(data.entries) ? data.entries : []);
      if (showToast) notifyRef.current("Change history synced.");
    } catch {
      setError("Could not connect to the backend server. Ensure the Rust API is running and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory(false);
  }, [loadHistory]);

  const actors = useMemo(() => {
    const map = new Map<string, string>();
    cms.users.forEach((u) => {
      if (u.email) map.set(u.email, `${u.name} (${u.email})`);
    });
    entries.forEach((e) => {
      if (e.actorEmail) map.set(e.actorEmail, `${e.actorName} (${e.actorEmail})`);
    });
    return Array.from(map.entries());
  }, [cms.users, entries]);

  const modules = useMemo(() => {
    const set = new Set<string>(MODULE_METADATA.map((m) => m.label));
    entries.forEach((e) => {
      if (e.module) set.add(e.module);
    });
    return Array.from(set).sort();
  }, [entries]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    return entries.filter((e) => {
      if (actorFilter !== "all" && e.actorEmail !== actorFilter) return false;
      if (moduleFilter !== "all" && e.module !== moduleFilter) return false;
      if (!s) return true;
      return (
        e.actorName.toLowerCase().includes(s) ||
        e.actorEmail.toLowerCase().includes(s) ||
        e.action.toLowerCase().includes(s) ||
        e.module.toLowerCase().includes(s) ||
        e.summary.toLowerCase().includes(s) ||
        (e.targetId && e.targetId.toLowerCase().includes(s))
      );
    });
  }, [entries, q, actorFilter, moduleFilter]);

  const getAvatarForActor = (email: string, id: string) => {
    const match = cms.users.find((u) => u.id === id || u.email.toLowerCase() === email.toLowerCase());
    return match?.avatarUrl;
  };

  const actionTone = (action: string) => {
    switch (action) {
      case "LOGIN":
      case "RESTORE":
        return "is-ok";
      case "TRASH":
      case "DELETE":
        return "is-danger";
      case "STATUS":
      case "CONFIG":
        return "is-pending";
      default:
        return "";
    }
  };

  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <div>
          <LiquidInkHeading
            as="h1"
            text="Change History"
            segments={["Change", "History"]}
            className="wp-h1"
            delayMs={40}
            staggerMs={110}
          />
          <p className="wp-subtitle">
            Click any entry to inspect its step-by-step data flow, origin IP, and recorded change.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            className="wp-btn wp-btn-shader"
            onClick={() => loadHistory(true)}
            disabled={loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "wpa-spin" : ""}`} strokeWidth={1.8} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="wp-notice is-error" role="alert">
          <History className="w-4 h-4 shrink-0" strokeWidth={1.8} />
          <span>{error}</span>
        </div>
      )}

      <div className="wp-toolbar">
        <select
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
          aria-label="Filter by administrator"
        >
          <option value="all">All Administrators</option>
          {actors.map(([email, label]) => (
            <option key={email} value={email}>
              {label}
            </option>
          ))}
        </select>

        <select
          value={moduleFilter}
          onChange={(e) => setModuleFilter(e.target.value)}
          aria-label="Filter by module"
        >
          <option value="all">All Modules</option>
          {modules.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <span className="wp-count">
          {filtered.length} {filtered.length === 1 ? "entry" : "entries"}
        </span>

        <AdminExpandableSearch
          ariaLabel="Filter change history"
          value={q}
          onChange={setQ}
          options={filtered.map((e) => ({
            id: e.id,
            title: e.summary,
            meta: `${e.actorName} · ${e.module}`,
          }))}
        />
      </div>

      <table className="wp-table">
        <thead>
          <tr>
            <th>User</th>
            <th>Action</th>
            <th>Module</th>
            <th>Details</th>
            <th>Timestamp &amp; IP</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((entry) => {
            const avatar = getAvatarForActor(entry.actorEmail, entry.actorId);
            const initials = (entry.actorName || "A")
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() || "")
              .join("");
            const isExpanded = expandedId === entry.id;
            const formattedTime = new Date(entry.timestamp).toLocaleString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            });

            return (
              <React.Fragment key={entry.id}>
                <tr
                  onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                  style={{ cursor: "pointer" }}
                  className={isExpanded ? "bg-[var(--wp-blue-soft)]" : ""}
                >
                  <td data-label="User">
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <ChevronRight
                        className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 text-[var(--wp-muted)] ${
                          isExpanded ? "rotate-90 text-[var(--wp-blue)]" : ""
                        }`}
                      />
                      {avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatar}
                          alt={entry.actorName}
                          style={{
                            width: "30px",
                            height: "30px",
                            borderRadius: "9999px",
                            objectFit: "cover",
                            border: "1px solid var(--wp-line)",
                            flexShrink: 0,
                          }}
                        />
                      ) : (
                        <div className="wpa-avatar" style={{ width: "30px", height: "30px" }}>
                          {initials || "A"}
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, color: "var(--wp-text)" }}>{entry.actorName}</div>
                        <div style={{ fontSize: "11.5px", color: "var(--wp-muted)" }}>
                          {entry.actorRole} · {entry.actorEmail}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td data-label="Action">
                    <span className={`wp-status ${actionTone(entry.action)}`}>{entry.action}</span>
                  </td>
                  <td data-label="Module">
                    <span className="wp-tag" style={{ marginLeft: 0 }}>
                      {entry.module}
                    </span>
                  </td>
                  <td data-label="Details">
                    <div style={{ color: "var(--wp-text)" }}>{entry.summary}</div>
                    {entry.targetId && (
                      <div style={{ fontSize: "11px", color: "var(--wp-muted)", marginTop: "2px" }}>
                        Ref: {entry.targetId}
                      </div>
                    )}
                  </td>
                  <td data-label="Timestamp">
                    <div style={{ fontVariantNumeric: "tabular-nums" }}>{formattedTime}</div>
                    <div style={{ fontSize: "11px", color: "var(--wp-muted)", fontVariantNumeric: "tabular-nums" }}>
                      IP: {entry.ipAddress}
                    </div>
                  </td>
                </tr>

                {isExpanded && (
                  <tr>
                    <td colSpan={5} style={{ padding: "14px 16px", background: "var(--wp-surface)" }}>
                      <div className="wpa-dfd-flow" role="region" aria-label="Change data flow">
                        {/* Node 1: Actor & Origin IP */}
                        <div className="wpa-dfd-node" style={{ animationDelay: "0ms" }}>
                          <div className="wpa-dfd-badge">
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>1. Initiator</span>
                          </div>
                          <div className="wpa-dfd-title">{entry.actorName}</div>
                          <div className="wpa-dfd-meta">{entry.actorRole}</div>
                          <div className="wpa-dfd-code">IP: {entry.ipAddress}</div>
                        </div>

                        <div className="wpa-dfd-wire" aria-hidden="true">
                          <span className="wpa-dfd-pulse" />
                        </div>

                        {/* Node 2: Action & Target Module */}
                        <div className="wpa-dfd-node" style={{ animationDelay: "90ms" }}>
                          <div className="wpa-dfd-badge">
                            <Shield className="w-3.5 h-3.5" />
                            <span>2. Operation</span>
                          </div>
                          <div className="wpa-dfd-title">{entry.action}</div>
                          <div className="wpa-dfd-meta">Module: {entry.module}</div>
                          {entry.targetId && <div className="wpa-dfd-code">Ref: {entry.targetId}</div>}
                        </div>

                        <div className="wpa-dfd-wire" aria-hidden="true">
                          <span className="wpa-dfd-pulse" style={{ animationDelay: "280ms" }} />
                        </div>

                        {/* Node 3: Change Payload */}
                        <div className="wpa-dfd-node is-wide" style={{ animationDelay: "180ms" }}>
                          <div className="wpa-dfd-badge">
                            <GitCommitHorizontal className="w-3.5 h-3.5" />
                            <span>3. Recorded Change</span>
                          </div>
                          <div className="wpa-dfd-summary">{entry.summary}</div>
                        </div>

                        <div className="wpa-dfd-wire" aria-hidden="true">
                          <span className="wpa-dfd-pulse" style={{ animationDelay: "560ms" }} />
                        </div>

                        {/* Node 4: Database Ledger */}
                        <div className="wpa-dfd-node" style={{ animationDelay: "270ms" }}>
                          <div className="wpa-dfd-badge">
                            <Database className="w-3.5 h-3.5" />
                            <span>4. Persisted</span>
                          </div>
                          <div className="wpa-dfd-title">{formattedTime}</div>
                          <div className="wpa-dfd-code">{entry.id}</div>
                        </div>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
          {!loading && filtered.length === 0 && (
            <tr>
              <td colSpan={5} className="wp-empty">
                <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <History className="w-4 h-4" strokeWidth={1.75} />
                  <span>
                    {q || actorFilter !== "all" || moduleFilter !== "all"
                      ? "No records match your filters."
                      : "No recorded changes yet."}
                  </span>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
