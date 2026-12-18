"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import type { LeadershipTenurePanel } from "@/content/siteContent";
import { canOptimizeWithNextImage } from "@/lib/imageOptimization";

interface ExecutivePanelShowcaseProps {
  panel: LeadershipTenurePanel;
  tenure: string;
  variant: "home" | "leadership";
}

function renderFormattedParagraph(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="text-slate-900 dark:text-white font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function ExecutivePanelShowcase({
  panel,
  tenure,
  variant,
}: ExecutivePanelShowcaseProps) {
  const photoUrl = panel.photoUrl?.trim() || "";
  const caption = panel.caption?.trim() || "";
  const paragraphs = (panel.description || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  const endingLine = panel.endingLine?.trim() || "";

  const hasPhoto = Boolean(photoUrl);
  const hasNarrative = Boolean(caption || paragraphs.length > 0 || endingLine);

  if (!hasPhoto && !hasNarrative) {
    return null;
  }

  const isHome = variant === "home";
  const altText =
    panel.title?.trim() || `Bangladesh Debaters Society Executive Committee ${tenure}`;
  const optimizePhoto = canOptimizeWithNextImage(photoUrl);

  return (
    <div
      className={
        isHome
          ? "editorial-card rounded-[28px] sm:rounded-[32px] overflow-hidden p-0 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-8 items-center shadow-[0_16px_45px_-10px_rgba(11,37,69,0.14)] dark:shadow-[0_20px_55px_-12px_rgba(0,0,0,0.7)]"
          : "flex-1 min-w-0 editorial-card rounded-[32px] p-5 sm:p-7 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center"
      }
    >
      {hasPhoto && (
        <div
          className={
            hasNarrative
              ? `lg:col-span-7 order-1 lg:order-2${isHome ? " w-full" : ""}`
              : `lg:col-span-12${isHome ? " w-full" : ""}`
          }
        >
          {isHome ? (
            <Link
              href="/leadership"
              prefetch={false}
              className="block lg:rounded-2xl overflow-hidden border-b lg:border border-slate-200/80 dark:border-white/10 bg-slate-900 shadow-sm lg:shadow-lg group"
            >
              {optimizePhoto ? (
                <Image
                  src={photoUrl}
                  alt={altText}
                  width={1600}
                  height={1067}
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  quality={75}
                  loading="lazy"
                  fetchPriority="low"
                  decoding="async"
                  className="w-full h-auto object-contain block transition-transform duration-500 group-hover:scale-[1.015]"
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={photoUrl}
                  alt={altText}
                  className="w-full h-auto object-contain block transition-transform duration-500 group-hover:scale-[1.015]"
                  loading="lazy"
                  decoding="async"
                />
              )}
            </Link>
          ) : (
            <div className="rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-slate-900 shadow-lg">
              {optimizePhoto ? (
                <Image
                  src={photoUrl}
                  alt={altText}
                  width={1600}
                  height={1067}
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  quality={85}
                  loading="eager"
                  fetchPriority="high"
                  decoding="sync"
                  className="w-full h-auto object-contain block"
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={photoUrl}
                  alt={altText}
                  className="w-full h-auto object-contain block"
                  loading="eager"
                  decoding="sync"
                />
              )}
            </div>
          )}
        </div>
      )}

      {hasNarrative && (
        <div
          className={`${
            hasPhoto ? "lg:col-span-5 order-2 lg:order-1" : "lg:col-span-12"
          } ${isHome ? "p-5 sm:p-7 lg:p-0 " : ""}space-y-4 text-left`}
        >
          {caption && (
            <blockquote
              className={
                isHome
                  ? "p-3.5 sm:p-4 rounded-2xl bg-[#4374DA]/[0.06] dark:bg-white/[0.04] border-l-4 border-[#4374DA] dark:border-[#96CCDE] text-sm sm:text-base lg:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en leading-snug shadow-xs"
                  : "pl-4 border-l-4 border-[#4374DA] dark:border-[#96CCDE] text-base sm:text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en leading-snug"
              }
            >
              {caption}
            </blockquote>
          )}

          {paragraphs.length > 0 && (
            <div
              className={
                isHome
                  ? "space-y-2.5 sm:space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-sans"
                  : "space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed font-sans"
              }
            >
              {paragraphs.map((paragraph, idx) => (
                <p key={idx} className="whitespace-pre-line">
                  {renderFormattedParagraph(paragraph)}
                </p>
              ))}
            </div>
          )}

          {endingLine && (
            <div
              className={
                isHome
                  ? "pt-2 border-t border-slate-200/60 dark:border-white/10"
                  : "pt-2"
              }
            >
              <span className="inline-block text-sm sm:text-base font-bold text-[#2B5AC2] dark:text-[#96CCDE] font-editorial-en tracking-tight">
                {endingLine}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
