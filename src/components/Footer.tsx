"use client";

import React, { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCMS } from "@/context/CMSContext";
import { siteContent } from "@/content/siteContent";
import { safeHref } from "@/lib/securityClient";
import { Phone, Mail, ArrowUp } from "lucide-react";
import BDSBrandLogo from "./BDSBrandLogo";
import FooterArtwork from "./FooterArtwork";

export default function Footer() {
  const pathname = usePathname();
  const { contact, socials } = useCMS();
  const [showTopBtn, setShowTopBtn] = useState(false);

  const footerRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const grainOverlayRef = useRef<HTMLDivElement | null>(null);
  const shadeScrimRef = useRef<HTMLDivElement | null>(null);
  const artworkWrapRef = useRef<HTMLDivElement | null>(null);
  const brandColRef = useRef<HTMLDivElement | null>(null);
  const crestWrapRef = useRef<HTMLDivElement | null>(null);
  const exploreColRef = useRef<HTMLDivElement | null>(null);
  const orgColRef = useRef<HTMLDivElement | null>(null);
  const contactColRef = useRef<HTMLDivElement | null>(null);
  const copyrightRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const footerEl = footerRef.current;
    if (!footerEl) return;

    const root = document.documentElement;

    let footerHeight = 0;
    let isFixedMode = false;
    let fixedActivated = false;
    let scrollRafId: number | null = null;
    let damperRafId: number | null = null;

    let targetP = 0;
    let smoothP = 0;
    let smoothVel = 0;
    let lastTick = 0;
    let initialized = false;

    const getCurtainRadius = () => {
      const w = window.innerWidth;
      if (w >= 1024) return 44;
      if (w >= 640) return 36;
      return 28;
    };

    const resetInlineStyles = () => {
      footerEl.style.visibility = "visible";
      footerEl.style.pointerEvents = "auto";
      if (stageRef.current) {
        stageRef.current.style.filter = "none";
        stageRef.current.style.transform = "none";
      }
      if (grainOverlayRef.current) {
        grainOverlayRef.current.style.opacity = "0";
        grainOverlayRef.current.style.transform = "none";
      }
      if (shadeScrimRef.current) shadeScrimRef.current.style.opacity = "0";
      if (artworkWrapRef.current) artworkWrapRef.current.style.transform = "none";
      if (brandColRef.current) {
        brandColRef.current.style.transform = "none";
        brandColRef.current.style.opacity = "1";
      }
      if (crestWrapRef.current) crestWrapRef.current.style.transform = "none";
      [exploreColRef.current, orgColRef.current, contactColRef.current].forEach((col) => {
        if (col) {
          col.style.transform = "none";
          col.style.opacity = "1";
        }
      });
      if (copyrightRef.current) {
        copyrightRef.current.style.transform = "none";
        copyrightRef.current.style.opacity = "1";
      }
    };

    const applyVisualState = (p: number, vel: number) => {
      const eased = 1 - Math.pow(1 - p, 2.2);
      const isDark = root.classList.contains("dark");
      const isCompact = window.innerWidth < 1024;
      const isLite = root.dataset.perfTier === "lite";

      // Bidirectional optical blur: blooms smoothly BOTH when revealing (0 -> 1) AND when closing (1 -> 0),
      // boosted by live scroll velocity so initiating open or close feels silky and immediate across PC, Tablet & Mobile
      const maxPosBlur = isLite ? 9 : isCompact ? 13 : 17;
      const posBlur = Math.pow(1 - p, 1.3) * maxPosBlur;
      const motionBlur = Math.min(isLite ? 3.5 : isCompact ? 5.5 : 7.5, vel * 4.5) * (1 - p * 0.12);
      const totalBlur = p >= 0.985 && vel < 0.08 ? 0 : posBlur + motionBlur;

      if (stageRef.current) {
        stageRef.current.style.filter =
          totalBlur > 0.14 ? `blur(${totalBlur.toFixed(2)}px)` : "none";
      }

      // Tactile film-grain veil synchronized to blur intensity (crisp grain over creamy optical blur, fading to 0 when focused)
      if (grainOverlayRef.current) {
        const blurNorm = Math.min(1, totalBlur / maxPosBlur);
        const grainPeak = isDark ? 0.36 : 0.28;
        const grainOp = totalBlur > 0.14 ? blurNorm * grainPeak : 0;
        grainOverlayRef.current.style.opacity = grainOp.toFixed(3);
        if (grainOp > 0.005) {
          const gx = ((p * 42) % 32) - 16;
          const gy = ((p * 58) % 32) - 16;
          grainOverlayRef.current.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0)`;
        }
      }

      // Ambient recessed chamber shadow veil lifting on reveal & darkening smoothly on close
      if (shadeScrimRef.current) {
        const scrimPeak = isDark ? 0.54 : 0.32;
        shadeScrimRef.current.style.opacity = ((1 - p) * scrimPeak).toFixed(3);
      }

      // Panoramic Bangladesh illustration depth parallax & subtle lens settle
      if (artworkWrapRef.current) {
        const artY = (1 - eased) * 30;
        const artScale = 1 + (1 - eased) * 0.036;
        artworkWrapRef.current.style.transform = `translate3d(0, ${artY.toFixed(1)}px, 0) scale(${artScale.toFixed(4)})`;
      }

      // Brand identity column & gentle crest settle
      if (brandColRef.current) {
        const brandY = (1 - eased) * 38;
        brandColRef.current.style.transform = `translate3d(0, ${brandY.toFixed(1)}px, 0)`;
        brandColRef.current.style.opacity = (0.28 + eased * 0.72).toFixed(3);
      }
      if (crestWrapRef.current) {
        const rot = (1 - eased) * -4.5;
        const sc = 0.94 + eased * 0.06;
        crestWrapRef.current.style.transform = `rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      }

      // Staggered gliding navigation & contact columns (glides up on reveal, glides back down on close)
      const cols = [exploreColRef.current, orgColRef.current, contactColRef.current];
      for (let i = 0; i < cols.length; i++) {
        const col = cols[i];
        if (!col) continue;
        const delay = i * 0.075;
        const localP = Math.max(0, Math.min(1, (p - delay) / (1 - delay)));
        const colEase = 1 - Math.pow(1 - localP, 2.3);
        const colY = (1 - colEase) * 46;
        col.style.transform = `translate3d(0, ${colY.toFixed(1)}px, 0)`;
        col.style.opacity = (0.22 + colEase * 0.78).toFixed(3);
      }

      // Copyright bar glide
      if (copyrightRef.current) {
        const copyY = (1 - eased) * 20;
        copyrightRef.current.style.transform = `translate3d(0, ${copyY.toFixed(1)}px, 0)`;
        copyrightRef.current.style.opacity = (0.34 + eased * 0.66).toFixed(3);
      }
    };

    const tickDamper = (now: number) => {
      if (!lastTick) lastTick = now;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTick) / 1000));
      lastTick = now;

      const prevP = smoothP;
      const factor = 1 - Math.exp(-14.0 * dt);
      smoothP += (targetP - smoothP) * factor;

      const instVel = Math.abs(smoothP - prevP) / dt;
      smoothVel += (instVel - smoothVel) * (1 - Math.exp(-11.0 * dt));

      const settled =
        Math.abs(targetP - smoothP) < 0.0008 && smoothVel < 0.012;

      if (settled) {
        smoothP = targetP;
        smoothVel = 0;
      }

      applyVisualState(smoothP, smoothVel);

      if (settled) {
        damperRafId = null;
        lastTick = 0;
        // Once fully closed & settled behind the upper sheet, hide fixed footer to save GPU overdraw
        if (smoothP <= 0.001 && targetP <= 0.001) {
          const curtainEl = document.getElementById("bds-gliding-curtain");
          const revealedPx = curtainEl
            ? window.innerHeight - curtainEl.getBoundingClientRect().bottom
            : 0;
          if (revealedPx <= -24) {
            footerEl.style.visibility = "hidden";
            footerEl.style.pointerEvents = "none";
          }
        }
        return;
      }

      damperRafId = window.requestAnimationFrame(tickDamper);
    };

    const updateTargetFromScroll = () => {
      scrollRafId = null;

      const scrollY = window.scrollY;
      const docHeight = root.scrollHeight;
      const winHeight = window.innerHeight;
      const distanceToBottom = docHeight - (scrollY + winHeight);
      setShowTopBtn(distanceToBottom <= 600 && scrollY > 250);

      if (!fixedActivated && scrollY >= 80) {
        measureFooter();
        return;
      }

      if (!isFixedMode) {
        if (damperRafId !== null) {
          window.cancelAnimationFrame(damperRafId);
          damperRafId = null;
          lastTick = 0;
        }
        resetInlineStyles();
        return;
      }

      const curtainEl = document.getElementById("bds-gliding-curtain");
      if (!curtainEl) {
        resetInlineStyles();
        return;
      }

      const curtainBottom = curtainEl.getBoundingClientRect().bottom;
      const radius = getCurtainRadius();
      const maxReveal = Math.max(1, footerHeight - radius);
      const revealedPx = winHeight - curtainBottom;

      if (revealedPx <= -32 && smoothP <= 0.001) {
        targetP = 0;
        smoothP = 0;
        smoothVel = 0;
        if (footerEl.style.visibility !== "hidden") {
          footerEl.style.visibility = "hidden";
          footerEl.style.pointerEvents = "none";
        }
        return;
      }

      if (footerEl.style.visibility !== "visible") {
        footerEl.style.visibility = "visible";
        footerEl.style.pointerEvents = "auto";
      }

      const rawP = Math.max(0, Math.min(1, revealedPx / Math.max(1, maxReveal - 4)));
      targetP = distanceToBottom <= 6 ? 1 : rawP;

      if (!initialized) {
        initialized = true;
        smoothP = targetP;
        applyVisualState(smoothP, 0);
        return;
      }

      if (damperRafId === null) {
        lastTick = 0;
        damperRafId = window.requestAnimationFrame(tickDamper);
      }
    };

    const scheduleScrollUpdate = () => {
      if (scrollRafId === null) {
        scrollRafId = window.requestAnimationFrame(updateTargetFromScroll);
      }
    };

    const activateFixedIfEligible = (h: number, winH: number) => {
      const fitsViewport = h > 0 && h <= winH - 12;
      const eligible =
        fixedActivated ||
        window.scrollY >= 80 ||
        root.scrollHeight <= winH * 1.4;
      const canFixed = fitsViewport && eligible;

      if (canFixed && !isFixedMode) {
        fixedActivated = true;
        const curtainEl = document.getElementById("bds-gliding-curtain");
        const revealedPx = curtainEl
          ? winH - curtainEl.getBoundingClientRect().bottom
          : 0;
        if (revealedPx <= -32) {
          footerEl.style.visibility = "hidden";
          footerEl.style.pointerEvents = "none";
        }
      }

      isFixedMode = canFixed;
      if (canFixed) {
        root.style.setProperty("--bds-footer-height", `${h}px`);
        root.dataset.footerCurtain = "fixed";
      } else {
        root.dataset.footerCurtain = "flow";
      }
    };

    const measureFooter = (observedHeight?: number) => {
      const winH = window.innerHeight;
      const eligible =
        fixedActivated ||
        window.scrollY >= 80;
      if (!eligible) {
        isFixedMode = false;
        return;
      }
      const h =
        typeof observedHeight === "number" && observedHeight > 0
          ? Math.round(observedHeight)
          : Math.round(footerEl.getBoundingClientRect().height || footerEl.offsetHeight || 0);
      footerHeight = h;
      activateFixedIfEligible(h, winH);
      scheduleScrollUpdate();
    };

    let initRafId: number | null = window.requestAnimationFrame(() => {
      initRafId = null;
      if (window.scrollY >= 80) {
        measureFooter();
      }
    });

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver((entries) => {
            const footerEntry = entries.find((e) => e.target === footerEl);
            measureFooter(footerEntry?.contentRect?.height);
          })
        : null;
    ro?.observe(footerEl);
    const curtainNode = document.getElementById("bds-gliding-curtain");
    if (curtainNode) ro?.observe(curtainNode);

    const onResize = () => measureFooter();
    window.addEventListener("scroll", scheduleScrollUpdate, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      if (initRafId !== null) window.cancelAnimationFrame(initRafId);
      if (scrollRafId !== null) window.cancelAnimationFrame(scrollRafId);
      if (damperRafId !== null) window.cancelAnimationFrame(damperRafId);
      ro?.disconnect();
      window.removeEventListener("scroll", scheduleScrollUpdate);
      window.removeEventListener("resize", onResize);
      delete root.dataset.footerCurtain;
      root.style.removeProperty("--bds-footer-height");
    };
  }, [pathname]);

  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const seoLinks = [
    { id: "sitemap", label: "Sitemap", href: "/sitemap.xml" },
    { id: "llms", label: "AI Directory", href: "/llms.txt" },
    { id: "llms-full", label: "Full Knowledge Index", href: "/llms-full.txt" },
    { id: "humans", label: "Credits", href: "/humans.txt" },
    { id: "security", label: "Security Policy", href: "/.well-known/security.txt" },
  ];
  const orgLinks = siteContent.navigation.slice(4);

  return (
    <>
      <footer
        ref={footerRef}
        className="bds-reveal-footer bg-[#FCFBF8] dark:bg-[#070D1D] text-[#0B2545] dark:text-white overflow-hidden transition-colors duration-200"
      >
        {/* Blurred Stage (receives silky bidirectional optical blur both while revealing and while closing) */}
        <div ref={stageRef} className="relative w-full h-full will-change-[filter]">
          {/* Full-Bleed Illustrated Footer Background with Parallax Settle */}
          <div
            ref={artworkWrapRef}
            className="absolute inset-0 pointer-events-none select-none z-0 origin-bottom will-change-transform"
            aria-hidden="true"
          >
            <FooterArtwork />
            {/* Mobile & Tablet Whisper-Light Top Sky Blend */}
            <div className="block lg:hidden absolute inset-x-0 top-0 h-[18%] bg-gradient-to-b from-[#FCFBF8]/20 via-[#FCFBF8]/5 to-transparent dark:from-[#070D1D]/22 dark:via-transparent to-transparent" />
            {/* PC Whisper-Light Top Veil (Preserves full pastel sunset sky & entire Open Door without any white cloud wash) */}
            <div className="hidden lg:block absolute inset-x-0 top-0 h-[24%] bg-gradient-to-b from-[#FCFBF8]/22 via-[#FCFBF8]/5 to-transparent dark:from-[#070D1D]/45 dark:via-[#070D1D]/15 dark:to-transparent" />
          </div>

          {/* Editorial Links & Copyright Over Clear Upper Sky (dvh-responsive bottom padding fits all PC, Tablet & Mobile screens) */}
          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-[calc(var(--bds-curtain-radius,28px)+2.25rem)] sm:pt-[calc(var(--bds-curtain-radius,36px)+2.5rem)] lg:pt-[calc(var(--bds-curtain-radius,44px)+2.4rem)] pb-[clamp(172px,29dvh,236px)] sm:pb-[clamp(180px,30dvh,246px)] lg:pb-[clamp(165px,37dvh,395px)] lg:[text-shadow:0_1px_10px_rgba(255,255,255,0.55)] dark:lg:[text-shadow:0_1px_10px_rgba(7,13,29,0.78)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-7 lg:gap-8">
              {/* Col 1: Brand Identity (4 cols on desktop so contact email fits cleanly on one line) */}
              <div ref={brandColRef} className="lg:col-span-4 space-y-3 will-change-transform">
                <div className="flex items-center gap-3.5">
                  <div ref={crestWrapRef} className="shrink-0 origin-center will-change-transform">
                    <BDSBrandLogo
                      className="w-11 h-11 sm:w-12 sm:h-12 lg:w-14 lg:h-14 shrink-0 aspect-square"
                      size={56}
                    />
                  </div>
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
                    href={safeHref(socials.facebook)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Official Facebook Page"
                    aria-label="Official Facebook Page"
                    className="w-9 h-9 rounded-full bg-white/85 hover:bg-[#4374DA] dark:bg-white/10 dark:hover:bg-[#4374DA] border border-slate-300/70 dark:border-white/15 flex items-center justify-center text-slate-800 hover:text-white dark:text-slate-200 transition-[transform,background-color,color,border-color] duration-300 hover:scale-110 active:scale-95"
                  >
                    <svg aria-hidden="true" className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                    </svg>
                  </a>

                  <a
                    href={safeHref(socials.instagram || "https://www.instagram.com/BangladeshDebatersSociety")}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Official Instagram"
                    aria-label="Official Instagram"
                    className="w-9 h-9 rounded-full bg-white/85 hover:bg-gradient-to-tr hover:from-amber-500 hover:via-pink-500 hover:to-purple-600 dark:bg-white/10 border border-slate-300/70 dark:border-white/15 flex items-center justify-center text-slate-800 hover:text-white dark:text-slate-200 transition-[transform,background-color,color,border-color] duration-300 hover:scale-110 active:scale-95"
                  >
                    <svg aria-hidden="true" className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                    </svg>
                  </a>
                </div>
              </div>

              {/* Right Link Columns (Mobile/Tablet: Get in Touch only; Desktop: Site Index + Organization + Get in Touch) */}
              <div className="lg:col-span-8 grid grid-cols-1 lg:grid-cols-[0.95fr_1.15fr_1.32fr] gap-6 sm:gap-8">
                <div ref={exploreColRef} className="hidden lg:block space-y-2.5 sm:space-y-3 lg:-ml-5 will-change-transform">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-[#293581] dark:text-[#96CCDE] font-editorial-en">
                    Site Index
                  </h3>
                  <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-[#0B2545] dark:text-white font-semibold">
                    {seoLinks.map((item) => (
                      <li key={item.id}>
                        <a
                          href={item.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center hover:text-[#4374DA] dark:hover:text-[#96CCDE] transition-colors"
                        >
                          {item.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>

                <div ref={orgColRef} className="hidden lg:block space-y-2.5 sm:space-y-3 lg:pl-16 will-change-transform">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-[#293581] dark:text-[#96CCDE] font-editorial-en">
                    Organization
                  </h3>
                  <ul className="space-y-1.5 sm:space-y-2 text-xs sm:text-sm text-[#0B2545] dark:text-white font-semibold">
                    <li>
                      <Link
                        href="/events"
                        prefetch={false}
                        className="inline-flex items-center hover:text-[#4374DA] dark:hover:text-[#96CCDE] transition-colors"
                      >
                        BDS Tournaments
                      </Link>
                    </li>
                    {orgLinks.map((item) => (
                      <li key={item.id}>
                        <Link
                          href={item.href}
                          prefetch={false}
                          className="inline-flex items-center hover:text-[#4374DA] dark:hover:text-[#96CCDE] transition-colors"
                        >
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <div ref={contactColRef} className="space-y-2.5 sm:space-y-3 will-change-transform">
                  <h3 className="text-xs font-bold uppercase tracking-widest text-[#293581] dark:text-[#96CCDE] font-editorial-en">
                    Get in Touch
                  </h3>
                  <div className="space-y-2 text-xs sm:text-sm text-[#0B2545] dark:text-white font-semibold">
                    <div className="flex items-start gap-2">
                      <Phone className="w-4 h-4 text-[#4374DA] dark:text-[#96CCDE] shrink-0 mt-0.5" />
                      <div className="flex flex-col gap-1 font-sans">
                        <a
                          href="tel:+8801407402144"
                          className="inline-flex items-center min-h-[28px] py-0.5 hover:text-[#4374DA] dark:hover:text-[#96CCDE] transition"
                        >
                          +8801407402144
                        </a>
                        <a
                          href="tel:+8801534685138"
                          className="inline-flex items-center min-h-[28px] py-0.5 hover:text-[#4374DA] dark:hover:text-[#96CCDE] transition"
                        >
                          +8801534685138
                        </a>
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <Mail className="w-4 h-4 text-[#4374DA] dark:text-[#96CCDE] shrink-0 mt-0.5" />
                      <a
                        href={`mailto:${contact.email}`}
                        className="hover:text-[#4374DA] dark:hover:text-[#96CCDE] hover:underline whitespace-nowrap transition font-sans"
                      >
                        {contact.email}
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Hairline Divider & Copyright Bar */}
            <div
              ref={copyrightRef}
              className="mt-6 pt-3.5 border-t lg:border-t-0 border-[#0B2545]/12 dark:border-white/15 flex items-center justify-between text-xs sm:text-[13px] text-[#0B2545] dark:text-white font-semibold will-change-transform"
            >
              <div suppressHydrationWarning>© {new Date().getFullYear()} Bangladesh Debaters Society. All rights reserved.</div>
            </div>
          </div>
        </div>

        {/* Tactile Film-Grain Veil (sits crisp ABOVE the blurred stage during both reveal & close, fading to 0 when focused) */}
        <div
          ref={grainOverlayRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="absolute -inset-8 z-20 pointer-events-none bds-footer-reveal-grain will-change-[opacity,transform]"
        />

        {/* Recessed Chamber Cast-Shadow Scrim */}
        <div
          ref={shadeScrimRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="absolute inset-0 z-[21] pointer-events-none bg-gradient-to-b from-[#0B2545] via-[#0B2545]/55 to-transparent dark:from-black dark:via-black/75 dark:to-black/25"
        />
      </footer>

      {/* Floating Animated Scroll-To-Top Button (Root stacking context above gliding curtain) */}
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
    </>
  );
}
