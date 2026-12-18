"use client";

import React from "react";
import Image from "next/image";

interface BDSBrandLogoProps {
  className?: string;
  size?: number;
  variant?: "curved" | "trimmed" | "full";
  priority?: boolean;
  forceTheme?: "light" | "dark";
  shine?: boolean;
  shineMode?: "hover" | "loader" | "none";
}

/**
 * Official Bangladesh Debaters Society (BDS) Brand Logo
 * Dynamically adapts between:
 * - Light Mode: Dark navy BDS lettering over white map outline, green watercolor wash, and red sun
 * - Dark Mode: Ice-blue/white BDS lettering over dark navy map outline, green watercolor wash, and red sun */
export default function BDSBrandLogo({
  className = "w-10 h-10 sm:w-11 sm:h-11",
  size = 48,
  variant = "curved",
  priority = false,
  forceTheme,
  shine = true,
  shineMode,
}: BDSBrandLogoProps) {
  const effectiveShineMode: "hover" | "loader" | "none" =
    shine === false ? "none" : shineMode || "hover";
  const lightSrc =
    variant === "curved"
      ? "/bds-logo-curved-white.png"
      : variant === "full"
      ? "/bds-logo-light.png"
      : "/bds-logo-light-trimmed.png";
  const darkSrc =
    variant === "curved"
      ? "/bds-logo-curved-black.png"
      : variant === "full"
      ? "/bds-logo-dark.png"
      : "/bds-logo-dark-trimmed.png";
  const logoSizes = `${size}px`;
  const imgLoading = priority ? ("eager" as const) : ("lazy" as const);
  const imgFetchPriority = priority ? ("high" as const) : ("auto" as const);

  const curvedRingClass =
    variant === "curved"
      ? "rounded-[22%] ring-1 ring-[#0B2545]/10 dark:ring-white/15"
      : effectiveShineMode !== "none"
      ? "rounded-xl"
      : "";
  const clipClass = effectiveShineMode !== "none" ? "overflow-hidden" : "";
  const hostClass = effectiveShineMode === "hover" ? "bds-logo-shine-host" : "";
  const shineEl =
    effectiveShineMode === "loader" ? (
      <span aria-hidden="true" className="bds-logo-corner-shine is-loader" />
    ) : effectiveShineMode === "hover" ? (
      <span aria-hidden="true" className="bds-logo-corner-shine is-hover" />
    ) : null;

  if (variant === "curved" && size <= 96) {
    const bgClass =
      forceTheme === "light"
        ? "bg-[url('/images/bds-logo-curved-white-96.webp')] filter drop-shadow-[0_1px_3px_rgba(11,37,69,0.12)]"
        : forceTheme === "dark"
        ? "bg-[url('/images/bds-logo-curved-black-96.webp')] filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
        : "bg-[url('/images/bds-logo-curved-white-96.webp')] dark:bg-[url('/images/bds-logo-curved-black-96.webp')] filter drop-shadow-[0_1px_3px_rgba(11,37,69,0.12)] dark:drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]";

    return (
      <div className={`relative shrink-0 flex items-center justify-center select-none ${hostClass} ${clipClass} ${curvedRingClass} ${className}`}>
        <span
          role="img"
          aria-label="Bangladesh Debaters Society Logo"
          className={`block w-full h-full bg-contain bg-no-repeat bg-center ${bgClass}`}
        />
        {shineEl}
      </div>
    );
  }

  if (forceTheme === "light") {
    return (
      <div className={`relative shrink-0 flex items-center justify-center select-none ${hostClass} ${clipClass} ${curvedRingClass} ${className}`}>
        <Image
          src={lightSrc}
          alt="Bangladesh Debaters Society Logo"
          width={size}
          height={size}
          sizes={logoSizes}
          quality={75}
          loading={imgLoading}
          fetchPriority={imgFetchPriority}
          className="w-full h-full object-contain filter drop-shadow-[0_1px_3px_rgba(11,37,69,0.12)]"
          priority={priority}
        />
        {shineEl}
      </div>
    );
  }

  if (forceTheme === "dark") {
    return (
      <div className={`relative shrink-0 flex items-center justify-center select-none ${hostClass} ${clipClass} ${curvedRingClass} ${className}`}>
        <Image
          src={darkSrc}
          alt="Bangladesh Debaters Society Logo"
          width={size}
          height={size}
          sizes={logoSizes}
          quality={75}
          loading={imgLoading}
          fetchPriority={imgFetchPriority}
          className="w-full h-full object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
          priority={priority}
        />
        {shineEl}
      </div>
    );
  }

  return (
    <div className={`relative shrink-0 flex items-center justify-center select-none ${hostClass} ${clipClass} ${curvedRingClass} ${className}`}>
      {/* Light Mode Logo (Dark Navy BDS text on Light/White backgrounds) */}
      <Image
        src={lightSrc}
        alt="Bangladesh Debaters Society Logo"
        width={size}
        height={size}
        sizes={logoSizes}
        quality={75}
        loading={imgLoading}
        fetchPriority={imgFetchPriority}
        className="w-full h-full object-contain dark:hidden filter drop-shadow-[0_1px_3px_rgba(11,37,69,0.12)]"
        priority={priority}
      />
      {/* Dark Mode Logo (White/Ice-Blue BDS text on Dark backgrounds) */}
      <Image
        src={darkSrc}
        alt="Bangladesh Debaters Society Logo"
        width={size}
        height={size}
        sizes={logoSizes}
        quality={75}
        loading="lazy"
        fetchPriority="auto"
        className="w-full h-full object-contain hidden dark:block filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
        priority={false}
      />
      {shineEl}
    </div>
  );
}
