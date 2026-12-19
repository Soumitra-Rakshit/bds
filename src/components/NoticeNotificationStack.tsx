"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { NoticeItem } from "@/content/siteContent";
import { haptics } from "@/lib/haptics";
import { getNoticeAction } from "@/lib/noticeFile";
import { Calendar, ArrowRight, ChevronLeft, ChevronRight, ChevronDown, Download, ExternalLink } from "lucide-react";

interface NoticeNotificationStackProps {
  notices: NoticeItem[];
  showControls?: boolean;
  fullContent?: boolean;
  showViewLink?: boolean;
}

export default function NoticeNotificationStack({
  notices,
  showControls = true,
  fullContent = false,
  showViewLink = false,
}: NoticeNotificationStackProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [exiting, setExiting] = useState<{ dir: -1 | 1; y: number } | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [measuredHeight, setMeasuredHeight] = useState(196);
  const topCardRef = useRef<HTMLDivElement | null>(null);

  const downRef = useRef(false);
  const didSwipeRef = useRef(false);
  const lockedRef = useRef<"x" | "y" | null>(null);
  const startRef = useRef({ x: 0, y: 0, t: 0 });

  useEffect(() => {
    setActiveIndex(0);
    setDrag({ x: 0, y: 0 });
    setExiting(null);
    setExpandedId(null);
  }, [notices.length]);

  useEffect(() => {
    setExpandedId(null);
  }, [activeIndex]);

  useEffect(() => {
    if (!fullContent) return;
    const el = topCardRef.current;
    if (!el) return;
    const measure = () => {
      const h = el.offsetHeight;
      if (h > 0) setMeasuredHeight(h);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [fullContent, activeIndex, notices.length, expandedId]);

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
    didSwipeRef.current = false;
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
        didSwipeRef.current = true;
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
      <div
        className={`relative select-none ${
          fullContent
            ? "transition-[height] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            : "h-[186px] sm:h-[196px]"
        }`}
        style={
          fullContent
            ? { height: `${measuredHeight + Math.max(0, visibleCount - 1) * 14 + 12}px` }
            : undefined
        }
      >
        {Array.from({ length: visibleCount })
          .map((_, idx) => visibleCount - 1 - idx)
          .map((depth) => {
            const itemIndex = (activeIndex + depth) % total;
            const notice = notices[itemIndex];
            const isTop = depth === 0;
            const isExpanded = fullContent && isTop && expandedId === notice.id;
            const canExpand = fullContent && isTop && Boolean(notice.summary);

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

            const handleCardClick = (e: React.MouseEvent<HTMLDivElement>) => {
              if (!canExpand || exiting || didSwipeRef.current) {
                didSwipeRef.current = false;
                return;
              }
              if ((e.target as HTMLElement).closest("a, button")) return;
              haptics.light();
              setExpandedId((prev) => (prev === notice.id ? null : notice.id));
            };

            return (
              <div
                key={notice.id}
                ref={isTop && fullContent ? topCardRef : undefined}
                role={canExpand ? "button" : undefined}
                tabIndex={canExpand ? 0 : undefined}
                aria-expanded={canExpand ? isExpanded : undefined}
                onClick={canExpand ? handleCardClick : undefined}
                onKeyDown={
                  canExpand
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          if ((e.target as HTMLElement).closest("a, button")) return;
                          e.preventDefault();
                          haptics.light();
                          setExpandedId((prev) => (prev === notice.id ? null : notice.id));
                        }
                      }
                    : undefined
                }
                onPointerDown={isTop ? onPointerDown : undefined}
                onPointerMove={isTop ? onPointerMove : undefined}
                onPointerUp={isTop ? onPointerEnd : undefined}
                onPointerCancel={isTop ? onPointerEnd : undefined}
                style={{
                  zIndex: visibleCount - depth,
                  transform,
                  opacity,
                  filter: blurPx > 0.1 ? `blur(${blurPx.toFixed(2)}px)` : "none",
                  ...(fullContent && !isTop ? { maxHeight: `${measuredHeight}px` } : {}),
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
                className={`absolute inset-x-0 top-0 ${
                  fullContent
                    ? `min-h-[176px] h-auto flex-col items-stretch justify-between gap-3 ${isTop && isExpanded ? "" : "overflow-hidden"}`
                    : "h-[138px] sm:h-[146px] items-center justify-between gap-3 overflow-hidden"
                } rounded-2xl p-4 sm:p-5 bg-white/95 dark:bg-[#0D162B]/95 backdrop-blur-xl border border-slate-200/90 dark:border-white/15 shadow-[0_10px_28px_-6px_rgba(11,37,69,0.14)] dark:shadow-[0_12px_32px_-6px_rgba(0,0,0,0.65)] flex ${
                  isTop ? "cursor-pointer active:cursor-grabbing" : ""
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
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400 font-medium">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#4374DA] dark:text-[#96CCDE] shrink-0" />
                      <span>{notice.date}</span>
                    </div>
                    {fullContent && notice.summary && (
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isExpanded ? "rotate-180 text-[#4374DA] dark:text-[#96CCDE]" : ""
                        }`}
                      />
                    )}
                  </div>
                  <h3
                    className={`font-bold text-sm sm:text-base text-[#0B2545] dark:text-white font-editorial-en break-words leading-snug ${
                      isExpanded ? "" : fullContent ? "line-clamp-2" : "line-clamp-1"
                    }`}
                  >
                    {notice.title}
                  </h3>
                  {notice.summary && (
                    <p
                      className={`text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed break-words ${
                        isExpanded ? "whitespace-pre-line text-slate-700 dark:text-slate-200" : "line-clamp-2"
                      }`}
                    >
                      {notice.summary}
                    </p>
                  )}
                </div>

                {!fullContent || showViewLink ? (
                  <div className={fullContent ? "relative z-10 pt-2 border-t border-slate-200/60 dark:border-white/10 flex justify-end" : "relative z-10 shrink-0"}>
                    <Link
                      href="/notices"
                      prefetch={false}
                      className="inline-flex items-center gap-1 min-h-[36px] px-3 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/15 bg-slate-50/90 dark:bg-white/10 text-slate-700 dark:text-slate-100 active:scale-95 transition"
                    >
                      <span>View</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ) : notice.fileUrl ? (
                  (() => {
                    const action = getNoticeAction(notice);
                    const isDownload = action.kind === "download";
                    return (
                      <div className="relative z-10 pt-2 border-t border-slate-200/60 dark:border-white/10 flex justify-end">
                        <a
                          href={action.href}
                          download={isDownload ? action.downloadFilename || true : undefined}
                          target={action.openInNewTab ? "_blank" : undefined}
                          rel={action.openInNewTab ? "noopener noreferrer" : undefined}
                          onClick={(e) => e.stopPropagation()}
                          className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-xl text-xs font-semibold active:scale-95 transition ${
                            isDownload
                              ? "btn-bds-primary shadow-xs"
                              : "border border-slate-200 dark:border-white/15 bg-slate-50/90 dark:bg-white/10 text-slate-700 dark:text-slate-100"
                          }`}
                        >
                          <span>{action.label}</span>
                          {isDownload ? (
                            <Download className="w-3.5 h-3.5" />
                          ) : (
                            <ExternalLink className="w-3.5 h-3.5" />
                          )}
                        </a>
                      </div>
                    );
                  })()
                ) : null}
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
