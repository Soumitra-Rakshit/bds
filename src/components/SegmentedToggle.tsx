"use client";

import React, { useRef, useState } from "react";
import { haptics } from "@/lib/haptics";

interface Option<T extends string> {
  value: T;
  label: string;
}

interface SegmentedToggleProps<T extends string> {
  value: T;
  onChange: (v: T) => void;
  options: [Option<T>, Option<T>];
  ariaLabel: string;
  orientation?: "horizontal" | "vertical";
  size?: "default" | "compact" | "xs";
}

/**
 * Two-way segmented control with a draggable glider: tap a side, or press the
 * glider and squeeze/drag it across; it springs to the nearest option on release.
 */
export default function SegmentedToggle<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  orientation = "horizontal",
  size = "default",
}: SegmentedToggleProps<T>) {
  const ref = useRef<HTMLDivElement>(null);
  const [dragPos, setDragPos] = useState<number | null>(null);
  const startCoord = useRef(0);
  const startPos = useRef(0);
  const down = useRef(false);
  const moved = useRef(false);
  const lastIdx = useRef(0);

  const isVertical = orientation === "vertical";
  const idx = options[0].value === value ? 0 : 1;
  const PAD = 4;

  const slotSize = () => {
    const size = isVertical ? ref.current?.clientHeight ?? 0 : ref.current?.clientWidth ?? 0;
    return (size - PAD * 2) / 2;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    down.current = true;
    moved.current = false;
    startCoord.current = isVertical ? e.clientY : e.clientX;
    startPos.current = idx * slotSize();
    lastIdx.current = idx;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!down.current) return;
    const delta = (isVertical ? e.clientY : e.clientX) - startCoord.current;
    if (!moved.current && Math.abs(delta) > 4) {
      moved.current = true;
      try {
        ref.current?.setPointerCapture(e.pointerId);
      } catch {}
    }
    if (!moved.current) return;
    const s = slotSize();
    const pos = Math.max(0, Math.min(s, startPos.current + delta));
    setDragPos(pos);
    const near = pos > s / 2 ? 1 : 0;
    if (near !== lastIdx.current) {
      lastIdx.current = near;
      haptics.selection();
    }
  };

  const end = (e: React.PointerEvent) => {
    if (!down.current) return;
    down.current = false;
    try {
      ref.current?.releasePointerCapture(e.pointerId);
    } catch {}
    if (moved.current) {
      const s = slotSize();
      const pos = dragPos ?? startPos.current;
      const target = pos > s / 2 ? 1 : 0;
      setDragPos(null);
      if (target !== idx) {
        haptics.light();
        onChange(options[target].value);
      }
      setTimeout(() => {
        moved.current = false;
      }, 0);
    }
  };

  const offset = dragPos !== null ? dragPos : idx * slotSize();
  const gliderStyle: React.CSSProperties = isVertical
    ? {
        top: PAD,
        left: PAD,
        right: PAD,
        height: `calc(50% - ${PAD}px)`,
        transform: `translate3d(0, ${offset}px, 0)`,
        transition:
          dragPos !== null
            ? "none"
            : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 300ms ease",
        willChange: "transform",
      }
    : {
        top: PAD,
        bottom: PAD,
        left: PAD,
        width: `calc(50% - ${PAD}px)`,
        transform: `translate3d(${offset}px, 0, 0)`,
        transition:
          dragPos !== null
            ? "none"
            : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 300ms ease",
        willChange: "transform",
      };

  const current = dragPos !== null ? (dragPos > slotSize() / 2 ? 1 : 0) : idx;

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={ariaLabel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={end}
      onPointerCancel={end}
      style={{ touchAction: isVertical ? "none" : "pan-y" }}
      className={`relative inline-flex w-fit items-center p-1 glass-surface-subtle bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-xs select-none cursor-grab active:cursor-grabbing ${
        isVertical
          ? "flex-col rounded-2xl"
          : size === "compact"
          ? "min-h-[34px] rounded-full"
          : "min-h-[44px] rounded-full"
      }`}
    >
      <div
        className={`absolute pointer-events-none block dark:hidden ${
          isVertical ? "rounded-xl" : "rounded-full"
        }`}
        style={{
          ...gliderStyle,
          background: "linear-gradient(135deg, #FFFFFF 0%, #F0F4FF 100%)",
          boxShadow:
            "0 2px 8px -1px rgba(11, 37, 69, 0.16), 0 1px 3px 0 rgba(0, 0, 0, 0.08), inset 0 1px 1px 0 #FFFFFF",
          border: "1px solid rgba(255, 255, 255, 0.9)",
        }}
      />
      <div
        className={`absolute pointer-events-none hidden dark:block ${
          isVertical ? "rounded-xl" : "rounded-full"
        }`}
        style={{
          ...gliderStyle,
          background:
            "linear-gradient(180deg, rgba(67, 116, 218, 0.28) 0%, rgba(20, 29, 58, 0.5) 100%)",
          boxShadow:
            "0 2px 8px 0 rgba(0, 0, 0, 0.35), inset 0 1px 1px 0 rgba(255, 255, 255, 0.15)",
          border: "1px solid rgba(255, 255, 255, 0.14)",
        }}
      />
      {options.map((o, i) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => {
            if (moved.current) return;
            if (o.value !== value) {
              haptics.light();
              onChange(o.value);
            }
          }}
          className={`relative z-10 flex items-center justify-center transition-colors duration-300 select-none ${
            isVertical
              ? "h-[34px] w-[54px] rounded-xl text-[11px]"
              : size === "xs"
              ? "h-[32px] w-[52px] sm:w-[66px] rounded-full text-[11px]"
              : size === "compact"
              ? "h-[28px] min-[430px]:h-[30px] sm:h-[32px] w-[60px] min-[430px]:w-[66px] sm:w-[82px] rounded-full text-[10px] min-[430px]:text-[11px] sm:text-xs"
              : "min-h-[36px] w-[90px] sm:w-[100px] rounded-full text-xs sm:text-sm"
          } ${
            current === i
              ? "text-[#293581] dark:text-white font-bold"
              : "text-slate-600 dark:text-slate-400 font-medium"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
