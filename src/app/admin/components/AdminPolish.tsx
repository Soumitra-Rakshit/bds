"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, ArrowUp, Calendar, Check, CheckCircle2, ChevronDown, CircleCheck, CircleDashed, Clock, FilePenLine, FileText, Globe, Inbox, List, Lock, Moon, RotateCcw, Search, Shield, Sun, Table, Trash2, Users, X } from "lucide-react";
import { haptics } from "@/lib/haptics";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

/**
 * Atomic Light <-> Dark theme toggle using the View Transitions API
 * (matching the public frontend's zero-flicker GPU theme transition).
 */
export function AdminThemeToggle({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sync = () => setIsDark(document.documentElement.classList.contains("dark"));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    const mql = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onSystemThemeChange = (e: MediaQueryListEvent) => {
      try {
        const saved = localStorage.getItem("bds-theme");
        if (saved !== "dark" && saved !== "light") {
          document.documentElement.classList.remove(e.matches ? "light" : "dark");
          document.documentElement.classList.add(e.matches ? "dark" : "light");
          setIsDark(e.matches);
        }
      } catch {}
    };
    mql?.addEventListener?.("change", onSystemThemeChange);

    return () => {
      obs.disconnect();
      mql?.removeEventListener?.("change", onSystemThemeChange);
    };
  }, []);

  const toggle = () => {
    haptics.medium();
    const html = document.documentElement;
    const nextDark = !html.classList.contains("dark");

    const applyDomTheme = () => {
      if (nextDark) {
        html.classList.remove("light");
        html.classList.add("dark");
      } else {
        html.classList.remove("dark");
        html.classList.add("light");
      }
      try {
        localStorage.setItem("bds-theme", nextDark ? "dark" : "light");
      } catch {}
      setIsDark(nextDark);
    };

    const docWithVT = document as Document & {
      startViewTransition?: (cb: () => void) => { finished: Promise<void> };
    };
    const reduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

    if (typeof docWithVT.startViewTransition === "function" && !reduced) {
      html.classList.add("theme-instant");
      try {
        const vt = docWithVT.startViewTransition(() => {
          applyDomTheme();
        });
        vt.finished.finally(() => {
          html.classList.remove("theme-instant");
        });
        return;
      } catch {
        html.classList.remove("theme-instant");
      }
    }

    html.classList.add("theme-switching");
    applyDomTheme();
    window.setTimeout(() => html.classList.remove("theme-switching"), 320);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      className={`wpa-bar-item wpa-theme-btn wpa-icon-shader ${compact ? "is-compact" : ""} ${className}`}
    >
      <span className="wpa-theme-icon-wrap relative z-[2]" aria-hidden="true">
        {isDark ? (
          <Sun className="w-3.5 h-3.5 text-amber-300" strokeWidth={1.6} />
        ) : (
          <Moon className="w-3.5 h-3.5" strokeWidth={1.6} />
        )}
      </span>
      {!compact && <span className="hidden xl:inline relative z-[2]">{isDark ? "Light" : "Dark"}</span>}
    </button>
  );
}

/**
 * Simple, always-visible minimalist liquid-glass search bar for module toolbars
 * (Executive Leadership & Tenures, Notices, Resources, Tournaments, Trash).
 * Zero placeholder clutter; shows a crisp clear button when populated.
 */
export function AdminSimpleSearch({
  value,
  onChange,
  ariaLabel = "Search",
  className = "",
}: {
  value: string;
  onChange: (next: string) => void;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div className={`wpa-simple-search ${className}`}>
      <Search className="w-3.5 h-3.5 text-[var(--wp-muted)] shrink-0" strokeWidth={1.85} />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={ariaLabel}
        className="wpa-simple-search-input"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="wpa-search-clear"
        >
          <X className="w-3 h-3" strokeWidth={2} />
        </button>
      )}
    </div>
  );
}

export interface AdminSearchOption {
  id: string;
  title: string;
  meta?: string;
}

