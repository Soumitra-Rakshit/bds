"use client";

import React, { useState, useEffect, useRef } from "react";

/**
 * Bangladesh Debaters Society (BDS)
 * Premium Hero Kinetic Typography Component
 *
 * Implements a continuous, sophisticated vertical masked text-reveal animation
 * rotating between the three signature BDS ethos phrases with staggered word motion.
 *
 * Ethos Cycle:
 * 1. "every voice belongs."
 * 2. "diverse minds connect."
 * 3. "opportunity opens to all." */
const PHRASES = [
  "every voice belongs.",
  "diverse minds connect.",
  "opportunity opens to all.",
];

// Pre-split phrases into words for optimal performance
const PHRASE_WORDS = PHRASES.map((phrase) => phrase.split(" "));

// Motion constants
const INITIAL_DISPLAY_DURATION = 5200; // Initial display hold before first phrase transition
const DISPLAY_DURATION = 3200; // 3.2s phrase display time
const TRANSITION_DURATION = 1100; // 1100ms smooth overlapping blur cross-fade

function HeroKineticHeadline() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const isTabVisibleRef = useRef(true);
  const isInViewRef = useRef(true);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const settleTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    let observer: IntersectionObserver | null = null;
    if (headingRef.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          isInViewRef.current = entries[0]?.isIntersecting ?? true;
        },
        { threshold: 0.05 }
      );
      observer.observe(headingRef.current);
    }

    // 1. Tab visibility handling: pause animation when browser tab is hidden
    const handleVisibilityChange = () => {
      isTabVisibleRef.current = !document.hidden;
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // 2. Continuous rotation loop (only advances when tab is visible & heading is on screen)
    const scheduleNextRotation = (delayMs = DISPLAY_DURATION) => {
      timerRef.current = setTimeout(() => {
        if (!isTabVisibleRef.current || !isInViewRef.current) {
          scheduleNextRotation(DISPLAY_DURATION);
          return;
        }

        setCurrentIndex((curr) => {
          setPrevIndex(curr);
          setIsTransitioning(true);
          return (curr + 1) % PHRASES.length;
        });

        // Clear outgoing phrase and settle incoming phrase once transition completes
        settleTimerRef.current = setTimeout(() => {
          setPrevIndex(null);
          setIsTransitioning(false);
          scheduleNextRotation(DISPLAY_DURATION);
        }, TRANSITION_DURATION);
      }, delayMs);
    };

    scheduleNextRotation(INITIAL_DISPLAY_DURATION);

    return () => {
      if (observer) observer.disconnect();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      if (timerRef.current) clearTimeout(timerRef.current);
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
    };
  }, []);

  const currentWords = PHRASE_WORDS[currentIndex];
  const prevWords = prevIndex !== null ? PHRASE_WORDS[prevIndex] : null;

  return (
    <h2 ref={headingRef} className="text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.22] pb-1 text-[#4374DA] dark:text-[#96CCDE] font-editorial-en">
      {/* Accessible screen reader announcement (WCAG Polite Live Region) */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {PHRASES[currentIndex]}
      </span>

      {/* Visual Kinetic Masked Text Stage with Optical Motion Blur Space */}
      <span
        aria-hidden="true"
        className="bds-kinetic-stage grid grid-cols-1 [grid-template-areas:'stack'] relative overflow-hidden py-3 sm:py-4 -my-2 sm:-my-2.5 select-none [mask-image:linear-gradient(to_bottom,transparent_0%,black_10%,black_90%,transparent_100%)] [-webkit-mask-image:linear-gradient(to_bottom,transparent_0%,black_10%,black_90%,transparent_100%)]"
      >
        {/* Sizer: Invisible ghost of longest phrase ensuring zero layout shift across all viewports */}
        <span
          className="[grid-area:stack] invisible pointer-events-none select-none opacity-0 pb-0.5"
          aria-hidden="true"
        >
          opportunity opens to all.
        </span>

        {/* Outgoing phrase during transition */}
        {prevWords !== null && (
          <span
            key={`prev-${prevIndex}`}
            className="[grid-area:stack] block pointer-events-none select-none"
          >
            {prevWords.map((word, idx) => (
              <span
                key={idx}
                style={{ "--word-idx": idx } as React.CSSProperties}
                className="bds-kinetic-word-exit inline-block mr-[0.28em] last:mr-0"
              >
                {word}
              </span>
            ))}
          </span>
        )}

        {/* Incoming or fully settled resting phrase */}
        <span
          key={`curr-${currentIndex}`}
          className="[grid-area:stack] block select-none"
        >
          {currentWords.map((word, idx) => (
            <span
              key={idx}
              style={{ "--word-idx": idx } as React.CSSProperties}
              className={
                isTransitioning
                  ? "bds-kinetic-word-enter inline-block mr-[0.28em] last:mr-0"
                  : "inline-block mr-[0.28em] last:mr-0"
              }
            >
              {word}
            </span>
          ))}
        </span>
      </span>
    </h2>
  );
}

export default React.memo(HeroKineticHeadline);
