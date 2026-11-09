"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCMS } from "@/context/CMSContext";
import { siteContent } from "@/content/siteContent";
import { Sun, Moon } from "lucide-react";
import { useAppleGlassScroll } from "@/hooks/useAppleGlassScroll";
import { haptics } from "@/lib/haptics";
import BDSBrandLogo from "./BDSBrandLogo";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export default function Header() {
  const pathname = usePathname();
  const { brand } = useCMS();
  const [isDark, setIsDark] = useState(false);
  const glassState = useAppleGlassScroll({ topThreshold: 12, deltaThreshold: 6 });
  const [activeHref, setActiveHref] = useState<string>(pathname);
  const [gliderStyle, setGliderStyle] = useState({ left: 0, top: 0, width: 0, height: 0, opacity: 0 });
  const isManualNavRef = React.useRef(false);
  const manualNavTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const isDarkMode = document.documentElement.classList.contains("dark");
    setIsDark(isDarkMode);
  }, []);

  const toggleTheme = () => {
    haptics.medium();
    const html = document.documentElement;
    if (html.classList.contains("dark")) {
      html.classList.remove("dark");
      html.classList.add("light");
      setIsDark(false);
    } else {
      html.classList.remove("light");
      html.classList.add("dark");
      setIsDark(true);
    }
  };

  // Sync activeHref with pathname, hash, and scroll-spy for #about
  useEffect(() => {
    if (pathname !== "/") {
      setActiveHref(pathname);
      return;
    }

    // On homepage: setup IntersectionObserver and scroll tracking for #about and Home
    let observer: IntersectionObserver | null = null;
    const aboutSection = document.getElementById("about");

    const checkHashAndScroll = () => {
      if (isManualNavRef.current) return;

      if (window.scrollY < 200) {
        setActiveHref("/");
        return;
      }

      if (aboutSection) {
        const rect = aboutSection.getBoundingClientRect();
        // Section is in viewing area if top is near header or section occupies viewport
        if (rect.top <= window.innerHeight * 0.65 && rect.bottom >= 120) {
          setActiveHref("/#about");
          return;
        }
      }

      const hash = window.location.hash;
      if (hash === "#about") {
        setActiveHref("/#about");
      }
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

    window.addEventListener("scroll", checkHashAndScroll, { passive: true });
    window.addEventListener("hashchange", checkHashAndScroll);

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener("scroll", checkHashAndScroll);
      window.removeEventListener("hashchange", checkHashAndScroll);
      if (manualNavTimerRef.current) clearTimeout(manualNavTimerRef.current);
    };
  }, [pathname]);

  useIsomorphicLayoutEffect(() => {
    const updateGlider = () => {
      const activeBtn = document.querySelector(`[data-nav-href="${activeHref}"]`) as HTMLElement;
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

    updateGlider();
    const rafId = requestAnimationFrame(updateGlider);
    const timeoutId = setTimeout(updateGlider, 60);
    window.addEventListener("resize", updateGlider);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      window.removeEventListener("resize", updateGlider);
    };
  }, [activeHref]);

  const handleNavClick = (href: string, e: React.MouseEvent) => {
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

  return (
    <>
      {/* 🍏 Dynamic Content Blur Near Header — Compact Spread & Only Active When Scrolling Starts */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 left-0 right-0 h-[76px] sm:h-[82px] lg:hidden z-30 overflow-hidden transition-opacity duration-300 ease-out ${
          glassState === "top" ? "opacity-0" : "opacity-100"
        }`}
      >
        {/* Step 1: Soft approach blur (6px) */}
        <div className="absolute inset-0 apple-blur-step-1" />
        {/* Step 2: Medium proximity blur (14px) */}
        <div className="absolute inset-0 apple-blur-step-2" />
        {/* Step 3: Full frosted blur (26px) right behind header */}
        <div className="absolute inset-0 apple-blur-step-3" />
        {/* Diffusion tint that melts content smoothly into background */}
        <div className="absolute inset-0 apple-blur-tint" />
        {/* Fine monochromatic grain */}
        <div className="absolute inset-0 bg-grainy-noise opacity-15 [mask-image:linear-gradient(to_bottom,black_50%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,black_50%,transparent_100%)]" />
      </div>

      <header
        data-glass-state={glassState}
        className="sticky top-2 sm:top-3 md:top-4 z-40 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 transition-all duration-300"
      >
        <div
          data-glass-state={glassState}
          className="duds-pill-nav apple-glass-header apple-glass-surface rounded-full w-full px-4 sm:px-6 lg:px-7 py-2.5 sm:py-3 lg:py-3.5 min-h-[60px] sm:min-h-[68px] lg:min-h-[72px] flex items-center justify-between shadow-md relative"
        >
          {/* Subtle Monochromatic Noise Texture with Dynamic Scroll Opacity */}
          <div
            className="apple-glass-grain absolute inset-0 bg-grainy-noise rounded-full pointer-events-none"
            aria-hidden="true"
          />

          {/* Brand Left with Dynamic Light/Dark Official BDS Logo */}
          <Link href="/" prefetch={true} className="flex items-center gap-2.5 sm:gap-3 group shrink-0 min-w-0">
            {/* Static Dignified Header Logo (No Float) with Exact Optical Proportions */}
            <div className="shrink-0 transition-transform duration-200 group-hover:scale-105">
              <BDSBrandLogo
                className="h-9 sm:h-10 lg:h-11 w-auto aspect-[565/728]"
                size={52}
                priority
              />
            </div>
            <div className="flex flex-col justify-center min-w-0">
              <div className="font-bold text-[12px] sm:text-[13.5px] md:text-[14px] lg:text-[14.5px] xl:text-[15px] tracking-tight text-[#0B2545] dark:text-white uppercase font-sans leading-tight truncate">
                <span>{brand.name}</span>
              </div>
              <div className="text-[10.5px] sm:text-[11px] lg:text-[11.5px] xl:text-[12px] text-rose-600 dark:text-rose-400 font-semibold tracking-normal font-editorial-bn leading-tight mt-0.5 whitespace-nowrap">
                {brand.sloganBn}
              </div>
            </div>
          </Link>

          {/* Right Section: Desktop Navigation Links + Dark Mode Toggle */}
          <div className="hidden lg:flex items-center gap-2 xl:gap-3 shrink-0">
            {/* Navigation Links with Glider */}
            <nav className="desktop-nav relative flex items-center gap-0.5 xl:gap-1 text-[13px] xl:text-[13.5px] font-semibold text-slate-700 dark:text-slate-200 p-1 rounded-full bg-slate-900/[0.04] dark:bg-white/[0.05] border border-slate-900/[0.06] dark:border-white/[0.08]">
              <div
                id="desktop-pill-glider"
                style={{
                  transform: `translateX(${gliderStyle.left}px)`,
                  top: `${gliderStyle.top}px`,
                  width: `${gliderStyle.width}px`,
                  height: `${gliderStyle.height}px`,
                  opacity: gliderStyle.opacity,
                }}
              />

              {siteContent.navigation.map((item) => {
                const isActive = activeHref === item.href;
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    prefetch={true}
                    data-nav-href={item.href}
                    onClick={(e) => handleNavClick(item.href, e)}
                    className={`relative z-10 px-3.5 xl:px-4 py-1.5 min-h-[36px] flex items-center justify-center rounded-full whitespace-nowrap transition-colors duration-200 ${
                      isActive
                        ? "text-[#293581] dark:text-white font-bold tracking-tight"
                        : "text-slate-600 dark:text-slate-300 hover:text-[#4374DA] dark:hover:text-[#96CCDE] font-medium"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            {/* Subtle Vertical Divider between Nav and Theme Toggle */}
            <div className="w-px h-6 bg-slate-300/80 dark:bg-white/15 mx-0.5 xl:mx-1 shrink-0" />

            {/* Theme Toggle (Desktop) */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="w-10 h-10 rounded-full flex items-center justify-center bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 shadow-xs border border-slate-200/80 dark:border-white/10 active:scale-95 transition shrink-0 cursor-pointer"
            >
              {isDark ? <Moon className="w-4 h-4 text-[#96CCDE]" /> : <Sun className="w-4 h-4 text-[#4374DA]" />}
            </button>
          </div>

          {/* Theme Toggle (Mobile Only) */}
          <div className="flex lg:hidden items-center shrink-0">
            <button
              onClick={toggleTheme}
              aria-label="Toggle Theme"
              className="w-10 h-10 rounded-full flex items-center justify-center bg-white/80 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 shadow-xs border border-slate-200/80 dark:border-white/10 active:scale-95 transition shrink-0 cursor-pointer"
            >
              {isDark ? <Moon className="w-4 h-4 text-[#96CCDE]" /> : <Sun className="w-4 h-4 text-[#4374DA]" />}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
