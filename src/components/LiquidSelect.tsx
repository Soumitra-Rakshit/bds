"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { haptics } from "@/lib/haptics";

export interface LiquidSelectOption {
  value: string;
  label: string;
}

interface LiquidSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: LiquidSelectOption[];
  ariaLabel?: string;
  placeholder?: string;
  className?: string;
  menuMinWidth?: number;
  disabled?: boolean;
}

/**
 * Reusable public liquid-glass select dropdown matching AdminSelect's portal
 * overlay, blurred backdrop, and viewport-clamped positioning.
 */
export function LiquidSelect({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder = "Select...",
  className = "",
  menuMinWidth = 200,
  disabled = false,
}: LiquidSelectProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; isMobile: boolean }>({
    top: 0,
    left: 0,
    width: menuMinWidth,
    isMobile: false,
  });
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePos = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw < 640;
    const menuWidth = Math.min(Math.max(rect.width, menuMinWidth), vw - 24);
    const estHeight = Math.min(options.length * 38 + 16, Math.min(vh * 0.6, 340));

    let left = rect.left;
    if (left + menuWidth > vw - 12) {
      left = Math.max(12, vw - menuWidth - 12);
    }
    let top = rect.bottom + 8;
    if (top + estHeight > vh - 12) {
      const above = rect.top - estHeight - 8;
      top = above >= 12 ? above : Math.max(12, vh - estHeight - 12);
    }

    setPos({ top, left, width: menuWidth, isMobile });
  };

  useEffect(() => {
    if (!open) return;
    updatePos();
    const onResize = () => updatePos();
    const onScroll = () => updatePos();
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("keydown", onEsc);
    };
  }, [open, options.length, menuMinWidth]);

  const selected = options.find((o) => o.value === value);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => {
          if (disabled) return;
          haptics.light();
          setOpen((prev) => !prev);
        }}
        className={`inline-flex items-center justify-between gap-2 min-h-[44px] font-sans rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white hover:border-slate-400 dark:hover:border-slate-600 focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20 transition-all cursor-pointer active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      >
        <span className="truncate">{selected ? selected.label : placeholder}</span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open &&
        mounted &&
        createPortal(
          <div className="fixed inset-0 z-[1200] flex items-center justify-center sm:block">
            <div
              aria-hidden="true"
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-white/15 dark:bg-black/25 backdrop-blur-md transition-opacity"
            />
            <div
              role="listbox"
              aria-label={ariaLabel || "Options"}
              style={
                pos.isMobile
                  ? undefined
                  : {
                      position: "fixed",
                      top: `${pos.top}px`,
                      left: `${pos.left}px`,
                      minWidth: `${pos.width}px`,
                      width: "max-content",
                      maxWidth: "min(92vw, 420px)",
                    }
              }
              className="relative sm:fixed z-[1201] w-[calc(100vw-32px)] max-w-xs sm:max-w-none overflow-hidden rounded-2xl border border-white/80 dark:border-white/20 bg-white/65 dark:bg-slate-900/60 backdrop-blur-2xl backdrop-saturate-[220%] shadow-[inset_1.5px_1.5px_0_rgba(255,255,255,0.95),inset_-1px_-1px_0_rgba(150,204,222,0.55),0_20px_50px_-12px_rgba(11,37,69,0.22)] dark:shadow-[inset_1px_1px_0_rgba(255,255,255,0.22),inset_-1px_-1px_0_rgba(150,204,222,0.2),0_20px_50px_-12px_rgba(0,0,0,0.75)]"
            >
              <div className="max-h-[min(60dvh,340px)] overflow-y-auto no-scrollbar p-1.5">
                {options.map((opt) => {
                  const active = opt.value === value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="option"
                      aria-selected={active}
                      onClick={() => {
                        haptics.light();
                        onChange(opt.value);
                        setOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 sm:py-2 rounded-xl font-sans text-xs sm:text-sm text-left transition-all cursor-pointer ${
                        active
                          ? "bg-white/85 dark:bg-white/15 text-[#0B2545] dark:text-[#96CCDE] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_-2px_rgba(11,37,69,0.12)]"
                          : "text-[#0B2545]/85 dark:text-slate-100 hover:bg-white/55 dark:hover:bg-white/10 font-medium"
                      }`}
                    >
                      <span className="leading-snug break-words">{opt.label}</span>
                      {active && (
                        <Check className="w-3.5 h-3.5 shrink-0 text-[#0B2545] dark:text-[#96CCDE]" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export default LiquidSelect;
