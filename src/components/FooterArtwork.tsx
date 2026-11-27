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
          loading="eager"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-bottom dark:brightness-[0.68] dark:contrast-[1.06]"
          draggable={false}
        />
        <div className="absolute inset-x-0 top-0 h-[34%] bg-gradient-to-b from-[#FCFBF8]/88 via-[#FCFBF8]/45 to-transparent dark:from-[#080E1E]/90 dark:via-[#080E1E]/55 to-transparent" />
      </div>

      {/* Desktop / PC Panoramic Artwork */}
      <div className="hidden lg:block absolute inset-0">
        <div
          className="absolute inset-x-0 bottom-0 w-full flex justify-center"
          style={{
            maskImage: "linear-gradient(to bottom, transparent 0%, black 18%, black 100%)",
            WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 18%, black 100%)",
          }}
        >
          <img
            src="/images/footer-desktop-2k.jpg"
            alt=""
            width={1376}
            height={768}
            loading="eager"
            decoding="async"
            className="w-full h-auto block dark:brightness-[0.68] dark:contrast-[1.06]"
            draggable={false}
          />
        </div>
        <div className="hidden dark:block absolute inset-x-0 bottom-0 h-[74%] bg-gradient-to-b from-transparent via-[#080E1E]/20 to-[#080E1E]/40" />
      </div>
    </div>
  );
}
