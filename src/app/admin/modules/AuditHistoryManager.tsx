"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RefreshCw, History, ChevronRight, RotateCcw } from "lucide-react";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import { MODULE_METADATA, useCMS } from "@/context/CMSContext";
import { secureFetch } from "@/lib/securityClient";
import { AdminExpandableSearch, AdminSelect } from "../components/AdminPolish";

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
  canRevert?: boolean;
  reverted?: boolean;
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
  const [revertingId, setRevertingId] = useState<string | null>(null);
  const isSuperAdmin = cms.currentUser?.role === "Super Admin";

  const handleRevert = async (entry: AuditHistoryEntry) => {
    if (!isSuperAdmin || !entry.canRevert || revertingId) return;
    setRevertingId(entry.id);
    try {
      const res = await secureFetch(`/api/audit-history/${encodeURIComponent(entry.id)}/revert`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        notifyRef.current(data.error || "Could not revert this change.");
        return;
      }
      cms.syncNow();
      notifyRef.current(data.message || "Change reverted and synced to cloud.");
      await loadHistory(false);
    } catch {
      notifyRef.current("Could not reach server to revert change.");
    } finally {
      setRevertingId(null);
    }
  };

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
        <AdminSelect
          ariaLabel="Filter by administrator"
          value={actorFilter}
          onChange={setActorFilter}
          options={[
            { value: "all", label: "All Administrators" },
            ...actors.map(([email, label]) => ({ value: email, label })),
          ]}
        />

        <AdminSelect
          ariaLabel="Filter by module"
          value={moduleFilter}
          onChange={setModuleFilter}
          options={[
            { value: "all", label: "All Modules" },
            ...modules.map((m) => ({ value: m, label: m })),
          ]}
        />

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
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1 text-xs">
                          <div>
                            <div className="text-[11px] uppercase font-bold text-[var(--wp-muted)]">Operation</div>
                            <div className="font-semibold text-[var(--wp-text)] mt-0.5">
                              {entry.action} · {entry.module}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] uppercase font-bold text-[var(--wp-muted)]">Performed By</div>
                            <div className="font-semibold text-[var(--wp-text)] mt-0.5">
                              {entry.actorName} ({entry.actorRole})
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] uppercase font-bold text-[var(--wp-muted)]">Origin IP &amp; Time</div>
                            <div className="font-mono text-[var(--wp-text)] mt-0.5">
                              {entry.ipAddress} · {formattedTime}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] uppercase font-bold text-[var(--wp-muted)]">Summary</div>
                            <div className="text-[var(--wp-text)] mt-0.5">{entry.summary}</div>
                          </div>
                        </div>

                        {isSuperAdmin && (
                          <div className="shrink-0 flex items-center gap-2">
                            {entry.canRevert ? (
                              <button
                                type="button"
                                className="wp-btn wp-btn-primary"
                                disabled={revertingId === entry.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleRevert(entry);
                                }}
                              >
                                <RotateCcw className={`w-3.5 h-3.5 ${revertingId === entry.id ? "animate-spin" : ""}`} />
                                <span>{revertingId === entry.id ? "Reverting..." : "Revert Change"}</span>
                              </button>
                            ) : entry.reverted ? (
                              <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 px-2.5 py-1 rounded-full bg-amber-500/10">
                                Reverted
                              </span>
                            ) : null}
                          </div>
                        )}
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
