"use client";

import React, { useMemo, useState } from "react";
import { Trash2, RotateCcw, Clock, Search, CheckCircle2 } from "lucide-react";
import { useCMS, TrashEntry, TrashEntityType } from "@/context/CMSContext";

type Notify = (msg: string) => void;

const ENTITY_LABELS: Record<TrashEntityType, string> = {
  tournament: "BDS Tournament",
  circuit: "External Tournament",
  notice: "Notice",
  resource: "Resource",
  leadership: "Leadership",
  registration: "Pre-Registration",
  inquiry: "Inquiry",
  formField: "Form Field",
  user: "Admin User",
};

const RETENTION_OPTIONS = [
  { value: 7, label: "7 days" },
  { value: 14, label: "14 days" },
  { value: 30, label: "30 days" },
  { value: 60, label: "60 days" },
  { value: 90, label: "90 days" },
];

function getDaysRemaining(deletedAt: number, retentionDays: number): number {
  const expiresAt = deletedAt + Math.max(1, retentionDays) * 86_400_000;
  return Math.max(0, Math.ceil((expiresAt - Date.now()) / 86_400_000));
}

function formatDeletedDate(deletedAt: number): string {
  try {
    return new Date(deletedAt).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "Recently";
  }
}

export function getTrashItemMeta(entry: TrashEntry): { title: string; subtitle: string; typeLabel: string } {
  const it = entry.item || {};
  const typeLabel = ENTITY_LABELS[entry.entityType] || entry.entityType;
  switch (entry.entityType) {
    case "tournament":
      return {
        title: it.title || "Untitled Tournament",
        subtitle: [it.dates, it.city].filter(Boolean).join(" · ") || "BDS Tournament",
        typeLabel,
      };
    case "circuit":
      return {
        title: it.title || "Untitled External Tournament",
        subtitle: [it.organizer, it.dates, it.city].filter(Boolean).join(" · ") || "External Tournament",
        typeLabel,
      };
    case "notice":
      return {
        title: it.title || "Untitled Notice",
        subtitle: [it.category, it.date].filter(Boolean).join(" · ") || "Notice",
        typeLabel,
      };
    case "resource":
      return {
        title: it.title || "Untitled Resource",
        subtitle: [it.category, it.format].filter(Boolean).join(" · ") || "Resource",
        typeLabel,
      };
    case "leadership":
      return {
        title: it.name || "Unnamed Member",
        subtitle: [it.role, it.tenure].filter(Boolean).join(" · ") || "Leadership",
        typeLabel,
      };
    case "registration":
      return {
        title: it.team_name || it.reference_code || "Team Registration",
        subtitle: [it.institution, it.reference_code].filter(Boolean).join(" · ") || "Pre-Registration",
        typeLabel,
      };
    case "inquiry":
      return {
        title: it.subject || it.fullName || "Public Inquiry",
        subtitle: [it.fullName, it.email].filter(Boolean).join(" · ") || "Inquiry",
        typeLabel,
      };
    case "formField":
      return {
        title: it.label || it.name || "Form Field",
        subtitle: [it.type, it.name].filter(Boolean).join(" · ") || "Form Field",
        typeLabel,
      };
    case "user":
      return {
        title: it.name || it.email || "Admin User",
        subtitle: [it.role, it.email].filter(Boolean).join(" · ") || "Admin User",
        typeLabel,
      };
    default:
      return { title: it.title || it.name || "Deleted Item", subtitle: typeLabel, typeLabel };
  }
}

