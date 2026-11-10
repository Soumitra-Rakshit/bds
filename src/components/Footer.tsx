"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import { siteContent } from "@/content/siteContent";
import { Phone, Mail, ArrowUp } from "lucide-react";
import BDSBrandLogo from "./BDSBrandLogo";

export default function Footer() {
  const { contact, socials } = useCMS();
  const [showTopBtn, setShowTopBtn] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (typeof window === "undefined") return;

      const isMobile = window.innerWidth < 1024;
      const scrollY = window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;
      const distanceToBottom = docHeight - (scrollY + winHeight);

      if (isMobile) {
        // Mobile: ONLY appear when user reaches near the bottom of the page (within 450px of bottom or in footer)
        setShowTopBtn(distanceToBottom <= 450 && scrollY > 300);
      } else {
        // Desktop: appear when scrolled down
        setShowTopBtn(scrollY > 400);
      }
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
    <footer className="mt-10 sm:mt-14 border-t border-slate-200/80 dark:border-white/10 bg-slate-900 text-white pt-8 pb-32 lg:pb-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden transition-colors duration-200">
      {/* Subtle Dignified Institutional Dot Matrix Pattern (DUDS-Inspired) */}
      <div
        className="absolute inset-0 opacity-15 pointer-events-none bg-[radial-gradient(#96CCDE_1px,transparent_1px)] [background-size:24px_24px]"
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto space-y-5 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Col 1: Institutional Identity (5 cols on lg) */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="flex items-center gap-3.5">
              <BDSBrandLogo
                className="w-13 h-13 sm:w-14 sm:h-14 shrink-0 aspect-[565/728]"
                size={56}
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
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#4374DA] border border-white/15 flex items-center justify-center text-slate-200 hover:text-white transition duration-200"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
              </a>

              <a
                href="https://www.linkedin.com/company/bangladesh-debaters-society"
                target="_blank"
                rel="noopener noreferrer"
                title="Official LinkedIn"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#0A66C2] border border-white/15 flex items-center justify-center text-slate-200 hover:text-white transition duration-200"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.761-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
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
                  <Link href={item.href} prefetch={true} className="hover:text-amber-300 hover:underline transition">
                    {item.label}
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
