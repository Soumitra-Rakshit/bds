"use client";

import React from "react";

export default function FooterArtwork() {
  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Mobile & Tablet Portrait Artwork */}
      <div className="block lg:hidden absolute inset-0">
        <img
          src="/images/footer-mobile-2k.jpg"
          alt=""
          width={896}
          height={790}
          loading="lazy"
          fetchPriority="low"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-bottom dark:brightness-[0.68] dark:contrast-[1.06]"
          draggable={false}
        />
        <div className="absolute inset-x-0 top-0 h-[42%] bg-gradient-to-b from-[#FCFBF8]/92 via-[#FCFBF8]/55 to-transparent dark:from-[#070D1D]/94 dark:via-[#070D1D]/60 to-transparent" />
      </div>

      {/* Desktop / PC Full-Bleed Panoramic Artwork (Full sky + open door + pier visible with zero white cloud cutout) */}
      <div className="hidden lg:block absolute inset-0">
        <img
          src="/images/footer-desktop-2k.jpg"
          alt=""
          width={1376}
          height={768}
          loading="lazy"
          fetchPriority="low"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-[center_40%] dark:brightness-[0.80] dark:contrast-[1.05]"
          draggable={false}
        />
        <div className="hidden dark:block absolute inset-x-0 top-0 h-[38%] bg-gradient-to-b from-[#070D1D]/55 via-[#070D1D]/22 to-transparent" />
      </div>
    </div>
  );
}
