"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseIso(iso?: string): { y: number; m: number; d: number } | null {
  if (!iso) return null;
  const match = iso.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
}

function toIso(y: number, m: number, d: number): string {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function formatDisplayDMY(iso?: string): string {
  const p = parseIso(iso);
  if (!p) return "";
  return `${String(p.d).padStart(2, "0")}/${String(p.m).padStart(2, "0")}/${p.y}`;
}

export interface AdminDatePickerProps {
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  placeholder?: string;
  ariaLabel?: string;
  clearable?: boolean;
}

export default function AdminDatePicker({
  value,
  onChange,
  min,
  placeholder = "DD/MM/YYYY",
  ariaLabel = "Select date",
  clearable = false,
}: AdminDatePickerProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const selected = useMemo(() => parseIso(value), [value]);
  const minParsed = useMemo(() => parseIso(min), [min]);

  const now = new Date();
  const todayIso = toIso(now.getFullYear(), now.getMonth() + 1, now.getDate());

  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [viewYear, setViewYear] = useState(selected?.y ?? now.getFullYear());
  const [viewMonth, setViewMonth] = useState(selected?.m ?? now.getMonth() + 1); // 1-12
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const gap = 8;
    const desiredW = Math.min(296, vw - margin * 2);
    const estH = 348;

    // Clamp horizontally within viewport
    let left = rect.left;
    if (left + desiredW > vw - margin) {
      left = vw - margin - desiredW;
    }
    if (left < margin) {
      left = margin;
    }

    // Prefer opening below; flip above if not enough space below and more room above
    const spaceBelow = vh - rect.bottom - margin - gap;
    const spaceAbove = rect.top - margin - gap;
    let top = rect.bottom + gap;
    let maxHeight = Math.max(220, spaceBelow);

    if (spaceBelow < estH && spaceAbove > spaceBelow) {
      const actualH = Math.min(estH, spaceAbove);
      top = Math.max(margin, rect.top - gap - actualH);
      maxHeight = Math.max(220, spaceAbove);
    }

    setPos({ top, left, width: desiredW, maxHeight });
  }, []);

  useEffect(() => {
    if (open && selected) {
      setViewYear(selected.y);
      setViewMonth(selected.m);
    }
  }, [open, selected]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        popoverRef.current &&
        !popoverRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onReposition = () => updatePosition();

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, updatePosition]);

  const days = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth - 1, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth - 1, 0).getDate();

    const cells: Array<{
      iso: string;
      day: number;
      inMonth: boolean;
      disabled: boolean;
    }> = [];

    const minIso = minParsed ? toIso(minParsed.y, minParsed.m, minParsed.d) : "";

    for (let i = firstDay - 1; i >= 0; i--) {
      const d = prevMonthDays - i;
      const m = viewMonth === 1 ? 12 : viewMonth - 1;
      const y = viewMonth === 1 ? viewYear - 1 : viewYear;
      const iso = toIso(y, m, d);
      cells.push({ iso, day: d, inMonth: false, disabled: Boolean(minIso && iso < minIso) });
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = toIso(viewYear, viewMonth, d);
      cells.push({ iso, day: d, inMonth: true, disabled: Boolean(minIso && iso < minIso) });
    }

    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      const m = viewMonth === 12 ? 1 : viewMonth + 1;
      const y = viewMonth === 12 ? viewYear + 1 : viewYear;
      const iso = toIso(y, m, d);
      cells.push({ iso, day: d, inMonth: false, disabled: Boolean(minIso && iso < minIso) });
    }

    return cells;
  }, [viewYear, viewMonth, minParsed]);

  const goPrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const selectDate = (iso: string) => {
    onChange(iso);
    setOpen(false);
  };

  const display = formatDisplayDMY(value);

  return (
    <div className="relative w-full">
      <button
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="w-full h-10 px-3.5 rounded-xl flex items-center justify-between gap-2 text-sm font-medium transition-all duration-150 cursor-pointer border"
        style={{
          background: "var(--wp-surface)",
          borderColor: open ? "var(--wp-accent-2)" : "var(--wp-line-strong)",
          color: display ? "var(--wp-text)" : "var(--wp-muted)",
          boxShadow: open ? "0 0 0 3px var(--wp-ring)" : "none",
        }}
      >
        <span className="tabular-nums tracking-tight">{display || placeholder}</span>
        <CalendarIcon
          className="w-4 h-4 shrink-0 transition-colors"
          style={{ color: open ? "var(--wp-accent-2)" : "var(--wp-muted)" }}
        />
      </button>

      {mounted &&
        open &&
        pos &&
        createPortal(
          <div className="wpa" style={{ position: "static" }}>
            <div
              ref={popoverRef}
              role="dialog"
              aria-label="Date picker"
              className="fixed z-[9999] rounded-2xl border p-3.5 backdrop-blur-xl overflow-y-auto animate-[smoothPageFadeIn_160ms_ease-out]"
              style={{
                top: `${pos.top}px`,
                left: `${pos.left}px`,
                width: `${pos.width}px`,
                maxHeight: `${pos.maxHeight}px`,
                background: "var(--wp-card-solid)",
                borderColor: "var(--wp-line-strong)",
                boxShadow: "var(--wp-shadow-modal)",
              }}
            >
              {/* Header: Month / Year + Nav */}
              <div className="flex items-center justify-between gap-2 mb-3">
                <button
                  type="button"
                  onClick={goPrevMonth}
                  aria-label="Previous month"
                  className="w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer hover:bg-[#4374DA]/15 shrink-0"
                  style={{ color: "var(--wp-text-2)" }}
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                <div
                  className="flex items-center gap-1.5 text-sm font-bold truncate"
                  style={{ color: "var(--wp-text)" }}
                >
                  <span>{MONTHS[viewMonth - 1]}</span>
                  <span className="tabular-nums opacity-80">{viewYear}</span>
                </div>

                <button
                  type="button"
                  onClick={goNextMonth}
                  aria-label="Next month"
                  className="w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer hover:bg-[#4374DA]/15 shrink-0"
                  style={{ color: "var(--wp-text-2)" }}
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Weekday Labels */}
              <div className="grid grid-cols-7 gap-1 mb-1">
                {WEEKDAYS.map((w) => (
                  <div
                    key={w}
                    className="text-center text-[10.5px] font-bold uppercase tracking-wider py-1 select-none"
                    style={{ color: "var(--wp-muted)" }}
                  >
                    {w}
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-1">
                {days.map((cell) => {
                  const isSelected = cell.iso === value;
                  const isToday = cell.iso === todayIso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={cell.disabled}
                      onClick={() => selectDate(cell.iso)}
                      className={`h-8 w-full rounded-lg text-xs tabular-nums font-semibold transition-all duration-150 ${
                        cell.disabled
                          ? "opacity-25 cursor-not-allowed"
                          : isSelected
                          ? "bg-gradient-to-br from-[#4374DA] to-[#293581] text-white shadow-sm cursor-pointer"
                          : cell.inMonth
                          ? "hover:bg-[#4374DA]/15 cursor-pointer"
                          : "opacity-35 hover:opacity-75 hover:bg-[#4374DA]/10 cursor-pointer"
                      }`}
                      style={
                        isSelected
                          ? undefined
                          : {
                              color: "var(--wp-text)",
                              boxShadow: isToday
                                ? "inset 0 0 0 1.5px var(--wp-accent-2)"
                                : undefined,
                            }
                      }
                    >
                      {cell.day}
                    </button>
                  );
                })}
              </div>

              {/* Footer: Today / Clear */}
              <div
                className="mt-3 pt-2.5 flex items-center justify-between gap-2 border-t text-xs font-semibold"
                style={{ borderColor: "var(--wp-line)" }}
              >
                <button
                  type="button"
                  onClick={() => selectDate(todayIso)}
                  className="px-2.5 py-1 rounded-lg transition cursor-pointer hover:bg-[#4374DA]/15 text-[#4374DA] whitespace-nowrap"
                >
                  Today ({formatDisplayDMY(todayIso)})
                </button>
                {clearable && value ? (
                  <button
                    type="button"
                    onClick={() => {
                      onChange("");
                      setOpen(false);
                    }}
                    className="px-2.5 py-1 rounded-lg transition cursor-pointer hover:bg-red-500/10 text-red-400 whitespace-nowrap"
                  >
                    Clear
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="px-2.5 py-1 rounded-lg transition cursor-pointer hover:bg-slate-500/10 whitespace-nowrap"
                    style={{ color: "var(--wp-muted)" }}
                  >
                    Close
                  </button>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
