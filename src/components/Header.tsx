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
    <header className="sticky top-3 sm:top-5 lg:top-6 z-40 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1 sm:pt-2 transition-all duration-200">
      <div className="duds-pill-nav rounded-full px-3.5 sm:px-6 py-2 sm:py-2.5 flex items-center justify-between shadow-lg">
        {/* Brand Left */}
        <Link href="/" prefetch={true} className="flex items-center gap-2.5 sm:gap-3 group">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-[#0B2545] to-[#134074] flex items-center justify-center text-amber-300 shadow-md border border-amber-400/40 shrink-0 group-hover:scale-105 transition-transform">
            <svg
              className="w-5 h-5 text-amber-300"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <div className="font-extrabold text-sm tracking-tight text-[#0B2545] dark:text-white uppercase leading-tight flex items-center gap-1.5 font-editorial-en">
              <span>{brand.shortName}</span>
              <span className="hidden sm:inline text-slate-400 text-xs font-normal">|</span>
              <span className="hidden sm:inline text-xs font-bold text-[#0B2545] dark:text-slate-200 font-sans">
                {brand.name}
              </span>
            </div>
            <div className="text-[12px] text-rose-700 dark:text-rose-400 font-bold tracking-wide font-editorial-bn leading-tight whitespace-nowrap">
              {brand.sloganBn}
            </div>
          </div>
        </Link>

        {/* Center: Desktop Navigation Links with Spring Physics Glider */}
        <nav className="desktop-nav relative hidden lg:flex items-center gap-1 text-[13px] font-medium text-slate-700 dark:text-slate-200 p-0.5 rounded-full">
          <div
            id="desktop-pill-glider"
            style={{
              transform: `translateX(${gliderStyle.left}px)`,
              width: `${gliderStyle.width}px`,
              opacity: gliderStyle.opacity,
              height: "36px",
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
                className={`relative z-10 px-3.5 py-1.5 rounded-full whitespace-nowrap transition-colors duration-200 ${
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

        {/* Right Actions: Theme Toggle + Admin Gateway */}
        <div className="flex items-center gap-2">
          <button
            onClick={toggleTheme}
            aria-label="Toggle Theme"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-white/60 hover:bg-white dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-slate-200 shadow-sm border border-slate-200/60 dark:border-white/10 active:scale-95 transition"
          >
            {isDark ? <Moon className="w-4 h-4 text-cyan-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
          </button>
        </div>
      </div>
    </header>
  );
}
