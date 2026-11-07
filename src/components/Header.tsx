"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCMS } from "@/context/CMSContext";
import { siteContent } from "@/content/siteContent";
import { Sun, Moon } from "lucide-react";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? React.useLayoutEffect : React.useEffect;

export default function Header() {
  const pathname = usePathname();
  const { brand } = useCMS();
  const [isDark, setIsDark] = useState(false);
  const [activeHref, setActiveHref] = useState<string>(pathname);
  const [gliderStyle, setGliderStyle] = useState({ left: 0, width: 0, opacity: 0 });
  const isManualNavRef = React.useRef(false);
  const manualNavTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const isDarkMode = document.documentElement.classList.contains("dark");
    setIsDark(isDarkMode);
  }, []);

  const toggleTheme = () => {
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
          width: activeBtn.offsetWidth,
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
    <header className="sticky top-2.5 sm:top-4 z-40 max-w-5xl mx-auto px-3 sm:px-4 transition-all duration-200">
      <div className="duds-pill-nav rounded-full px-3.5 sm:px-4 py-1.5 sm:py-2 flex items-center justify-between shadow-md">
        {/* Brand Left */}
        <Link href="/" prefetch={true} className="flex items-center gap-2 sm:gap-2.5 group shrink-0">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-[#0B2545] to-[#134074] flex items-center justify-center text-amber-300 shadow-md border border-amber-400/40 shrink-0 group-hover:scale-105 transition-transform">
            <svg
              className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-amber-300"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <div className="font-extrabold text-xs sm:text-[13px] tracking-tight text-[#0B2545] dark:text-white uppercase leading-tight flex items-center gap-1 font-editorial-en">
              <span>{brand.shortName}</span>
              <span className="hidden sm:inline text-slate-400 text-xs font-normal">|</span>
              <span className="hidden sm:inline text-xs font-bold text-[#0B2545] dark:text-slate-200 font-sans">
                {brand.name}
              </span>
            </div>
            <div className="text-[11px] sm:text-[11.5px] text-rose-700 dark:text-rose-400 font-bold tracking-wide font-editorial-bn leading-tight whitespace-nowrap">
              {brand.sloganBn}
            </div>
          </div>
        </Link>

        {/* Right Section: Desktop Navigation Links + Dark Mode Toggle */}
        <div className="hidden lg:flex items-center gap-1.5 xl:gap-2">
          {/* Navigation Links with Glider */}
          <nav className="desktop-nav relative flex items-center gap-0.5 text-[12.5px] xl:text-[13px] font-medium text-slate-700 dark:text-slate-200 p-0.5 rounded-full">
            <div
              id="desktop-pill-glider"
              style={{
                transform: `translateX(${gliderStyle.left}px)`,
                width: `${gliderStyle.width}px`,
                opacity: gliderStyle.opacity,
                height: "32px",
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
                  className={`relative z-10 px-2.5 xl:px-3 py-1.5 rounded-full whitespace-nowrap transition-colors duration-200 ${
                    isActive
                      ? "text-[#0B2545] dark:text-white font-bold"
                      : "text-slate-600 dark:text-slate-300 hover:text-[#0B2545] dark:hover:text-white"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Subtle Vertical Divider between Nav and Theme Toggle */}
          <div className="w-px h-4 bg-slate-300/80 dark:bg-white/15 mx-0.5 shrink-0" />

          {/* Theme Toggle (Desktop) */}
          <button
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-white/60 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 shadow-xs border border-slate-200/60 dark:border-white/10 active:scale-95 transition shrink-0"
          >
            {isDark ? <Moon className="w-3.5 h-3.5 text-cyan-400" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
          </button>
        </div>

        {/* Theme Toggle (Mobile Only) */}
        <div className="flex lg:hidden items-center">
          <button
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-white/60 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 shadow-xs border border-slate-200/60 dark:border-white/10 active:scale-95 transition"
          >
            {isDark ? <Moon className="w-3.5 h-3.5 text-cyan-400" /> : <Sun className="w-3.5 h-3.5 text-amber-500" />}
          </button>
        </div>
      </div>
    </header>
  );
}
