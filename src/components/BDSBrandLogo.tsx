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
}: BDSBrandLogoProps) {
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
  const logoSizes = `${Math.max(size * 2, 96)}px`;

  const curvedRingClass =
    variant === "curved"
      ? "rounded-[22%] ring-1 ring-[#0B2545]/10 dark:ring-white/15"
      : shine
      ? "rounded-xl"
      : "";
  const clipClass = shine ? "overflow-hidden" : "";

  if (forceTheme === "light") {
    return (
      <div className={`relative shrink-0 flex items-center justify-center select-none ${clipClass} ${curvedRingClass} ${className}`}>
        <Image
          src={lightSrc}
          alt="Bangladesh Debaters Society Logo"
          width={size}
          height={size}
          sizes={logoSizes}
          className="w-full h-full object-contain filter drop-shadow-[0_1px_3px_rgba(11,37,69,0.12)]"
          priority={priority}
        />
        {shine && <span aria-hidden="true" className="bds-logo-corner-shine" />}
      </div>
    );
  }

  if (forceTheme === "dark") {
    return (
      <div className={`relative shrink-0 flex items-center justify-center select-none ${clipClass} ${curvedRingClass} ${className}`}>
        <Image
          src={darkSrc}
          alt="Bangladesh Debaters Society Logo"
          width={size}
          height={size}
          sizes={logoSizes}
          className="w-full h-full object-contain filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
          priority={priority}
        />
        {shine && <span aria-hidden="true" className="bds-logo-corner-shine" />}
      </div>
    );
  }

  return (
    <div className={`relative shrink-0 flex items-center justify-center select-none ${clipClass} ${curvedRingClass} ${className}`}>
      {/* Light Mode Logo (Dark Navy BDS text on Light/White backgrounds) */}
      <Image
        src={lightSrc}
        alt="Bangladesh Debaters Society Logo"
        width={size}
        height={size}
        sizes={logoSizes}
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
        className="w-full h-full object-contain hidden dark:block filter drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
        priority={priority}
      />
      {shine && <span aria-hidden="true" className="bds-logo-corner-shine" />}
    </div>
  );
}