/**
 * Minimalist icon -> inline liquid-glass search pill with predictive preloading completion.
 * - Starts as a circular water-reflection corner-shader search icon button.
 * - On click, smoothly expands inline inside the toolbar with NO mini dropdown dialog
 *   and NO cross/clear button after typing.
 * - Shows subtle preloaded/assumed text completion inline (Tab or ArrowRight accepts it);
 *   results filter directly on the screen in real time.
 */
export function AdminExpandableSearch({
  value,
  onChange,
  ariaLabel = "Search",
  className = "",
  options,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  options?: AdminSearchOption[];
  onSelectOption?: (option: AdminSearchOption) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const isOpen = expanded || Boolean(value);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        if (!value.trim()) setExpanded(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [value]);

  useEffect(() => {
    if (expanded) {
      const id = window.setTimeout(() => inputRef.current?.focus(), 40);
      return () => window.clearTimeout(id);
    }
  }, [expanded]);

  // Preloading / Assuming predictive ghost completion matching current typed prefix
  const ghostSuggestion = React.useMemo(() => {
    if (!options || options.length === 0) return "";
    const trimmed = value;
    if (!trimmed) {
      return options[0]?.title || "";
    }
    const lower = trimmed.toLowerCase();
    const prefixMatch = options.find((o) => o.title.toLowerCase().startsWith(lower));
    if (prefixMatch && prefixMatch.title.length > trimmed.length) {
      return trimmed + prefixMatch.title.slice(trimmed.length);
    }
    return "";
  }, [options, value]);

  return (
    <div
      ref={wrapRef}
      className={`wpa-exp-search ${isOpen ? "is-open" : ""} ${className}`}
    >
      {!isOpen ? (
        <button
          type="button"
          onClick={() => {
            haptics.light();
            setExpanded(true);
          }}
          aria-label={ariaLabel}
          title={ariaLabel}
          className="wpa-exp-search-btn wpa-icon-shader"
        >
          <Search className="w-4 h-4 relative z-[2]" strokeWidth={1.9} />
        </button>
      ) : (
        <div
          className="wpa-search-box wpa-inline-expand-pill"
          onClick={() => inputRef.current?.focus()}
        >
          <div aria-hidden="true" className="dock-shader-rim">
            <span className="dock-shader-rotor" />
          </div>
          <Search className="w-3.5 h-3.5 text-[var(--wp-muted)] shrink-0 relative z-[2]" strokeWidth={1.85} />
          <div className="wpa-predict-wrap relative z-[2]">
            {ghostSuggestion && (
              <span className="wpa-predict-ghost" aria-hidden="true">
                {ghostSuggestion}
              </span>
            )}
            <input
              ref={inputRef}
              type="search"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  if (value) onChange("");
                  setExpanded(false);
                  inputRef.current?.blur();
                } else if (
                  (e.key === "Tab" || e.key === "ArrowRight") &&
                  ghostSuggestion &&
                  ghostSuggestion !== value &&
                  inputRef.current &&
                  inputRef.current.selectionStart === value.length
                ) {
                  e.preventDefault();
                  onChange(ghostSuggestion);
                }
              }}
              aria-label={ariaLabel}
              autoComplete="off"
              spellCheck={false}
              className="wpa-exp-search-input"
            />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Reusable Select-All + Bulk Actions bar for every deletable/trashable module.
 */
export function AdminBulkBar({
  totalCount,
  selectedCount,
  allSelected,
  onToggleAll,
  onClear,
  onBulkTrash,
  trashLabel = "Move to Trash",
  extraActions,
}: {
  totalCount: number;
  selectedCount: number;
  allSelected: boolean;
  onToggleAll: () => void;
  onClear: () => void;
  onBulkTrash?: () => void;
  trashLabel?: string;
  extraActions?: React.ReactNode;
}) {
  if (totalCount === 0) return null;

  return (
    <div className={`wpa-bulk-bar ${selectedCount > 0 ? "has-selection" : ""}`}>
      <label className="wpa-bulk-check">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={onToggleAll}
          aria-label="Select all items"
        />
        <span>{allSelected ? "Deselect all" : `Select all (${totalCount})`}</span>
      </label>

      {selectedCount > 0 && (
        <div className="wpa-bulk-actions">
          <span className="wpa-bulk-pill">{selectedCount} selected</span>
          {extraActions}
          {onBulkTrash && (
            <button
              type="button"
              className="wp-btn wp-danger"
              style={{ minHeight: "30px", padding: "0 11px", fontSize: "12px" }}
              onClick={onBulkTrash}
            >
              <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{trashLabel} ({selectedCount})</span>
            </button>
          )}
          <button
            type="button"
            className="wp-link"
            style={{ fontSize: "12px" }}
            onClick={onClear}
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * Spring-damped smooth wheel scrolling & scroll-linked header depth for `.wpa-main`.
 */
export function AdminMainScroller({
  scrollRef,
  headerRef,
}: {
  scrollRef: React.RefObject<HTMLElement | null>;
  headerRef: React.RefObject<HTMLElement | null>;
}) {
  const [showTopBtn, setShowTopBtn] = useState(false);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container || typeof window === "undefined") return;

    const root = document.documentElement;
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let currentY = container.scrollTop;
    let targetY = container.scrollTop;
    let rafId: number | null = null;
    let lastTime = 0;
    let currentOmega = 13.5;
    let scrollSyncRaf = 0;
    let lastProgress = "";

    const scrollCache = new WeakMap<HTMLElement, { scrollable: boolean; at: number }>();

    const isInsideNestedScrollable = (el: HTMLElement | null): boolean => {
      if (!el) return false;
      const now = performance.now();
      const cached = scrollCache.get(el);
      if (cached && now - cached.at < 400) return cached.scrollable;

      let node: HTMLElement | null = el;
      let result = false;
      while (node && node !== container && node !== document.body) {
        const tag = node.tagName;
        if (tag === "TEXTAREA" || tag === "SELECT") {
          result = true;
          break;
        }
        if (node.getAttribute("role") === "dialog") {
          result = true;
          break;
        }
        const style = window.getComputedStyle(node);
        const oy = style.overflowY;
        if ((oy === "auto" || oy === "scroll") && node.scrollHeight > node.clientHeight + 2) {
          result = true;
          break;
        }
        node = node.parentElement;
      }

      scrollCache.set(el, { scrollable: result, at: now });
      return result;
    };

    const getScrollY = () =>
      Math.max(container.scrollTop, window.scrollY || document.documentElement.scrollTop || 0);

    const updateHeaderDepth = () => {
      scrollSyncRaf = 0;
      const y = getScrollY();
      const t = Math.max(0, Math.min(1, y / 56));
      const eased = (t * t * (3 - 2 * t)).toFixed(3);
      if (eased !== lastProgress) {
        lastProgress = eased;
        const bar = headerRef.current;
        if (bar) {
          bar.style.setProperty("--wpa-scroll-p", eased);
          if (y > 8) bar.setAttribute("data-scrolled", "true");
          else bar.removeAttribute("data-scrolled");
        }
      }
      setShowTopBtn(y > 320);
    };

    const tick = (now: number) => {
      if (!lastTime) lastTime = now;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const diff = targetY - currentY;
      if (Math.abs(diff) <= 0.5) {
        currentY = targetY;
        container.scrollTop = targetY;
        rafId = null;
        lastTime = 0;
        return;
      }

      const factor = 1 - Math.exp(-currentOmega * dt);
      currentY += diff * factor;
      container.scrollTop = currentY;
      rafId = requestAnimationFrame(tick);
    };

    const onWheel = (e: WheelEvent) => {
      if (!isFinePointer || reducedMotion || root.dataset.perfTier === "lite") return;
      if (e.ctrlKey || e.metaKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      if (isInsideNestedScrollable(e.target as HTMLElement | null)) return;

      let deltaY = e.deltaY;
      if (e.deltaMode === 1) deltaY *= 32;
      else if (e.deltaMode === 2) deltaY *= container.clientHeight;
      if (Math.abs(deltaY) < 0.5) return;

      const isSmallTouchpad =
        e.deltaMode === 0 && Math.abs(e.deltaY) < 24 && !Number.isInteger(e.deltaY);
      if (isSmallTouchpad) {
        if (rafId !== null) {
          cancelAnimationFrame(rafId);
          rafId = null;
        }
        currentY = container.scrollTop;
        targetY = container.scrollTop;
        return;
      }

      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      if (maxScroll <= 0) return;

      e.preventDefault();
      if (rafId === null) {
        currentY = container.scrollTop;
        targetY = container.scrollTop;
      }
      currentOmega = Math.abs(deltaY) < 28 ? 22.0 : 13.5;
      targetY = Math.max(0, Math.min(maxScroll, targetY + deltaY));

      if (rafId === null) {
        lastTime = 0;
        rafId = requestAnimationFrame(tick);
      }
    };

    const onScroll = () => {
      if (rafId === null) {
        currentY = container.scrollTop;
        targetY = container.scrollTop;
      }
      if (!scrollSyncRaf) {
        scrollSyncRaf = requestAnimationFrame(updateHeaderDepth);
      }
    };

    updateHeaderDepth();
    container.addEventListener("wheel", onWheel, { passive: false });
    container.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      container.removeEventListener("wheel", onWheel);
      container.removeEventListener("scroll", onScroll);
      window.removeEventListener("scroll", onScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (scrollSyncRaf) cancelAnimationFrame(scrollSyncRaf);
    };
  }, [scrollRef, headerRef]);

  const scrollToTop = () => {
    const el = scrollRef.current;
    haptics.light();
    if (el) el.scrollTo({ top: 0, behavior: "smooth" });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      aria-label="Scroll back to top"
      className={`wpa-back-to-top wpa-icon-shader ${showTopBtn ? "is-visible" : ""}`}
    >
      <ArrowUp className="w-4 h-4 relative z-[2]" strokeWidth={2} />
      <span className="hidden sm:inline text-xs font-semibold relative z-[2]">Top</span>
    </button>
  );
}

/**
 * Animated segmented views / filter bar with elastic liquid water-droplet morphing glider.
 * Stretches horizontally mid-glide like a moving water drop ("water chewing" stretch & snap).
 */
function getViewIcon(id: string, label: string) {
  const key = `${id} ${label}`.toLowerCase();
  if (key.includes("trash")) return Trash2;
  if (key.includes("sheet") || id === "default") return Table;
  if (key.includes("security") || key.includes("firewall")) return Shield;
  if (key.includes("account") || key.includes("user")) return Users;
  if (key.includes("draft")) return FilePenLine;
  if (key.includes("not launched") || key.includes("unlaunched")) return CircleDashed;
  if (key.includes("schedul") || key.includes("pending")) return Clock;
  if (key.includes("closed") || key.includes("archiv")) return Lock;
  if (key.includes("publish")) return Globe;
  if (key.includes("open") || key.includes("approv") || key.includes("verif")) {
    return CircleCheck;
  }
  if (id === "active") return Inbox;
  if (id === "all") return List;
  if (/^\d{4}/.test(id.trim()) || /^\d{4}/.test(label.trim())) return Calendar;
  return FileText;
}

export function AdminViewsBar({
  views,
  current,
  onChange,
  variant = "underline",
}: {
  views: { id: string; label: string; count?: number; icon?: React.ComponentType<{ className?: string; strokeWidth?: number }> }[];
  current: string;
  onChange: (id: string) => void;
  variant?: "pill" | "underline";
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const prevLeftRef = useRef<number | null>(null);
  const morphTimerRef = useRef<number | null>(null);
  const [isMorphing, setIsMorphing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragGlider, setDragGlider] = useState<{ left: number; width: number; top: number; height: number } | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const pointerDownRef = useRef(false);
  const hasDraggedRef = useRef(false);
  const suppressClickRef = useRef(false);
  const startXRef = useRef(0);
  const grabOffsetXRef = useRef(0);
  const listLeftRef = useRef(0);
  const previewRef = useRef<string | null>(null);
  const itemRectsRef = useRef<{ id: string; left: number; top: number; width: number; height: number; center: number }[]>([]);
  const [glider, setGlider] = useState({ left: 0, width: 0, top: 0, height: 0, opacity: 0 });
  const viewsSignature = views.map((v) => `${v.id}:${v.label}:${v.count ?? ""}`).join("|");

  const getOffsetInList = (el: HTMLElement, list: HTMLElement) => {
    let left = 0;
    let top = 0;
    let cur: HTMLElement | null = el;
    while (cur && cur !== list) {
      left += cur.offsetLeft;
      top += cur.offsetTop;
      cur = cur.offsetParent as HTMLElement | null;
    }
    return { left, top, width: el.offsetWidth, height: el.offsetHeight };
  };

  useIsomorphicLayoutEffect(() => {
    let ro: ResizeObserver | null = null;
    const update = () => {
      const list = listRef.current;
      if (!list) return;
      const activeBtn = list.querySelector<HTMLElement>('[data-current="true"]');
      if (activeBtn && activeBtn.offsetWidth > 0) {
        const { left, top, width, height } = getOffsetInList(activeBtn, list);

        if (prevLeftRef.current !== null && Math.abs(left - prevLeftRef.current) > 4) {
          setIsMorphing(true);
          if (morphTimerRef.current) window.clearTimeout(morphTimerRef.current);
          morphTimerRef.current = window.setTimeout(() => setIsMorphing(false), 320);
        }
        prevLeftRef.current = left;

        setGlider({
          left,
          width,
          top,
          height,
          opacity: 1,
        });
      } else {
        setGlider((g) => ({ ...g, opacity: 0 }));
      }
    };

    update();
    const raf = requestAnimationFrame(update);
    const t1 = window.setTimeout(update, 60);
    const t2 = window.setTimeout(update, 220);
    const t3 = window.setTimeout(update, 360);
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(update).catch(() => {});
    }
    if (typeof ResizeObserver !== "undefined" && listRef.current) {
      ro = new ResizeObserver(update);
      ro.observe(listRef.current);
      listRef.current.querySelectorAll<HTMLElement>('button[role="tab"]').forEach((btn) => {
        ro?.observe(btn);
      });
    }
    window.addEventListener("resize", update, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      if (morphTimerRef.current) window.clearTimeout(morphTimerRef.current);
      ro?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [current, variant, viewsSignature]);

  const handlePointerDown = (e: React.PointerEvent<HTMLUListElement>) => {
    if (e.button !== 0 || !listRef.current) return;
    const list = listRef.current;
    const listRect = list.getBoundingClientRect();
    const btns = Array.from(list.querySelectorAll<HTMLElement>('button[role="tab"]'));
    if (btns.length === 0) return;

    itemRectsRef.current = btns.map((btn, idx) => {
      const { left, top, width, height } = getOffsetInList(btn, list);
      return {
        id: views[idx]?.id ?? "",
        left,
        top,
        width,
        height,
        center: left + width / 2,
      };
    });

    const pointerXInList = e.clientX - listRect.left + list.scrollLeft;
    const insideActive = pointerXInList >= glider.left && pointerXInList <= glider.left + glider.width;
    grabOffsetXRef.current = insideActive ? pointerXInList - glider.left : (glider.width || 64) / 2;

    pointerDownRef.current = true;
    hasDraggedRef.current = false;
    startXRef.current = e.clientX;
    listLeftRef.current = listRect.left;
    previewRef.current = current;
    setPreviewId(current);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLUListElement>) => {
    if (!pointerDownRef.current || !listRef.current) return;
    const dx = e.clientX - startXRef.current;
    if (!hasDraggedRef.current && Math.abs(dx) > 4) {
      hasDraggedRef.current = true;
      setIsDragging(true);
      try {
        listRef.current.setPointerCapture(e.pointerId);
      } catch {}
    }
    if (!hasDraggedRef.current) return;

    const items = itemRectsRef.current;
    if (!items.length) return;
    const firstLeft = items[0].left;
    const last = items[items.length - 1];
    const lastRight = last.left + last.width;

    const pointerXInList = e.clientX - listLeftRef.current + listRef.current.scrollLeft;
    let closest = items[0];
    let minDist = Infinity;
    for (const item of items) {
      const d = Math.abs(pointerXInList - item.center);
      if (d < minDist) {
        minDist = d;
        closest = item;
      }
    }

    const rawLeft = pointerXInList - grabOffsetXRef.current;
    const clampedLeft = Math.max(firstLeft, Math.min(lastRight - closest.width, rawLeft));
    setDragGlider({ left: clampedLeft, width: closest.width, top: closest.top, height: closest.height });

    if (closest.id && closest.id !== previewRef.current) {
      previewRef.current = closest.id;
      setPreviewId(closest.id);
      haptics.selection();
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLUListElement>) => {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;
    if (listRef.current && hasDraggedRef.current) {
      try {
        listRef.current.releasePointerCapture(e.pointerId);
      } catch {}
    }

    const didDrag = hasDraggedRef.current;
    const targetId = previewRef.current;
    setIsDragging(false);
    setDragGlider(null);
    setPreviewId(null);

    if (didDrag && targetId) {
      suppressClickRef.current = true;
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 150);
      haptics.light();
      if (targetId !== current) onChange(targetId);
    }
  };

  const displayGlider = isDragging && dragGlider ? { ...dragGlider, opacity: glider.opacity } : glider;

  return (
    <ul
      ref={listRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`wp-views ${variant === "pill" ? "is-pill" : ""} ${isDragging ? "is-dragging select-none" : ""}`}
      role="tablist"
    >
      {variant === "pill" && (
        <li aria-hidden="true" className="dock-shader-rim">
          <span className="dock-shader-rotor" />
        </li>
      )}
      <li
        aria-hidden="true"
        className={`wpa-views-glider ${isDragging ? "is-dragging" : isMorphing ? "is-morphing" : ""}`}
        style={{
          transform: `translate3d(${displayGlider.left}px, ${variant === "pill" ? displayGlider.top : displayGlider.top + displayGlider.height - 2}px, 0)${
            isDragging ? " scaleX(1.06) scaleY(0.96)" : isMorphing ? " scaleX(1.12) scaleY(0.92)" : ""
          }`,
          width: `${displayGlider.width}px`,
          height: variant === "pill" ? `${displayGlider.height}px` : "2.5px",
          opacity: displayGlider.opacity,
          transition: isDragging ? "none" : undefined,
        }}
      />
      {views.map((v) => {
        const isCurrent = current === v.id;
        const isDragTarget = isDragging && previewId === v.id;
        const Icon = v.icon ?? getViewIcon(v.id, v.label);
        const accessibleLabel = v.count !== undefined ? `${v.label} (${v.count})` : v.label;
        return (
          <li key={v.id} role="presentation">
            <button
              type="button"
              role="tab"
              aria-selected={isCurrent}
              aria-label={accessibleLabel}
              title={accessibleLabel}
              data-current={isCurrent ? "true" : "false"}
              className={`${isCurrent ? "is-current" : ""} ${isDragTarget ? "is-drag-target" : ""}`}
              onClick={(e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                  return;
                }
                haptics.selection();
                e.currentTarget.scrollIntoView({
                  behavior: "smooth",
                  block: "nearest",
                  inline: "center",
                });
                onChange(v.id);
              }}
            >
              {variant === "pill" ? (
                <>
                  <Icon className="wp-views-icon" strokeWidth={1.55} aria-hidden="true" />
                  <span className="wp-views-text">
                    <span>{v.label}</span>
                    {v.count !== undefined && (
                      <span className="wp-views-count"> ({v.count})</span>
                    )}
                  </span>
                </>
              ) : (
                <>
                  <span>{v.label}</span>
                  {v.count !== undefined && (
                    <span className="wp-views-count"> ({v.count})</span>
                  )}
                </>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Floating Liquid-Glass Toast Banner with corner water reflection rim.
 */
export interface AdminToastItem {
  id: string;
  message: string;
  exiting?: boolean;
}

function AdminToastItemCard({
  item,
  onDismiss,
}: {
  item: AdminToastItem;
  onDismiss: (id: string) => void;
}) {
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  return (
    <div
      className={`wpa-toast ${item.exiting ? "is-exiting" : ""}`}
      role="status"
      aria-live="polite"
      style={
        dragging || offset.x !== 0 || offset.y !== 0
          ? {
              transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
              opacity: Math.max(0.25, 1 - (Math.abs(offset.x) + Math.abs(offset.y)) / 140),
              transition: dragging ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease",
            }
          : undefined
      }
      onPointerDown={(e) => {
        startRef.current = { x: e.clientX, y: e.clientY };
        setDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
      }}
      onPointerMove={(e) => {
        if (!dragging || !startRef.current) return;
        const dx = e.clientX - startRef.current.x;
        const dy = Math.min(24, e.clientY - startRef.current.y);
        setOffset({ x: dx, y: dy });
      }}
      onPointerUp={() => {
        if (!dragging) return;
        setDragging(false);
        startRef.current = null;
        if (Math.abs(offset.x) > 48 || offset.y < -36) {
          onDismiss(item.id);
        } else {
          setOffset({ x: 0, y: 0 });
        }
      }}
      onPointerCancel={() => {
        setDragging(false);
        startRef.current = null;
        setOffset({ x: 0, y: 0 });
      }}
    >
      <div aria-hidden="true" className="dock-shader-rim">
        <span className="dock-shader-rotor" />
      </div>
      {(() => {
        const lower = item.message.toLowerCase();
        const isError =
          lower.includes("fail") ||
          lower.includes("error") ||
          lower.includes("could not") ||
          lower.includes("unable") ||
          lower.includes("expired") ||
          lower.includes("denied");
        const isWarn =
          !isError &&
          (lower.includes("revert") ||
            lower.includes("trash") ||
            lower.includes("removed") ||
            lower.includes("deleted") ||
            lower.includes("draft"));
        if (isError) {
          return (
            <span className="wpa-toast-icon bg-rose-500/15 text-rose-600 dark:text-rose-400">
              <AlertCircle className="w-3.5 h-3.5" strokeWidth={2.2} />
            </span>
          );
        }
        if (isWarn) {
          return (
            <span className="wpa-toast-icon bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <RotateCcw className="w-3.5 h-3.5" strokeWidth={2.2} />
            </span>
          );
        }
        return (
          <span className="wpa-toast-icon bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={2.2} />
          </span>
        );
      })()}
      <span className="relative z-[2] leading-snug">{item.message}</span>
    </div>
  );
}

export function AdminToast({
  items,
  onDismiss,
}: {
  items: AdminToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (!items || items.length === 0) return null;
  return (
    <div className="wpa-toast-stack">
      {items.map((item) => (
        <AdminToastItemCard key={item.id} item={item} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

/**
 * Sidebar active pill glider hook — measures `[aria-current="page"]` inside `.wpa-nav-list`
 * and applies an elastic liquid water-droplet stretch ("water chewing") mid-glide.
 */
export function useSidebarGlider(
  navRef: React.RefObject<HTMLElement | null>,
  activeKey: string,
  collapsed = false,
  ready = true
) {
  const prevTopRef = useRef<number | null>(null);
  const morphTimerRef = useRef<number | null>(null);
  const [style, setStyle] = useState({ top: 0, height: 0, opacity: 0, morphing: false });

  useIsomorphicLayoutEffect(() => {
    if (!ready) return;
    let cancelled = false;
    let ro: ResizeObserver | null = null;
    const update = () => {
      const nav = navRef.current;
      if (!nav) return;
      const active = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (active && active.offsetHeight > 0) {
        const navRect = nav.getBoundingClientRect();
        const btnRect = active.getBoundingClientRect();
        const top = btnRect.top - navRect.top + nav.scrollTop;
        const shouldMorph = prevTopRef.current !== null && Math.abs(top - prevTopRef.current) > 4;
        prevTopRef.current = top;

        if (shouldMorph && morphTimerRef.current) {
          window.clearTimeout(morphTimerRef.current);
        }

        setStyle({
          top,
          height: btnRect.height,
          opacity: 1,
          morphing: shouldMorph,
        });

        if (shouldMorph) {
          morphTimerRef.current = window.setTimeout(() => {
            setStyle((s) => ({ ...s, morphing: false }));
          }, 420);
        }
      } else {
        setStyle((s) => ({ ...s, opacity: 0 }));
      }
    };

    update();
    const raf = requestAnimationFrame(update);
    const t = window.setTimeout(update, 180);
    const t2 = window.setTimeout(update, 330);
    if (typeof ResizeObserver !== "undefined" && navRef.current) {
      ro = new ResizeObserver(update);
      ro.observe(navRef.current);
      const active = navRef.current.querySelector<HTMLElement>('[aria-current="page"]');
      if (active) ro.observe(active);
    }
    window.addEventListener("resize", update, { passive: true });
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) update();
      }).catch(() => {});
    }
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
      window.clearTimeout(t2);
      if (morphTimerRef.current) window.clearTimeout(morphTimerRef.current);
      ro?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [navRef, activeKey, collapsed, ready]);

  return style;
}

export interface AdminSelectOption {
  value: string;
  label: string;
}

interface AdminSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: AdminSelectOption[];
  ariaLabel?: string;
  placeholder?: string;
  icon?: React.ReactNode;
  className?: string;
  disabled?: boolean;
}

/**
 * Modern liquid-glass select dropdown with blurred backdrop and viewport-clamped
 * positioning so options never clip on PC, tablet, or mobile.
 */
export function AdminSelect({
  value,
  onChange,
  options,
  ariaLabel,
  placeholder = "Select...",
  icon,
  className = "",
  disabled = false,
}: AdminSelectProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; isMobile: boolean }>({
    top: 0,
    left: 0,
    width: 220,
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
    const menuWidth = Math.min(Math.max(rect.width, 200), vw - 24);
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
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("resize", onResize, { passive: true });
    window.addEventListener("keydown", onEsc);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onEsc);
    };
  }, [open, options.length]);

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
        className={`inline-flex items-center justify-between gap-2 h-9 px-3 rounded-full text-xs font-medium border border-[var(--wp-line)] bg-[var(--wp-card)] text-[var(--wp-text)] hover:bg-[var(--wp-surface-hover)] transition-all cursor-pointer active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
      >
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {icon && <span className="shrink-0 opacity-75">{icon}</span>}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 opacity-70 transition-transform duration-200 ${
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
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 sm:py-2 rounded-xl text-xs text-left transition-all cursor-pointer ${
                      active
                        ? "bg-white/85 dark:bg-white/15 text-[#0B2545] dark:text-[#96CCDE] font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_2px_8px_-2px_rgba(11,37,69,0.12)]"
                        : "text-[#0B2545]/85 dark:text-slate-100 hover:bg-white/55 dark:hover:bg-white/10 font-medium"
                    }`}
                  >
                    <span className="leading-snug break-words">{opt.label}</span>
                    {active && <Check className="w-3.5 h-3.5 shrink-0 text-[#0B2545] dark:text-[#96CCDE]" />}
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
