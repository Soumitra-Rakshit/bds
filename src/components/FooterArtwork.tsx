"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";

export default function FooterArtwork() {
  const [shouldLoad, setShouldLoad] = useState(false);
  const [isDesktop, setIsDesktop] = useState<boolean | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mq = window.matchMedia("(min-width: 1024px)");
    const syncViewport = () => setIsDesktop(mq.matches);
    syncViewport();
    mq.addEventListener("change", syncViewport);

    let active = true;
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;

    const activate = () => {
      if (!active) return;
      setShouldLoad(true);
      window.removeEventListener("scroll", onScroll);
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };

    const onScroll = () => {
      if (window.scrollY > 120) {
        activate();
      }
    };

    if (window.scrollY > 120) {
      activate();
    } else {
      window.addEventListener("scroll", onScroll, { passive: true });
      const scheduleFallback = () => {
        fallbackTimer = setTimeout(activate, 4500);
      };
      if (document.readyState === "complete") {
        scheduleFallback();
      } else {
        window.addEventListener("load", scheduleFallback, { once: true });
      }
    }

    return () => {
      active = false;
      mq.removeEventListener("change", syncViewport);
      window.removeEventListener("scroll", onScroll);
      if (fallbackTimer) clearTimeout(fallbackTimer);
    };
  }, []);

  if (!shouldLoad || isDesktop === null) {
    return (
      <div
        className="absolute inset-0 overflow-hidden pointer-events-none select-none"
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {!isDesktop ? (
        /* Mobile & Tablet Portrait Artwork */
        <div className="absolute inset-0">
          <Image
            src="/images/footer-mobile-2k.jpg"
            alt=""
            fill
            sizes="(max-width: 640px) 480px, 768px"
            quality={75}
            loading="lazy"
            fetchPriority="low"
            decoding="async"
            className="object-cover object-bottom dark:brightness-[0.68] dark:contrast-[1.06]"
            draggable={false}
          />
          <div className="absolute inset-x-0 top-0 h-[18%] bg-gradient-to-b from-[#FCFBF8]/28 via-[#FCFBF8]/8 to-transparent dark:from-[#070D1D]/26 dark:via-[#070D1D]/8 to-transparent" />
        </div>
      ) : (
        /* Desktop / PC Full-Bleed Panoramic Artwork (Full sky + open door + pier visible with zero white cloud cutout) */
        <div className="absolute inset-0">
          <Image
            src="/images/footer-desktop-2k.jpg"
            alt=""
            fill
            sizes="100vw"
            quality={75}
            loading="lazy"
            fetchPriority="low"
            decoding="async"
            className="object-cover object-[center_40%] dark:brightness-[0.80] dark:contrast-[1.05]"
            draggable={false}
          />
          <div className="hidden dark:block absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-[#070D1D]/24 via-[#070D1D]/8 to-transparent" />
        </div>
      )}
    </div>
  );
}
