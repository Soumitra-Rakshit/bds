"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, RefreshCw, History, ChevronRight, RotateCcw } from "lucide-react";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import { MODULE_METADATA, useCMS } from "@/context/CMSContext";
import { notifyServiceWorkerInvalidateCms } from "@/lib/frontendCache";
import { secureFetch } from "@/lib/securityClient";
import { AdminExpandableSearch, AdminSelect } from "../components/AdminPolish";

export interface AuditFieldDiff {
  item: string;
  field: string;
  kind: "added" | "updated" | "removed";
  before?: string;
  after?: string;
}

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
  changes?: AuditFieldDiff[];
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
  const [confirmRevertEntry, setConfirmRevertEntry] = useState<AuditHistoryEntry | null>(null);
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
      notifyServiceWorkerInvalidateCms();
      void fetch("/api/revalidate", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      }).catch(() => {});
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
            30-day ledger. Click any content update to inspect exact field changes, or revert directly.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            className="wp-btn wp-btn-shader"
            onClick={() => loadHistory(true)}
            disabled={loading}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "wpa-spin" : ""}`} strokeWidth={1.6} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="wp-notice is-error" role="alert">
          <AlertCircle className="w-4 h-4 shrink-0" strokeWidth={1.6} />
          <span>{error}</span>
        </div>
      )}

      <div className="p-3 sm:p-4 rounded-2xl border border-[var(--wp-line)] bg-[var(--wp-card)] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:items-center gap-2.5 flex-1 min-w-0">
          <AdminSelect
            ariaLabel="Filter by administrator"
            value={actorFilter}
            onChange={setActorFilter}
            className="w-full md:w-auto md:min-w-[180px]"
            options={[
              { value: "all", label: "All Administrators" },
              ...actors.map(([email, label]) => ({ value: email, label })),
            ]}
          />

          <AdminSelect
            ariaLabel="Filter by module"
            value={moduleFilter}
            onChange={setModuleFilter}
            className="w-full md:w-auto md:min-w-[160px]"
            options={[
              { value: "all", label: "All Modules" },
              ...modules.map((m) => ({ value: m, label: m })),
            ]}
          />
        </div>

        <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
          <span className="wp-count">
            {filtered.length} {filtered.length === 1 ? "entry" : "entries"} · Last 30 days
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
      </div>

      <table className="wp-table">
        <thead>
          <tr>
            <th>User</th>
            <th>Action</th>
            <th>Module</th>
            <th>Details</th>
            <th>Timestamp &amp; IP</th>
            <th aria-label="Actions" />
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
            const hasDiffs = Array.isArray(entry.changes) && entry.changes.length > 0;
            const isExpanded = hasDiffs && expandedId === entry.id;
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
                  onClick={() => {
                    if (hasDiffs) setExpandedId(isExpanded ? null : entry.id);
                  }}
                  style={{ cursor: hasDiffs ? "pointer" : "default" }}
                  className={isExpanded ? "bg-[var(--wp-blue-soft)]" : ""}
                >
                  <td data-label="User">
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      {hasDiffs && (
                        <ChevronRight
                          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 text-[var(--wp-muted)] ${
                            isExpanded ? "rotate-90 text-[var(--wp-blue)]" : ""
                          }`}
                        />
                      )}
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
                  <td className="empty:hidden">
                    {isSuperAdmin && entry.canRevert ? (
                      <button
                        type="button"
                        className="wp-btn wp-btn-primary !py-1.5 !px-3 text-xs"
                        disabled={revertingId === entry.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmRevertEntry(entry);
                        }}
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${revertingId === entry.id ? "animate-spin" : ""}`} />
                        <span>{revertingId === entry.id ? "Reverting..." : "Revert"}</span>
                      </button>
                    ) : entry.reverted ? (
                      <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400 px-2.5 py-1 rounded-full bg-amber-500/15">
                        Reverted
                      </span>
                    ) : null}
                  </td>
                </tr>

                {isExpanded && entry.changes && entry.changes.length > 0 && (
                  <tr>
                    <td colSpan={6} style={{ padding: "12px 16px", background: "var(--wp-surface)" }}>
                      <div className="space-y-2">
                        {entry.changes.map((diff, idx) => (
                          <div
                            key={`${diff.item}-${diff.field}-${idx}`}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 p-2.5 rounded-xl border border-[var(--wp-line)] bg-[var(--wp-card)] text-xs"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${
                                  diff.kind === "added"
                                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                    : diff.kind === "removed"
                                    ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                                    : "bg-blue-500/15 text-blue-600 dark:text-blue-400"
                                }`}
                              >
                                {diff.kind}
                              </span>
                              <span className="font-semibold text-[var(--wp-text)] truncate">{diff.item}</span>
                              <span className="text-[var(--wp-muted)] shrink-0">· {diff.field}</span>
                            </div>

                            <div className="flex items-center gap-2 font-mono text-[11px] text-[var(--wp-text-2)] flex-wrap">
                              {diff.before && (
                                <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-600 dark:text-rose-300 line-through">
                                  {diff.before}
                                </span>
                              )}
                              {diff.before && diff.after && <span className="text-[var(--wp-muted)]">→</span>}
                              {diff.after && (
                                <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-300">
                                  {diff.after}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
          {!loading && filtered.length === 0 && (
            <tr>
              <td colSpan={6} className="wp-empty">
                <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <History className="w-4 h-4" strokeWidth={1.6} />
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

      {/* Revert Confirmation Dialog (Portaled to #bds-admin-portal so it centers in viewport & blurs full screen) */}
      {confirmRevertEntry &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Confirm revert change"
          >
            <div
              className="wpa-modal-backdrop backdrop-blur-xl bg-slate-900/35 dark:bg-black/55"
              onClick={() => {
                if (!revertingId) setConfirmRevertEntry(null);
              }}
            />
            <div className="relative z-10 w-full max-w-sm rounded-2xl bg-[var(--wp-card-solid)] border border-[var(--wp-line)] p-6 shadow-2xl wpa-subview-enter text-center">
              <div className="mx-auto mb-4 w-12 h-12 rounded-full bg-amber-500/15 flex items-center justify-center">
                <RotateCcw className="w-5 h-5 text-amber-500" />
              </div>
              <h3 className="text-base font-bold text-[var(--wp-text)] mb-1.5">
                Revert this change?
              </h3>
              <p className="text-xs text-[var(--wp-muted)] mb-5 leading-relaxed">
                This will restore <strong className="text-[var(--wp-text)]">{confirmRevertEntry.module}</strong> to its state before:{" "}
                <span className="italic">{confirmRevertEntry.summary}</span>.
              </p>
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={Boolean(revertingId)}
                  onClick={() => setConfirmRevertEntry(null)}
                  className="wp-btn wp-btn-shader min-w-[90px]"
                >
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(revertingId)}
                  onClick={async () => {
                    const target = confirmRevertEntry;
                    setConfirmRevertEntry(null);
                    await handleRevert(target);
                  }}
                  className="wp-btn min-w-[90px] !bg-amber-600 hover:!bg-amber-500 !text-white !border-amber-700"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Revert</span>
                </button>
              </div>
            </div>
          </div>,
          document.getElementById("bds-admin-portal") || document.body
        )}
    </div>
  );
}
