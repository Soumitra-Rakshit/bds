"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import { siteContent } from "@/content/siteContent";
import { Phone, Mail, ArrowUp } from "lucide-react";
import BDSBrandLogo from "./BDSBrandLogo";
import FooterArtwork from "./FooterArtwork";

export default function Footer() {
  const { contact, socials } = useCMS();
  const [showTopBtn, setShowTopBtn] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (typeof window === "undefined") return;
      const scrollY = window.scrollY;
      const docHeight = document.documentElement.scrollHeight;
      const winHeight = window.innerHeight;
      const distanceToBottom = docHeight - (scrollY + winHeight);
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

  const exploreLinks = siteContent.navigation.slice(0, 4);
  const orgLinks = siteContent.navigation.slice(4);

  return (
    <footer className="bds-cv-auto mt-6 sm:mt-8 lg:mt-10 border-t border-slate-200/80 dark:border-white/10 bg-gradient-to-b from-[#FCFBF8] via-[#FEF4EC] to-[#FCE6D8] dark:from-[#070D1D] dark:via-[#0B152D] dark:to-[#132245] lg:bg-none lg:bg-[#FCFBF8] lg:dark:bg-[#070D1D] text-[#0B2545] dark:text-white relative overflow-hidden transition-colors duration-200">
      {/* Continuous Subtle Film Grain Across Footer */}
      <div className="absolute inset-0 bg-grainy-noise opacity-25 dark:opacity-15 pointer-events-none z-[1]" aria-hidden="true" />

      {/* Full-Bleed Illustrated Bangladesh Nature Background (All Breakpoints) */}
      <div className="absolute inset-0 pointer-events-none select-none z-0" aria-hidden="true">
        <FooterArtwork />
        {/* Protective Upper Sky Gradient for Crisp Text Readability */}
        <div className="absolute inset-x-0 top-0 h-[68%] lg:h-[56%] bg-gradient-to-b from-[#FCFBF8] via-[#FCFBF8]/92 to-transparent dark:from-[#070D1D] dark:via-[#070D1D]/92 dark:to-transparent" />
      </div>

      {/* Editorial Links & Copyright Over Upper Sky */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10 lg:pt-14 pb-64 sm:pb-72 lg:pb-80">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10">
          {/* Col 1: Brand Identity (5 cols) */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="flex items-center gap-3.5">
              <BDSBrandLogo
                className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 aspect-[565/728]"
                size={56}
                priority
              />
              <div>
                <div className="text-base sm:text-lg font-black tracking-wide text-[#0B2545] dark:text-white font-editorial-en leading-snug">
                  BANGLADESH DEBATERS SOCIETY
                </div>
                <div className="text-xs font-bold text-[#293581] dark:text-[#96CCDE] font-editorial-bn">
                  বিতর্ক হোক সবার জন্য উন্মুক্ত
                </div>
              </div>
            </div>

            <p className="text-slate-800 dark:text-slate-200 text-xs sm:text-sm leading-relaxed max-w-md font-sans">
              Promoting a structured, inclusive, and sustainable debating culture across schools, colleges, and universities nationwide.
            </p>

            {/* Social Links */}
            <div className="flex items-center gap-2.5 pt-0.5">
              <a
                href={socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                title="Official Facebook Page"
                className="w-9 h-9 rounded-full bg-white/85 hover:bg-[#4374DA] dark:bg-white/10 dark:hover:bg-[#4374DA] border border-slate-300/70 dark:border-white/15 flex items-center justify-center text-slate-800 hover:text-white dark:text-slate-200 transition-all duration-300 hover:scale-110 active:scale-95"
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
                className="w-9 h-9 rounded-full bg-white/85 hover:bg-gradient-to-tr hover:from-amber-500 hover:via-pink-500 hover:to-purple-600 dark:bg-white/10 border border-slate-300/70 dark:border-white/15 flex items-center justify-center text-slate-800 hover:text-white dark:text-slate-200 transition-all duration-300 hover:scale-110 active:scale-95"
              >
                <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
              </a>
            </div>
          </div>

          {/* Right Link Columns (7 cols) */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-6 sm:gap-8">
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-widest text-[#293581] dark:text-amber-400 font-editorial-en">
                Explore
              </h4>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium">
                {exploreLinks.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      prefetch={true}
                      className="inline-flex items-center hover:text-[#4374DA] dark:hover:text-amber-300 transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-widest text-[#293581] dark:text-amber-400 font-editorial-en">
                Organization
              </h4>
              <ul className="space-y-2 text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium">
                <li>
                  <Link
                    href="/events"
                    prefetch={true}
                    className="inline-flex items-center hover:text-[#4374DA] dark:hover:text-amber-300 transition-colors"
                  >
                    BDS Tournaments
                  </Link>
                </li>
                {orgLinks.map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      prefetch={true}
                      className="inline-flex items-center hover:text-[#4374DA] dark:hover:text-amber-300 transition-colors"
                    >
                      {item.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-widest text-[#293581] dark:text-amber-400 font-editorial-en">
                Get in Touch
              </h4>
              <div className="space-y-2.5 text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium">
                <div className="flex items-start gap-2">
                  <Phone className="w-4 h-4 text-[#4374DA] dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-0.5 font-sans">
                    <a href="tel:+8801407402144" className="hover:text-[#4374DA] dark:hover:text-amber-300 transition">
                      +8801407402144
                    </a>
                    <a href="tel:+8801534685138" className="hover:text-[#4374DA] dark:hover:text-amber-300 transition">
                      +8801534685138
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-2">
                  <Mail className="w-4 h-4 text-[#4374DA] dark:text-amber-400 shrink-0 mt-0.5" />
                  <a
                    href={`mailto:${contact.email}`}
                    className="hover:text-[#4374DA] dark:hover:text-amber-300 hover:underline break-all transition font-sans"
                  >
                    {contact.email}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Hairline Divider & Copyright Bar */}
        <div className="mt-8 pt-4 border-t border-[#0B2545]/12 dark:border-white/15 flex items-center justify-between text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 font-medium">
          <div>© 2026 Bangladesh Debaters Society. All rights reserved.</div>
        </div>
      </div>

      {/* Floating Animated Scroll-To-Top Button */}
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
