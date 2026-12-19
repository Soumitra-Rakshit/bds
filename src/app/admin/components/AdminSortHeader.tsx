"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Check } from "lucide-react";

export type SortDirection = "asc" | "desc";

export interface SortState {
  key: string;
  dir: SortDirection;
}

export interface AdminSortHeaderProps {
  label: string;
  sortKey: string;
  sort: SortState | null;
  onChange: (next: SortState | null) => void;
  isDate?: boolean;
  align?: "left" | "right";
}

export default function AdminSortHeader({
  label,
  sortKey,
  sort,
  onChange,
  isDate = false,
  align = "left",
}: AdminSortHeaderProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const isActive = sort?.key === sortKey;
  const activeDir = isActive ? sort.dir : null;

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const ascLabel = isDate ? "Oldest first" : "Ascending (A–Z)";
  const descLabel = isDate ? "Newest first" : "Descending (Z–A)";

  return (
    <th className="select-none">
      <div
        ref={rootRef}
        className={`relative inline-flex items-center gap-1.5 ${
          align === "right" ? "justify-end w-full" : ""
        }`}
      >
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-haspopup="menu"
          aria-expanded={open}
          className="inline-flex items-center gap-1.5 uppercase tracking-wider font-inherit text-inherit cursor-pointer group hover:text-[var(--wp-text)] transition-colors"
          style={isActive ? { color: "var(--wp-accent-2)" } : undefined}
        >
          <span>{label}</span>
          <span
            className={`inline-flex items-center justify-center w-4 h-4 rounded transition-colors ${
              isActive
                ? "text-[#4374DA] bg-[#4374DA]/15"
                : "opacity-55 group-hover:opacity-100"
            }`}
          >
            {activeDir === "asc" ? (
              <ArrowUp className="w-3 h-3" strokeWidth={2.4} />
            ) : activeDir === "desc" ? (
              <ArrowDown className="w-3 h-3" strokeWidth={2.4} />
            ) : (
              <ArrowUpDown className="w-3 h-3" strokeWidth={2} />
            )}
          </span>
        </button>

        {open && (
          <div
            role="menu"
            className={`absolute top-full mt-2 z-50 min-w-[168px] rounded-xl border p-1 backdrop-blur-xl normal-case tracking-normal font-medium text-xs ${
              align === "right" ? "right-0" : "left-0"
            }`}
            style={{
              background: "var(--wp-card-solid)",
              borderColor: "var(--wp-line-strong)",
              boxShadow: "var(--wp-shadow-modal)",
              color: "var(--wp-text)",
            }}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onChange({ key: sortKey, dir: "asc" });
                setOpen(false);
              }}
              className="w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left transition cursor-pointer hover:bg-[#4374DA]/15"
            >
              <span className="inline-flex items-center gap-2">
                <ArrowUp className="w-3.5 h-3.5 text-[#4374DA]" />
                <span>{ascLabel}</span>
              </span>
              {activeDir === "asc" && <Check className="w-3.5 h-3.5 text-[#4374DA]" />}
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                onChange({ key: sortKey, dir: "desc" });
                setOpen(false);
              }}
              className="w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left transition cursor-pointer hover:bg-[#4374DA]/15"
            >
              <span className="inline-flex items-center gap-2">
                <ArrowDown className="w-3.5 h-3.5 text-[#4374DA]" />
                <span>{descLabel}</span>
              </span>
              {activeDir === "desc" && <Check className="w-3.5 h-3.5 text-[#4374DA]" />}
            </button>

            {isActive && (
              <>
                <div className="my-1 border-t" style={{ borderColor: "var(--wp-line)" }} />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onChange(null);
                    setOpen(false);
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg text-left transition cursor-pointer hover:bg-slate-500/10"
                  style={{ color: "var(--wp-muted)" }}
                >
                  Reset order
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </th>
  );
}

export function sortItemsByState<T>(
  items: T[],
  sort: SortState | null,
  getters: Record<string, (item: T) => string | number>
): T[] {
  if (!sort) return items;
  const getter = getters[sort.key];
  if (!getter) return items;
  const factor = sort.dir === "asc" ? 1 : -1;
  return [...items].sort((a, b) => {
    const va = getter(a);
    const vb = getter(b);
    if (typeof va === "number" && typeof vb === "number") {
      return (va - vb) * factor;
    }
    return String(va ?? "").localeCompare(String(vb ?? ""), undefined, {
      numeric: true,
      sensitivity: "base",
    }) * factor;
  });
}