export function TrashSection({
  entityType,
  notify,
  showTypeBadge = false,
}: {
  entityType?: TrashEntityType;
  notify: Notify;
  showTypeBadge?: boolean;
}) {
  const cms = useCMS();
  const [q, setQ] = useState("");

  const items = useMemo(() => {
    const s = q.trim().toLowerCase();
    return cms.trash.filter((entry) => {
      if (entityType && entry.entityType !== entityType) return false;
      if (!s) return true;
      const meta = getTrashItemMeta(entry);
      return (
        meta.title.toLowerCase().includes(s) ||
        meta.subtitle.toLowerCase().includes(s) ||
        meta.typeLabel.toLowerCase().includes(s)
      );
    });
  }, [cms.trash, entityType, q]);

  const handleEmpty = () => {
    if (items.length === 0) return;
    const scopeLabel = entityType ? `${ENTITY_LABELS[entityType]} trash` : "all trash";
    if (confirm(`Permanently delete ${items.length} item(s) from ${scopeLabel}? This cannot be undone.`)) {
      cms.emptyTrash(entityType);
      notify(`Emptied ${scopeLabel}.`);
    }
  };

  return (
    <div className="wpa-subview-enter space-y-4">
      <div className="wp-toolbar" style={{ justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
          <span className="wp-count">
            {items.length} {items.length === 1 ? "item" : "items"} in trash
          </span>
          <label
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              fontSize: "12.5px",
              color: "var(--wp-muted)",
            }}
          >
            <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Auto-delete after:</span>
            <select
              value={cms.trashRetentionDays}
              onChange={(e) => {
                const days = Number(e.target.value);
                cms.setTrashRetentionDays(days);
                notify(`Trash auto-delete period set to ${days} days.`);
              }}
              aria-label="Auto-delete period"
              className="wp-inline-select"
            >
              {RETENTION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", marginLeft: "auto" }}>
          <input
            type="search"
            placeholder="Search trash..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ maxWidth: "220px" }}
          />
          {items.length > 0 && (
            <button type="button" className="wp-btn wp-danger" onClick={handleEmpty}>
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{entityType ? "Empty Trash" : "Empty All Trash"}</span>
            </button>
          )}
        </div>
      </div>

      <table className="wp-table">
        <thead>
          <tr>
            <th>Item</th>
            {showTypeBadge && <th>Type</th>}
            <th>Deleted</th>
            <th>Auto-Delete</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {items.map((entry) => {
            const meta = getTrashItemMeta(entry);
            const daysLeft = getDaysRemaining(entry.deletedAt, cms.trashRetentionDays);
            return (
              <tr key={entry.id}>
                <td data-label="Item">
                  <div style={{ fontWeight: 600, color: "var(--wp-text)" }}>{meta.title}</div>
                  <div style={{ fontSize: "12px", color: "var(--wp-muted)" }}>{meta.subtitle}</div>
                </td>
                {showTypeBadge && (
                  <td data-label="Type">
                    <span className="wp-tag" style={{ marginLeft: 0 }}>
                      {meta.typeLabel}
                    </span>
                  </td>
                )}
                <td data-label="Deleted">
                  <div>{formatDeletedDate(entry.deletedAt)}</div>
                  {entry.deletedBy && (
                    <div style={{ fontSize: "11.5px", color: "var(--wp-muted)" }}>by {entry.deletedBy}</div>
                  )}
                </td>
                <td data-label="Auto-Delete">
                  <span className={`wp-status ${daysLeft <= 3 ? "is-pending" : ""}`}>
                    {daysLeft === 0 ? "Expires today" : `In ${daysLeft}d`}
                  </span>
                </td>
                <td data-label="Actions">
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    <button
                      type="button"
                      className="wp-btn"
                      style={{ minHeight: "30px", padding: "0 10px", fontSize: "12px" }}
                      onClick={async () => {
                        await cms.restoreFromTrash(entry.id);
                        notify(`Restored “${meta.title}”.`);
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Restore</span>
                    </button>
                    <button
                      type="button"
                      className="wp-btn wp-danger"
                      style={{ minHeight: "30px", padding: "0 10px", fontSize: "12px" }}
                      onClick={() => {
                        if (confirm(`Permanently delete “${meta.title}”? This cannot be undone.`)) {
                          cms.permanentlyDeleteFromTrash(entry.id);
                          notify("Permanently deleted.");
                        }
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Delete Forever</span>
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
          {items.length === 0 && (
            <tr>
              <td colSpan={showTypeBadge ? 5 : 4} className="wp-empty">
                <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <CheckCircle2 className="w-4 h-4" strokeWidth={1.75} />
                  <span>{q ? "No trashed items match your search." : "Trash is empty."}</span>
                </div>
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function GlobalTrashManager({ notify }: { notify: Notify }) {
  const cms = useCMS();
  const [filter, setFilter] = useState<TrashEntityType | "all">("all");

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: cms.trash.length };
    cms.trash.forEach((t) => {
      map[t.entityType] = (map[t.entityType] || 0) + 1;
    });
    return map;
  }, [cms.trash]);

  const filterTabs: { id: TrashEntityType | "all"; label: string }[] = [
    { id: "all", label: "All" },
    { id: "tournament", label: "BDS Tournaments" },
    { id: "circuit", label: "External Tournaments" },
    { id: "notice", label: "Notices" },
    { id: "resource", label: "Resources" },
    { id: "leadership", label: "Leadership" },
    { id: "registration", label: "Pre-Registrations" },
    { id: "inquiry", label: "Inquiries" },
    { id: "formField", label: "Form Fields" },
    { id: "user", label: "Users" },
  ];

  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <div>
          <h1 className="wp-h1">Trash &amp; Recovery</h1>
          <p className="wp-subtitle">
            Restore deleted items or configure automatic permanent deletion after {cms.trashRetentionDays} days.
          </p>
        </div>
      </div>

      <ul className="wp-views">
        {filterTabs
          .filter((t) => t.id === "all" || (counts[t.id] || 0) > 0)
          .map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className={filter === t.id ? "is-current" : ""}
                onClick={() => setFilter(t.id)}
              >
                {t.label} <span className="wp-views-count">({counts[t.id] || 0})</span>
              </button>
            </li>
          ))}
      </ul>

      <TrashSection
        key={filter}
        entityType={filter === "all" ? undefined : filter}
        notify={notify}
        showTypeBadge={filter === "all"}
      />
    </div>
  );
}
