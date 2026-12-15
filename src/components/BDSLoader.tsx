"use client";

import React from "react";
import BDSBrandLogo from "@/components/BDSBrandLogo";

export default function BDSLoader({
  fullScreen = false,
  label = "Loading...",
}: {
  fullScreen?: boolean;
  label?: string;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 select-none ${
        fullScreen ? "min-h-[100dvh] w-full" : "min-h-[55vh] w-full py-16"
      }`}
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="relative flex items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute -inset-4 rounded-full bg-[#4374DA]/15 dark:bg-[#96CCDE]/15 blur-xl animate-pulse"
        />
        <BDSBrandLogo size={64} className="w-16 h-16 sm:w-[72px] sm:h-[72px]" priority shineMode="loader" />
      </div>
    </div>
  );
}
