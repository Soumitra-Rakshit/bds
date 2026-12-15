"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCMS } from "@/context/CMSContext";
import { siteContent } from "@/content/siteContent";
import {
  Sun,
  Moon,
  Home,
  Info,
  CalendarDays,
  Bell,
  Users,
  BookOpen,
  Headphones,
  type LucideIcon,
} from "lucide-react";
import { haptics } from "@/lib/haptics";
import { announceNavigation } from "./NavigationWatchdog";
import BDSBrandLogo from "./BDSBrandLogo";

const NAV_ICON_MAP: Record<string, LucideIcon> = {
  home: Home,
  about: Info,
  tournaments: CalendarDays,
  notices: Bell,
  leadership: Users,
  resources: BookOpen,
  contact: Headphones,
};

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const { brand } = useCMS();
  const [isDark, setIsDark] = useState(false);
  const pillRef = React.useRef<HTMLDivElement>(null);
  const mobilePillBgRef = React.useRef<HTMLDivElement>(null);
  const brandLogoRef = React.useRef<HTMLDivElement>(null);
  const brandTextRef = React.useRef<HTMLDivElement>(null);
  const mobileThemeWrapRef = React.useRef<HTMLDivElement>(null);
  const isDraggingNavRef = React.useRef(false);
  const [activeHref, setActiveHref] = useState<string>(pathname);
  const [gliderStyle, setGliderStyle] = useState({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    opacity: 0,
  });
  const isManualNavRef = React.useRef(false);
  const manualNavTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  // Desktop draggable glider state
  const desktopNavRef = React.useRef<HTMLElement>(null);
  const [isDraggingNav, setIsDraggingNav] = useState(false);
  const [desktopScrolled, setDesktopScrolled] = useState(false);
  const [desktopNavCollapsed, setDesktopNavCollapsed] = useState(false);
  const desktopNavHoveredRef = React.useRef(false);
  const [dragGlider, setDragGlider] = useState<{ left: number; width: number } | null>(null);
  const [previewHref, setPreviewHref] = useState<string | null>(null);
  const isPointerDownRef = React.useRef(false);
  const hasDraggedRef = React.useRef(false);
  const suppressClickRef = React.useRef(false);
  const startXRef = React.useRef(0);
  const navLeftRef = React.useRef(0);
  const grabOffsetRef = React.useRef(0);
  const navItemsRectsRef = React.useRef<
    { href: string; left: number; width: number; center: number }[]
  >([]);
  const previewHrefRef = React.useRef<string | null>(null);

  useEffect(() => {
    isDraggingNavRef.current = isDraggingNav;
  }, [isDraggingNav]);

  useEffect(() => {
    const applyResolvedTheme = () => {
      try {
        const saved = localStorage.getItem("bds-theme");
        const isDarkTheme =
          saved === "dark"
            ? true
            : saved === "light"
            ? false
            : window.matchMedia?.("(prefers-color-scheme: dark)")?.matches ?? false;
        document.documentElement.classList.remove(isDarkTheme ? "light" : "dark");
        document.documentElement.classList.add(isDarkTheme ? "dark" : "light");
      } catch {}
    };
    applyResolvedTheme();

    const mql = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onSystemThemeChange = () => {
      try {
        const saved = localStorage.getItem("bds-theme");
        if (saved !== "dark" && saved !== "light") {
          applyResolvedTheme();
        }
      } catch {}
    };
    mql?.addEventListener?.("change", onSystemThemeChange);

    const syncDark = () => {
      const dark = document.documentElement.classList.contains("dark");
      setIsDark(dark);
    };
    syncDark();
    const obs = new MutationObserver(syncDark);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      obs.disconnect();
      mql?.removeEventListener?.("change", onSystemThemeChange);
    };
  }, []);

  // Continuous spring-damped top-proximity header zoom (desktop) & scroll-dissolving oval pill (mobile/tablet)
  useEffect(() => {
    const el = pillRef.current;
    if (!el) return;

    let rafId = 0;
    let lastTs = 0;
    let isCompact = window.innerWidth < 1024;
    let smoothP = Math.max(0, Math.min(1, (window.scrollY || 0) / 88));
    let targetP = smoothP;
    let mobileGoal = (window.scrollY || 0) > 12 ? 1 : 0;
    let mobileSmoothP = mobileGoal;
    let themeHideGoal = 0;
    let themeHideSmoothP = 0;
    let scrollStopTimer: ReturnType<typeof setTimeout> | null = null;

    const applyTransform = (p: number, mp: number, thp: number) => {
      if (!pillRef.current) return;
      const bgEl = mobilePillBgRef.current;

      if (isCompact) {
        const bgOp = Math.max(0, Math.min(1, 1 - mp));
        const sx = 1 - 0.024 * mp;
        const sy = 1 - 0.14 * mp;
        const by = -3.5 * mp;
        if (bgEl) {
          bgEl.style.opacity = bgOp.toFixed(3);
          bgEl.style.transform = `translate3d(0, ${by.toFixed(2)}px, 0) scale3d(${sx.toFixed(4)}, ${sy.toFixed(4)}, 1)`;
          bgEl.style.visibility = bgOp <= 0.004 ? "hidden" : "visible";
        }
        if (brandTextRef.current) {
          const textOp = Math.max(0, Math.min(1, 1 - mp * 1.25));
          brandTextRef.current.style.opacity = textOp.toFixed(3);
          brandTextRef.current.style.transform = `translate3d(${(-14 * mp).toFixed(2)}px, 0, 0) scale(${(1 - 0.04 * mp).toFixed(4)})`;
          brandTextRef.current.style.visibility = textOp <= 0.01 ? "hidden" : "visible";
          brandTextRef.current.style.pointerEvents = mp > 0.4 ? "none" : "auto";
        }
        if (brandLogoRef.current) {
          brandLogoRef.current.style.transform = `translate3d(${(-10 * mp).toFixed(2)}px, 0, 0) scale(${(1 - 0.11 * mp).toFixed(4)})`;
          brandLogoRef.current.style.setProperty("--logo-rim-op", mp.toFixed(3));
        }
        if (mobileThemeWrapRef.current) {
          const btnOp = Math.max(0, Math.min(1, 1 - thp));
          const btnScale = (1 - 0.12 * mp) * (1 - 0.24 * thp);
          const btnX = 10 * mp + 14 * thp;
          mobileThemeWrapRef.current.style.opacity = btnOp.toFixed(3);
          mobileThemeWrapRef.current.style.transform = `translate3d(${btnX.toFixed(2)}px, 0, 0) scale(${btnScale.toFixed(4)})`;
          mobileThemeWrapRef.current.style.pointerEvents = btnOp <= 0.15 ? "none" : "auto";
          mobileThemeWrapRef.current.style.visibility = btnOp <= 0.008 ? "hidden" : "visible";
        }
        const contentDy = -2.0 * mp;
        pillRef.current.style.transform = `translate3d(0, ${contentDy.toFixed(2)}px, 0)`;
        pillRef.current.style.opacity = "1";
        return;
      }

      if (bgEl) {
        bgEl.style.opacity = "1";
        bgEl.style.transform = "none";
        bgEl.style.visibility = "visible";
      }
      if (brandTextRef.current) {
        brandTextRef.current.style.opacity = "";
        brandTextRef.current.style.transform = "";
        brandTextRef.current.style.visibility = "";
        brandTextRef.current.style.pointerEvents = "";
      }
      if (brandLogoRef.current) {
        brandLogoRef.current.style.transform = "none";
        brandLogoRef.current.style.setProperty("--logo-rim-op", "0");
      }
      if (mobileThemeWrapRef.current) {
        mobileThemeWrapRef.current.style.opacity = "1";
        mobileThemeWrapRef.current.style.transform = "none";
        mobileThemeWrapRef.current.style.pointerEvents = "auto";
        mobileThemeWrapRef.current.style.visibility = "visible";
      }

      if (p <= 0.0008) {
        pillRef.current.style.transform = "translate3d(0, 0, 0) scale(1)";
        pillRef.current.style.opacity = "1";
        return;
      }
      const dy = -3.0 * p;
      const sc = 1 - 0.062 * p;
      const op = 1 - 0.025 * p;
      pillRef.current.style.transform = `translate3d(0, ${dy.toFixed(2)}px, 0) scale(${sc.toFixed(4)})`;
      pillRef.current.style.opacity = op.toFixed(3);
    };

    const tick = (now: number) => {
      if (!lastTs) lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (isCompact) {
        const alpha = 1 - Math.exp(-15.0 * dt);
        const thAlpha = 1 - Math.exp(-16.0 * dt);
        mobileSmoothP += (mobileGoal - mobileSmoothP) * alpha;
        themeHideSmoothP += (themeHideGoal - themeHideSmoothP) * thAlpha;
        if (
          Math.abs(mobileGoal - mobileSmoothP) < 0.0025 &&
          Math.abs(themeHideGoal - themeHideSmoothP) < 0.0025
        ) {
          mobileSmoothP = mobileGoal;
          themeHideSmoothP = themeHideGoal;
          applyTransform(smoothP, mobileSmoothP, themeHideSmoothP);
          rafId = 0;
          lastTs = 0;
          return;
        }
        applyTransform(smoothP, mobileSmoothP, themeHideSmoothP);
        rafId = window.requestAnimationFrame(tick);
        return;
      }

      const goal = isDraggingNavRef.current ? 0 : targetP;
      const alpha = 1 - Math.exp(-22.0 * dt);
      smoothP += (goal - smoothP) * alpha;

      if (Math.abs(goal - smoothP) < 0.0025) {
        smoothP = goal;
        applyTransform(smoothP, mobileSmoothP, themeHideSmoothP);
        rafId = 0;
        lastTs = 0;
        return;
      }

      applyTransform(smoothP, mobileSmoothP, themeHideSmoothP);
      rafId = window.requestAnimationFrame(tick);
    };

    const schedule = () => {
      const y = Math.max(0, window.scrollY || 0);
      if (isCompact) {
        if (y > 12) {
          mobileGoal = 1;
          themeHideGoal = 1;
        } else if (y <= 8) {
          if (scrollStopTimer) {
            clearTimeout(scrollStopTimer);
            scrollStopTimer = null;
          }
          mobileGoal = 0;
          themeHideGoal = 0;
        }
        if (
          (Math.abs(mobileGoal - mobileSmoothP) > 0.0008 ||
            Math.abs(themeHideGoal - themeHideSmoothP) > 0.0008) &&
          !rafId
        ) {
          lastTs = 0;
          rafId = window.requestAnimationFrame(tick);
        }
        return;
      }
      const raw = Math.min(1, y / 88);
      targetP = raw * raw * (3 - 2 * raw);

      if (y > 24) {
        setDesktopScrolled(true);
        if (!desktopNavHoveredRef.current && !isDraggingNavRef.current) {
          setDesktopNavCollapsed(true);
        }
      } else if (y <= 12) {
        setDesktopScrolled(false);
        setDesktopNavCollapsed(false);
      }

      const goal = isDraggingNavRef.current ? 0 : targetP;
      if (Math.abs(goal - smoothP) > 0.0008 && !rafId) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      isCompact = window.innerWidth < 1024;
      if (isCompact) {
        setDesktopScrolled(false);
        setDesktopNavCollapsed(false);
      }
      applyTransform(smoothP, mobileSmoothP, themeHideSmoothP);
    };

    applyTransform(smoothP, mobileSmoothP, themeHideSmoothP);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      if (scrollStopTimer) clearTimeout(scrollStopTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isDraggingNav]);

  const toggleTheme = () => {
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

  // Sync activeHref with pathname, hash, and scroll-spy for #about
  useEffect(() => {
    if (pathname !== "/") {
      setActiveHref(pathname);
      return;
    }

    let observer: IntersectionObserver | null = null;
    let scrollRafId: number | null = null;
    const aboutSection = document.getElementById("about");

    const checkHashAndScroll = () => {
      if (isManualNavRef.current) return;

      if (window.scrollY < 200) {
        setActiveHref("/");
        return;
      }

      if (aboutSection) {
        const rect = aboutSection.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.65 && rect.bottom >= 120) {
          setActiveHref("/#about");
          return;
        }
      }

      if (window.location.hash === "#about") {
        setActiveHref("/#about");
      }
    };

    const onScrollThrottled = () => {
      if (scrollRafId !== null) return;
      scrollRafId = window.requestAnimationFrame(() => {
        scrollRafId = null;
        checkHashAndScroll();
      });
    };

    if (aboutSection && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (isManualNavRef.current) return;
          const entry = entries[0];
          if (entry.isIntersecting && window.scrollY >= 250) {
            setActiveHref("/#about");
          } else if (window.scrollY < 250) {
            setActiveHref("/");
          }
        },
        { rootMargin: "-80px 0px -25% 0px", threshold: [0.1, 0.3, 0.6] }
      );
      observer.observe(aboutSection);
    }

    if (window.location.hash === "#about") {
      setActiveHref("/#about");
      isManualNavRef.current = true;
      if (aboutSection) {
        setTimeout(() => {
          aboutSection.scrollIntoView({ behavior: "smooth", block: "start" });
          isManualNavRef.current = false;
        }, 150);
      } else {
        setTimeout(() => {
          isManualNavRef.current = false;
        }, 500);
      }
    } else {
      checkHashAndScroll();
    }

    window.addEventListener("scroll", onScrollThrottled, { passive: true });
    window.addEventListener("hashchange", checkHashAndScroll);

    return () => {
      if (observer) observer.disconnect();
      if (scrollRafId !== null) window.cancelAnimationFrame(scrollRafId);
      window.removeEventListener("scroll", onScrollThrottled);
      window.removeEventListener("hashchange", checkHashAndScroll);
      if (manualNavTimerRef.current) clearTimeout(manualNavTimerRef.current);
    };
  }, [pathname]);

  useIsomorphicLayoutEffect(() => {
    const rawTarget = isDraggingNav && previewHref ? previewHref : activeHref;
    const targetNavHref = rawTarget === "/events" ? "/tournaments" : rawTarget;
    const updateGlider = () => {
      if (!desktopNavRef.current) return;
      const activeBtn = desktopNavRef.current.querySelector(
        `[data-nav-href="${targetNavHref}"]`
      ) as HTMLElement | null;
      if (activeBtn && activeBtn.offsetWidth > 0) {
        setGliderStyle({
          left: activeBtn.offsetLeft,
          top: activeBtn.offsetTop,
          width: activeBtn.offsetWidth,
          height: activeBtn.offsetHeight,
          opacity: 1,
        });
      } else {
        setGliderStyle((prev) => ({ ...prev, opacity: 0 }));
      }
    };

    let cancelled = false;
    updateGlider();
    const rafId = requestAnimationFrame(updateGlider);
    const timeoutId = setTimeout(updateGlider, 60);
    const timeoutId2 = setTimeout(updateGlider, 220);
    const timeoutId3 = setTimeout(updateGlider, 370);
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined" && desktopNavRef.current) {
      ro = new ResizeObserver(updateGlider);
      ro.observe(desktopNavRef.current);
      const activeBtn = desktopNavRef.current.querySelector(`[data-nav-href="${targetNavHref}"]`) as HTMLElement | null;
      if (activeBtn) ro.observe(activeBtn);
    }
    if (typeof document !== "undefined" && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!cancelled) updateGlider();
      }).catch(() => {});
    }
    window.addEventListener("resize", updateGlider);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      clearTimeout(timeoutId2);
      clearTimeout(timeoutId3);
      ro?.disconnect();
      window.removeEventListener("resize", updateGlider);
    };
  }, [activeHref, isDraggingNav, previewHref, desktopNavCollapsed]);

  const handleNavClick = (href: string, e: React.MouseEvent) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      return;
    }

    setActiveHref(href);
    isManualNavRef.current = true;
    if (manualNavTimerRef.current) clearTimeout(manualNavTimerRef.current);
    manualNavTimerRef.current = setTimeout(() => {
      isManualNavRef.current = false;
    }, 1800);

    if (href === "/#about") {
      if (pathname === "/") {
        e.preventDefault();
        const aboutEl = document.getElementById("about");
        if (aboutEl) {
          aboutEl.scrollIntoView({ behavior: "smooth", block: "start" });
          window.history.pushState(null, "", "/#about");
        }
      }
    } else if (href === "/") {
      if (pathname === "/") {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
        window.history.pushState(null, "", "/");
      }
    }
  };

  const handleNavPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0 || !desktopNavRef.current) return;
    const navRect = desktopNavRef.current.getBoundingClientRect();
    const btns = Array.from(
      desktopNavRef.current.querySelectorAll<HTMLElement>("[data-nav-href]")
    );
    navItemsRectsRef.current = btns.map((b) => ({
      href: b.dataset.navHref || "/",
      left: b.offsetLeft,
      width: b.offsetWidth,
      center: b.offsetLeft + b.offsetWidth / 2,
    }));

    const pointerXInNav = e.clientX - navRect.left;
    const insideActivePill =
      pointerXInNav >= gliderStyle.left &&
      pointerXInNav <= gliderStyle.left + gliderStyle.width;
    grabOffsetRef.current = insideActivePill
      ? pointerXInNav - gliderStyle.left
      : (gliderStyle.width || 64) / 2;

    isPointerDownRef.current = true;
    hasDraggedRef.current = false;
    startXRef.current = e.clientX;
    navLeftRef.current = navRect.left;
    previewHrefRef.current = activeHref;
    setPreviewHref(activeHref);
  };

  const handleNavPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!isPointerDownRef.current || !desktopNavRef.current) return;
    const dx = e.clientX - startXRef.current;
    if (!hasDraggedRef.current && Math.abs(dx) > 4) {
      hasDraggedRef.current = true;
      setIsDraggingNav(true);
      try {
        desktopNavRef.current.setPointerCapture(e.pointerId);
      } catch {}
    }
    if (!hasDraggedRef.current) return;

    const items = navItemsRectsRef.current;
    if (!items.length) return;
    const firstLeft = items[0].left;
    const last = items[items.length - 1];
    const lastRight = last.left + last.width;

    const pointerXInNav = e.clientX - navLeftRef.current;
    let closest = items[0];
    let minDist = Infinity;
    for (const item of items) {
      const d = Math.abs(pointerXInNav - item.center);
      if (d < minDist) {
        minDist = d;
        closest = item;
      }
    }

    const rawLeft = pointerXInNav - grabOffsetRef.current;
    const clampedLeft = Math.max(firstLeft, Math.min(lastRight - closest.width, rawLeft));
    setDragGlider({ left: clampedLeft, width: closest.width });

    if (closest.href !== previewHrefRef.current) {
      previewHrefRef.current = closest.href;
      setPreviewHref(closest.href);
      haptics.selection();
    }
  };

  const handleNavPointerUpOrCancel = (e: React.PointerEvent<HTMLElement>) => {
    if (!isPointerDownRef.current) return;
    isPointerDownRef.current = false;
    if (desktopNavRef.current && hasDraggedRef.current) {
      try {
        desktopNavRef.current.releasePointerCapture(e.pointerId);
      } catch {}
    }

    const didDrag = hasDraggedRef.current;
    const targetHref = previewHrefRef.current;
    setIsDraggingNav(false);
    setDragGlider(null);
    setPreviewHref(null);

    if (didDrag && targetHref) {
      suppressClickRef.current = true;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 150);

      haptics.light();
      setActiveHref(targetHref);
      isManualNavRef.current = true;
      if (manualNavTimerRef.current) clearTimeout(manualNavTimerRef.current);
      manualNavTimerRef.current = setTimeout(() => {
        isManualNavRef.current = false;
      }, 1800);

      if (targetHref === "/#about" && pathname === "/") {
        const aboutEl = document.getElementById("about");
        if (aboutEl) {
          aboutEl.scrollIntoView({ behavior: "smooth", block: "start" });
          window.history.pushState(null, "", "/#about");
        }
      } else if (targetHref === "/" && pathname === "/") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        window.history.pushState(null, "", "/");
      } else if (targetHref !== activeHref) {
        announceNavigation(targetHref);
        router.push(targetHref);
      }
    }
  };

  return (
    <>
      <header
        className="sticky top-[calc(env(safe-area-inset-top,0px)+0.5rem)] lg:top-4 z-40 w-full max-w-7xl mx-auto px-4 lg:px-8"
      >
        <div
          ref={pillRef}
          className={`duds-pill-nav rounded-full w-full mx-auto px-4 py-2.5 min-h-[60px] flex items-center justify-between lg:shadow-md relative ${
            !desktopScrolled
              ? "lg:max-w-[1216px] lg:px-7 lg:py-3.5 lg:min-h-[72px]"
              : desktopNavCollapsed
              ? "lg:max-w-[320px] lg:px-3 lg:py-1.5 lg:min-h-[52px] lg:gap-2.5"
              : "lg:max-w-[540px] lg:px-4 lg:py-1.5 lg:min-h-[52px] lg:gap-3"
          }`}
        >
          {/* Mobile & Tablet Decoupled Oval Pill Background (dissolves cleanly on scroll) */}
          <div
            ref={mobilePillBgRef}
            aria-hidden="true"
            className="duds-mobile-pill-bg lg:hidden absolute inset-0 rounded-full pointer-events-none will-change-[transform,opacity]"
          >
            <div className="apple-glass-grain absolute inset-0 bg-grainy-noise rounded-full pointer-events-none" />
          </div>

          <div
            aria-hidden="true"
            className="hidden lg:block dock-shader-rim"
          >
            <span className="dock-shader-rotor" />
          </div>
          <div
            className="hidden lg:block apple-glass-grain absolute inset-0 bg-grainy-noise rounded-full pointer-events-none"
            aria-hidden="true"
          />

          <Link
            href="/"
            prefetch={true}
            className={`relative z-10 flex items-center gap-2.5 ${
              desktopScrolled ? "lg:gap-0" : "lg:gap-3"
            } group shrink-0 min-w-0 transition-[gap] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]`}
          >
            <div
              ref={brandLogoRef}
              style={{ ["--logo-rim-op" as string]: 0 } as React.CSSProperties}
              className="bds-logo-scroll-rim relative z-20 shrink-0 transition-transform duration-200 group-hover:scale-105 will-change-transform"
            >
              <BDSBrandLogo
                className={`w-9 h-9 sm:w-10 sm:h-10 aspect-square transition-[width,height] duration-300 ${
                  desktopScrolled ? "lg:w-9 lg:h-9" : "lg:w-11 lg:h-11"
                }`}
                size={48}
                priority
              />
              <span aria-hidden="true" className="bds-logo-border-rim">
                <span className="bds-logo-border-slide" />
              </span>
            </div>
            <div
              ref={brandTextRef}
              className={`flex flex-col justify-center min-w-0 will-change-[transform,opacity] lg:overflow-hidden lg:transition-all lg:duration-400 lg:ease-[cubic-bezier(0.22,1,0.36,1)] ${
                desktopScrolled
                  ? "lg:max-w-0 lg:opacity-0 lg:-translate-x-5 lg:pointer-events-none"
                  : "lg:max-w-[360px] lg:opacity-100 lg:translate-x-0"
              }`}
            >
              <div className="font-bold text-[13px] lg:text-[15.5px] xl:text-[16px] tracking-tight text-[#0B2545] dark:text-white uppercase font-sans leading-tight truncate">
                <span>{brand.name}</span>
              </div>
              <div className="text-[11px] lg:text-[12px] xl:text-[12.5px] text-[#293581] dark:text-[#96CCDE] font-bold tracking-normal font-editorial-bn leading-tight mt-0.5 whitespace-nowrap drop-shadow-[0_0_8px_rgba(67,116,218,0.28)] dark:drop-shadow-[0_0_10px_rgba(150,204,222,0.45)]">
                {brand.sloganBn}
              </div>
            </div>
          </Link>

          <div className={`hidden lg:flex items-center shrink-0 ${desktopScrolled ? "gap-2" : "gap-2 xl:gap-3"}`}>
            <nav
              ref={desktopNavRef}
              onMouseEnter={() => {
                desktopNavHoveredRef.current = true;
                setDesktopNavCollapsed(false);
              }}
              onMouseLeave={() => {
                desktopNavHoveredRef.current = false;
                if (window.scrollY > 24 && !isDraggingNavRef.current) {
                  setDesktopNavCollapsed(true);
                }
              }}
              onPointerDown={handleNavPointerDown}
              onPointerMove={handleNavPointerMove}
              onPointerUp={handleNavPointerUpOrCancel}
              onPointerCancel={handleNavPointerUpOrCancel}
              onDragStart={(e) => e.preventDefault()}
              className={`desktop-nav relative flex items-center ${
                desktopNavCollapsed ? "gap-0" : "gap-0.5 xl:gap-1"
              } text-[14px] xl:text-[14.5px] font-semibold text-slate-700 dark:text-slate-200 p-1 rounded-full bg-slate-900/[0.04] dark:bg-[#091224]/65 border border-slate-900/[0.06] dark:border-[#96CCDE]/12 select-none cursor-grab active:cursor-grabbing transition-all duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isDraggingNav ? "is-dragging" : ""
              }`}
            >
              <div
                id="desktop-pill-glider"
                style={{
                  transform: `translate3d(${gliderStyle.left}px, 0, 0)`,
                  top: `${gliderStyle.top}px`,
                  width: `${gliderStyle.width}px`,
                  height: `${gliderStyle.height}px`,
                  opacity: gliderStyle.opacity,
                }}
              />

              {siteContent.navigation.map((item) => {
                const currentHref =
                  isDraggingNav && previewHref ? previewHref : activeHref;
                const isActive =
                  currentHref === item.href ||
                  (item.href === "/tournaments" && currentHref === "/events");
                const IconComp = NAV_ICON_MAP[item.id] || Info;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch={true}
                    draggable={false}
                    data-nav-href={item.href}
                    title={item.label}
                    aria-label={item.label}
                    onClick={(e) => handleNavClick(item.href, e)}
                    className={`relative min-h-[36px] flex items-center justify-center rounded-full whitespace-nowrap transition-all duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] overflow-hidden ${
                      isActive
                        ? "z-20 px-3.5 py-1.5 gap-1.5 text-[#293581] dark:text-white font-bold tracking-tight"
                        : desktopNavCollapsed
                        ? "z-10 w-0 min-w-0 h-9 p-0 opacity-0 scale-50 pointer-events-none"
                        : "z-10 w-9 h-9 opacity-100 scale-100 text-slate-600 dark:text-slate-300 hover:text-[#4374DA] dark:hover:text-[#96CCDE] font-medium"
                    }`}
                  >
                    <IconComp className="w-4 h-4 shrink-0" strokeWidth={1.85} />
                    {isActive && (
                      <span className="animate-[smoothPageFadeIn_180ms_ease]">
                        {item.label}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div
              className={`w-px bg-slate-300/80 dark:bg-white/15 shrink-0 transition-all duration-300 ${
                desktopScrolled ? "h-5 mx-0" : "h-6 mx-0.5 xl:mx-1"
              }`}
            />

            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className={`bds-icon-shader-rim rounded-full flex items-center justify-center bg-white/85 hover:bg-white dark:bg-[#101d38]/85 dark:hover:bg-[#162749] text-slate-700 dark:text-slate-200 shadow-xs border border-slate-200/80 dark:border-[#96CCDE]/15 hover:scale-105 active:scale-90 transition-all duration-300 shrink-0 cursor-pointer ${
                desktopScrolled ? "w-9 h-9" : "w-10 h-10"
              }`}
            >
              <span className="relative w-4 h-4 flex items-center justify-center">
                <Sun
                  className={`w-4 h-4 text-[#4374DA] absolute transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    isDark ? "opacity-0 rotate-90 scale-50" : "opacity-100 rotate-0 scale-100"
                  }`}
                />
                <Moon
                  className={`w-4 h-4 text-[#96CCDE] absolute transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    isDark ? "opacity-100 rotate-0 scale-100" : "opacity-0 -rotate-90 scale-50"
                  }`}
                />
              </span>
            </button>
          </div>

          <div ref={mobileThemeWrapRef} className="relative z-10 flex lg:hidden items-center shrink-0 will-change-transform">
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="bds-icon-shader-rim w-10 h-10 rounded-full flex items-center justify-center bg-white/85 hover:bg-white dark:bg-[#101d38]/85 dark:hover:bg-[#162749] text-slate-700 dark:text-slate-200 shadow-xs border border-slate-200/80 dark:border-[#96CCDE]/15 hover:scale-105 active:scale-90 transition-all duration-300 shrink-0 cursor-pointer"
            >
              <span className="relative w-4 h-4 flex items-center justify-center">
                <Sun
                  className={`w-4 h-4 text-[#4374DA] absolute transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    isDark ? "opacity-0 rotate-90 scale-50" : "opacity-100 rotate-0 scale-100"
                  }`}
                />
                <Moon
                  className={`w-4 h-4 text-[#96CCDE] absolute transition-all duration-500 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                    isDark ? "opacity-100 rotate-0 scale-100" : "opacity-0 -rotate-90 scale-50"
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>
    </>
  );
}

export default React.memo(Header);
