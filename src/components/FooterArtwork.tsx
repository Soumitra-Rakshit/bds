"use client";

import React from "react";
import Image from "next/image";

export default function FooterArtwork() {
  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none select-none"
      aria-hidden="true"
    >
      {/* Mobile & Tablet Portrait Artwork */}
      <div className="block lg:hidden absolute inset-0">
        <Image
          src="/images/footer-mobile-2k.jpg"
          alt=""
          fill
          sizes="100vw"
          quality={75}
          loading="lazy"
          fetchPriority="low"
          decoding="async"
          className="object-cover object-bottom dark:brightness-[0.68] dark:contrast-[1.06]"
          draggable={false}
        />
        <div className="absolute inset-x-0 top-0 h-[18%] bg-gradient-to-b from-[#FCFBF8]/28 via-[#FCFBF8]/8 to-transparent dark:from-[#070D1D]/26 dark:via-[#070D1D]/8 to-transparent" />
      </div>

      {/* Desktop / PC Full-Bleed Panoramic Artwork (Full sky + open door + pier visible with zero white cloud cutout) */}
      <div className="hidden lg:block absolute inset-0">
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
    </div>
  );
}
