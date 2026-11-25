"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { NoticeItem } from "@/content/siteContent";
import { haptics } from "@/lib/haptics";
import { Calendar, ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

interface NoticeNotificationStackProps {
  notices: NoticeItem[];
  showControls?: boolean;
}

export default function NoticeNotificationStack({
  notices,
  showControls = true,
}: NoticeNotificationStackProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [exiting, setExiting] = useState<{ dir: -1 | 1; y: number } | null>(null);

  const downRef = useRef(false);
  const lockedRef = useRef<"x" | "y" | null>(null);
  const startRef = useRef({ x: 0, y: 0, t: 0 });

  useEffect(() => {
    setActiveIndex(0);
    setDrag({ x: 0, y: 0 });
    setExiting(null);
  }, [notices.length]);

  const total = notices.length;
  if (total === 0) return null;

  const triggerAdvance = (dir: -1 | 1, exitY = 0) => {
    if (exiting || total <= 1) {
      setDrag({ x: 0, y: 0 });
      return;
    }
    haptics.light();
    setExiting({ dir, y: Math.max(-220, Math.min(140, exitY)) });
    setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % total);
      setExiting(null);
      setDrag({ x: 0, y: 0 });
    }, 300);
  };

  const stepPrev = () => {
    if (exiting || total <= 1) return;
    haptics.light();
    setActiveIndex((prev) => (prev - 1 + total) % total);
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (exiting || e.button !== 0) return;
    if ((e.target as HTMLElement).closest("button, a")) return;
    downRef.current = true;
    lockedRef.current = null;
    startRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!downRef.current || exiting) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;

    if (!lockedRef.current) {
      if (Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 0.6) {
        lockedRef.current = "x";
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
      } else if (Math.abs(dy) > 12) {
        lockedRef.current = "y";
        downRef.current = false;
        return;
      }
    }

    if (lockedRef.current === "x") {
      setDrag({ x: dx, y: dy });
    }
  };

  const onPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!downRef.current) return;
    downRef.current = false;
    if (lockedRef.current === "x") {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {}
      const dx = e.clientX - startRef.current.x;
      const dy = e.clientY - startRef.current.y;
      const dt = Math.max(1, performance.now() - startRef.current.t);
      const velocity = Math.abs(dx) / dt;
      setIsDragging(false);
      lockedRef.current = null;

      if (Math.abs(dx) > 65 || (Math.abs(dx) > 22 && velocity > 0.35)) {
        triggerAdvance(dx > 0 ? 1 : -1, dy * 1.6);
      } else {
        setDrag({ x: 0, y: 0 });
      }
    } else {
      setIsDragging(false);
      lockedRef.current = null;
    }
  };

  const visibleCount = Math.min(4, total);
  const dragProgress = Math.min(1, Math.abs(drag.x) / 130);

  return (
    <div className="space-y-3">
      {/* iOS Lock-Screen Stacked Notifications */}
      <div className="relative h-[186px] sm:h-[196px] select-none">
        {Array.from({ length: visibleCount })
          .map((_, idx) => visibleCount - 1 - idx)
          .map((depth) => {
            const itemIndex = (activeIndex + depth) % total;
            const notice = notices[itemIndex];
            const isTop = depth === 0;

            let transform = "";
            let opacity = 1;
            let blurPx = 0;
            const dist = isTop ? Math.hypot(drag.x, drag.y * 0.65) : 0;
            const swipeRatio = isTop ? Math.min(1, dist / 170) : 0;

            if (isTop) {
              if (exiting) {
                transform = `translate3d(${exiting.dir * 340}px, ${exiting.y}px, 0) rotateZ(${exiting.dir * 8}deg) scale(0.96)`;
                opacity = 0;
                blurPx = 5;
              } else if (isDragging) {
                transform = `translate3d(${drag.x}px, ${drag.y * 0.65}px, 0) rotateZ(${drag.x * 0.025}deg)`;
                blurPx = swipeRatio * 3.2;
                opacity = Math.max(0.25, 1 - Math.max(0, dist - 45) / 190);
              } else {
                transform = "translate3d(0, 0, 0) scale(1)";
              }
            } else {
              const effDepth = Math.max(0, depth - (exiting ? 1 : dragProgress));
              const scale = 1 - effDepth * 0.05;
              const ty = effDepth * 14;
              blurPx = effDepth * 1.4;
              opacity = Math.max(0.4, 1 - effDepth * 0.16);
              transform = `translate3d(0, ${ty}px, 0) scale(${scale})`;
            }

            return (
              <div
                key={notice.id}
                onPointerDown={isTop ? onPointerDown : undefined}
                onPointerMove={isTop ? onPointerMove : undefined}
                onPointerUp={isTop ? onPointerEnd : undefined}
                onPointerCancel={isTop ? onPointerEnd : undefined}
                style={{
                  zIndex: visibleCount - depth,
                  transform,
                  opacity,
                  filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : "none",
                  transition:
                    isTop && isDragging
                      ? "none"
                      : exiting
                      ? "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease, filter 240ms ease"
                      : "transform 360ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease, filter 280ms ease",
                  touchAction: isTop ? "pan-y" : "none",
                  pointerEvents: isTop && !exiting ? "auto" : "none",
                  transformOrigin: "center bottom",
                }}
                className={`absolute inset-x-0 top-0 h-[138px] sm:h-[146px] rounded-2xl p-4 bg-white/95 dark:bg-[#0D162B]/95 backdrop-blur-xl border border-slate-200/90 dark:border-white/15 shadow-[0_10px_28px_-6px_rgba(11,37,69,0.14)] dark:shadow-[0_12px_32px_-6px_rgba(0,0,0,0.65)] flex items-center justify-between gap-3 overflow-hidden ${
                  isTop ? "cursor-grab active:cursor-grabbing" : ""
                }`}
              >
                {/* Gradual Swipe Grain Overlay */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-grainy-noise pointer-events-none z-20 transition-opacity duration-150"
                  style={{
                    opacity: isTop ? (exiting ? 0.45 : isDragging ? swipeRatio * 0.4 : 0) : 0,
                  }}
                />

                <div className="relative z-10 space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE] shrink-0" />
                    <span>{notice.date}</span>
                  </div>
                  <h4 className="font-bold text-sm sm:text-base text-[#0B2545] dark:text-white font-editorial-en line-clamp-1">
                    {notice.title}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
                    {notice.summary}
                  </p>
                </div>

                <Link
                  href="/notices"
                  className="relative z-10 shrink-0 inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/15 bg-slate-50/90 dark:bg-white/10 text-slate-700 dark:text-slate-100 active:scale-95 transition"
                >
                  <span>View</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            );
          })}
      </div>

      {/* Compact Stack Controls */}
      {showControls && total > 1 && (
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={stepPrev}
            aria-label="Previous notice"
            className="w-8 h-8 rounded-full glass-surface-subtle bg-white/85 dark:bg-white/10 border border-slate-200 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="px-3 py-1 rounded-full text-[11px] font-bold glass-surface-subtle bg-white/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-[#0B2545] dark:text-white tabular-nums">
            {activeIndex + 1} / {total}
          </span>
          <button
            type="button"
            onClick={() => triggerAdvance(-1)}
            aria-label="Next notice"
            className="w-8 h-8 rounded-full glass-surface-subtle bg-white/85 dark:bg-white/10 border border-slate-200 dark:border-white/15 flex items-center justify-center text-slate-700 dark:text-slate-200 active:scale-95 transition cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
