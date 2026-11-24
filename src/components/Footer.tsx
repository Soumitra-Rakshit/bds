"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import { siteContent } from "@/content/siteContent";
import { Phone, Mail, ArrowUp } from "lucide-react";
import BDSBrandLogo from "./BDSBrandLogo";
import BangladeshDivisionalMap from "./BangladeshDivisionalMap";

export default function Footer() {
  const { contact, socials } = useCMS();
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setMousePos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  useEffect(() => {
    const handleScroll = () => {
      if (typeof window === "undefined") return;

      const isMobile = window.innerWidth < 1024;
      const scrollY = window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;
      const distanceToBottom = docHeight - (scrollY + winHeight);

      // Appears smoothly across Mobile, Tablet & Desktop when user scrolls near the footer/bottom (within 600px)
      // and has scrolled down at least 250px so it never flashes on short pages.
      setShowTopBtn(distanceToBottom <= 600 && scrollY > 250);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      className="bds-cv-auto mt-4 sm:mt-6 lg:mt-8 border-t border-slate-200/80 dark:border-white/10 bg-slate-900 text-white pt-8 pb-32 sm:pb-36 lg:pb-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden transition-colors duration-200 group/footer"
    >
      {/* Interactive Mouse Radial Glow Spotlight */}
      <div
        className="pointer-events-none absolute -inset-px transition-opacity duration-500 ease-out z-0"
        style={{
          opacity: isHovering ? 1 : 0,
          background: `radial-gradient(550px circle at ${mousePos.x}px ${mousePos.y}px, rgba(67, 116, 218, 0.15), transparent 75%)`,
        }}
        aria-hidden="true"
      />

      {/* Subtle Dignified Institutional Dot Matrix Pattern (DUDS-Inspired) */}
      <div
        className="absolute inset-0 opacity-15 pointer-events-none bg-[radial-gradient(#96CCDE_1px,transparent_1px)] [background-size:24px_24px]"
        aria-hidden="true"
      />

      {/* Accurate Cartographic 8-Division Map of Bangladesh in Background */}
      <div className="absolute -bottom-10 right-4 w-64 sm:w-80 h-auto pointer-events-none select-none text-[#96CCDE]/[0.05] group-hover/footer:text-[#96CCDE]/[0.09] transition-colors duration-700">
        <BangladeshDivisionalMap />
      </div>

      {/* Subtle Riverine Wave Accent across bottom of footer */}
      <svg
        className="w-[106%] -left-[3%] absolute bottom-0 h-24 text-[#96CCDE]/[0.05] group-hover/footer:text-[#96CCDE]/[0.10] transition-colors duration-700 pointer-events-none animate-bengal-wave select-none"
        viewBox="0 0 1440 120"
        fill="none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M0 75 C 240 50, 480 100, 720 75 C 960 50, 1200 95, 1440 70" stroke="currentColor" strokeWidth="1.4" />
        <path d="M0 90 C 300 65, 600 115, 900 85 C 1150 65, 1320 105, 1440 90" stroke="currentColor" strokeWidth="1" strokeDasharray="6 6" />
      </svg>

      <div className="max-w-7xl mx-auto space-y-5 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Col 1: Institutional Identity (5 cols on lg) */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="flex items-center gap-3.5">
              <BDSBrandLogo
                className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 aspect-[565/728]"
                size={64}
                forceTheme="dark"
                priority
              />
              <div className="text-base sm:text-lg lg:text-xl font-black tracking-wide text-white font-editorial-en leading-snug">
                BANGLADESH DEBATERS SOCIETY
              </div>
            </div>

            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed max-w-md font-sans">
              Established in 2026, the Bangladesh Debaters Society (BDS) is committed to promoting and strengthening a structured, inclusive, and sustainable debating culture nationwide, engaging educational institutions at all levels.
            </p>

            {/* Official Social Links (Pill Buttons matching DUDS Reference) */}
            <div className="flex items-center gap-2.5 pt-0.5">
              <a
                href={socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                title="Official Facebook Page"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#4374DA] border border-white/15 flex items-center justify-center text-slate-200 hover:text-white transition-all duration-300 hover:scale-110 hover:-translate-y-0.5 active:scale-95 shadow-xs"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>

              <a
                href={socials.instagram || "https://www.instagram.com/BangladeshDebatersSociety"}
                target="_blank"
                rel="noopener noreferrer"
                title="Official Instagram"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-gradient-to-tr hover:from-amber-500 hover:via-pink-500 hover:to-purple-600 border border-white/15 flex items-center justify-center text-slate-200 hover:text-white transition-all duration-300 hover:scale-110 hover:-translate-y-0.5 active:scale-95 shadow-xs"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Col 2: EXPLORE (Exclusively matches Header navigation items) */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-amber-400 font-editorial-en">
              EXPLORE
            </h4>
            <ul className="space-y-2 text-xs sm:text-sm text-slate-300">
              {siteContent.navigation.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    prefetch={true}
                    className="inline-flex items-center gap-1 hover:text-amber-300 transition-all duration-200 hover:translate-x-1"
                  >
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Col 3: GET IN TOUCH (Location removed, phone in standard site font) */}
          <div className="lg:col-span-4 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-widest text-amber-400 font-editorial-en">
              GET IN TOUCH
            </h4>
            <div className="space-y-2.5 text-xs sm:text-sm text-slate-300">
              {/* Phone Numbers with | separator in standard font-sans */}
              <div className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="flex flex-wrap items-center gap-x-2 font-sans font-medium">
                  <a href="tel:+8801407402144" className="hover:text-amber-300 transition">
                    +8801407402144
                  </a>
                  <span className="text-slate-500">|</span>
                  <a href="tel:+8801534685138" className="hover:text-amber-300 transition">
                    +8801534685138
                  </a>
                </div>
              </div>

              {/* Email */}
              <div className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <a
                  href={`mailto:${contact.email}`}
                  className="hover:text-amber-300 hover:underline break-all transition font-sans"
                >
                  {contact.email}
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Tightened padding, clean copyright */}
        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs sm:text-[13px] text-slate-400">
          <div>
            © 2027 Bangladesh Debaters Society. All rights reserved.
          </div>
        </div>
      </div>

      {/* Floating Animated Scroll-To-Top Button (Liquid Glass, smooth physical spring animation, positioned cleanly above mobile dock) */}
      <button
        type="button"
        onClick={scrollToTop}
        aria-label="Scroll to top"
        className={`fixed bottom-[calc(max(0.75rem,env(safe-area-inset-bottom,0.75rem))+74px)] lg:bottom-8 right-4 sm:right-6 lg:right-8 z-40 w-11 h-11 rounded-full bg-gradient-to-b from-[#293581]/90 to-[#0B2545]/95 hover:from-[#4374DA] hover:to-[#293581] text-white border border-white/40 dark:border-white/20 shadow-[0_12px_32px_rgba(11,37,69,0.35),0_4px_12px_rgba(0,0,0,0.25)] backdrop-blur-2xl flex items-center justify-center cursor-pointer active:scale-90 hover:scale-110 group transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          showTopBtn
            ? "opacity-100 scale-100 translate-y-0 pointer-events-auto"
            : "opacity-0 scale-50 translate-y-8 pointer-events-none"
        }`}
      >
        <ArrowUp className="w-4 h-4 transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1 group-active:translate-y-0.5" strokeWidth={2.4} />
      </button>
    </footer>
  );
}
