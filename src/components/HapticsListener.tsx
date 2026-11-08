"use client";

import { useEffect } from "react";
import { haptics, isHapticsSupported } from "@/lib/haptics";

/**
 * Global Haptic Feedback Delegated Listener
 *
 * Provides subtle, tactile feedback on Android and vibration-supported browsers.
 * Operates passively on legitimate click/tap events so ordinary scrolling,
 * dragging, and hovering never trigger vibration.
 */
export default function HapticsListener() {
  useEffect(() => {
    if (!isHapticsSupported()) return;

    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Find closest interactive element
      const interactiveEl = target.closest<HTMLElement>(
        "[data-haptic], button, a[href], input[type='checkbox'], input[type='radio'], select, [role='button'], summary"
      );
      if (!interactiveEl) return;

      const customHaptic = interactiveEl.getAttribute("data-haptic");
      if (customHaptic === "none") return;

      // Route by explicit data-haptic attribute or element nature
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
        case "light":
          haptics.light();
          break;
        default:
          // Check element nature for subtle differentiation
          if (
            interactiveEl.tagName === "SELECT" ||
            interactiveEl.getAttribute("type") === "checkbox" ||
            interactiveEl.getAttribute("type") === "radio"
          ) {
            haptics.selection();
          } else {
            // General buttons, navigation links, and pills
            haptics.light();
          }
          break;
      }
    };

    document.addEventListener("click", handleGlobalClick, {
      capture: true,
      passive: true,
    });

    return () => {
      document.removeEventListener("click", handleGlobalClick, {
        capture: true,
      });
    };
  }, []);

  return null;
}
