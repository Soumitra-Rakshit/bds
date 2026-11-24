"use client";

import { useEffect, useRef } from "react";
import { haptics, isHapticsSupported } from "@/lib/haptics";

/**
 * Global Precision Haptic Feedback Listener
 *
 * Strictly constrained to:
 * 1. Intentional action buttons (buttons, .btn-bds-primary, .btn-bds-secondary, [role='button'])
 * 2. Search inputs (focus, clear, search suggestion controls)
 * 3. Form controls where necessary (checkboxes, radio buttons, select dropdowns)
 *
 * NEVER triggers on:
 * - Cards or blocks (.editorial-card, div blocks, sections, articles, image banners)
 * - Page scrolling or drag gestures (using click/focus instead of pointerdown)
 * - Regular text, headings, or content links
 * - Random non-interactive elements or background decor
 */
export default function HapticsListener() {
  const lastTouchTimeRef = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined" || !isHapticsSupported()) return;

    // 1. Click Listener (Only triggers on completed, intentional taps/clicks — never on scroll/drag)
    const handleClick = (e: MouseEvent) => {
      const target =
        e.target instanceof Element
          ? e.target
          : e.target instanceof Node
          ? e.target.parentElement
          : null;
      if (!target) return;

      // STRICT BLOCK / CARD EXCLUSION:
      // Tapping on cards, circulars, or blocks must NEVER trigger haptics.
      // Only an explicit button located inside a card may vibrate.
      const card = target.closest(".editorial-card");
      const buttonInCard = target.closest(
        "button, .btn-bds-primary, .btn-bds-secondary, [role='button'], [data-haptic]"
      );

      if (card && !buttonInCard) {
        return;
      }

      // Find closest valid interactive element
      const el = target.closest<HTMLElement>(
        "button, a.btn-bds-primary, a.btn-bds-secondary, a[role='button'], [role='button'], input[type='checkbox'], input[type='radio'], select, .mobile-tab-btn, .mobile-debate-pill, [data-haptic]"
      );
      if (!el) return;

      // Strict opt-outs:
      // - Explicitly disabled or marked data-haptic="none"
      // - Entire cards or large layout containers
      if (
        el.getAttribute("data-haptic") === "none" ||
        el.hasAttribute("disabled") ||
        el.getAttribute("aria-disabled") === "true" ||
        el.classList.contains("editorial-card")
      ) {
        return;
      }

      // Throttle rapid multiple clicks
      const now = Date.now();
      if (now - lastTouchTimeRef.current < 45) return;
      lastTouchTimeRef.current = now;

      const customHaptic = el.getAttribute("data-haptic");

      if (customHaptic) {
        switch (customHaptic) {
          case "medium":
            haptics.medium();
            break;
          case "selection":
            haptics.selection();
            break;
          case "success":
            haptics.success();
            break;
          case "error":
            haptics.error();
            break;
          default:
            haptics.light();
            break;
        }
        return;
      }

      // Contextual routing for verified buttons and controls
      if (
        el.tagName === "SELECT" ||
        el.getAttribute("type") === "checkbox" ||
        el.getAttribute("type") === "radio"
      ) {
        haptics.selection();
      } else if (
        el.classList.contains("btn-bds-primary") ||
        el.id === "m-tab-menu" ||
        el.getAttribute("type") === "submit"
      ) {
        haptics.medium();
      } else {
        haptics.light();
      }
    };

    // 2. Search Focus Listener: Subtle tactile pulse when intentionally engaging search
    const handleFocusIn = (e: FocusEvent) => {
      if (!(e.target instanceof HTMLElement)) return;
      const target = e.target;

      const isSearchInput =
        target.tagName === "INPUT" &&
        (target.getAttribute("type") === "search" ||
          /search/i.test(target.getAttribute("placeholder") || "") ||
          /search/i.test(target.getAttribute("name") || "") ||
          /search/i.test(target.getAttribute("id") || ""));

      if (isSearchInput) {
        const now = Date.now();
        if (now - lastTouchTimeRef.current < 150) return;
        lastTouchTimeRef.current = now;
        haptics.selection();
      }
    };

    document.addEventListener("click", handleClick, {
      capture: true,
      passive: true,
    });
    document.addEventListener("focusin", handleFocusIn, {
      capture: true,
      passive: true,
    });

    return () => {
      document.removeEventListener("click", handleClick, {
        capture: true,
      });
      document.removeEventListener("focusin", handleFocusIn, {
        capture: true,
      });
    };
  }, []);

  return null;
}
