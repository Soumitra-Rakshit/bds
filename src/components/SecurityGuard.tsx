"use client";

import { useEffect } from "react";

export default function SecurityGuard() {
  useEffect(() => {
    // 1. Disable Right-Click Context Menu (Stops "View page source" and "Inspect")
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      return false;
    };

    // 2. Disable Keyboard Shortcuts for Source Inspection & DevTools
    const handleKeyDown = (e: KeyboardEvent) => {
      const isCtrlOrCmd = e.ctrlKey || e.metaKey;

      // F12 -> DevTools
      if (e.key === "F12" || e.keyCode === 123) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Ctrl + U -> View Page Source
      if (isCtrlOrCmd && (e.key === "u" || e.key === "U" || e.keyCode === 85)) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Ctrl + Shift + I -> DevTools Inspect Element
      if (isCtrlOrCmd && e.shiftKey && (e.key === "I" || e.key === "i" || e.keyCode === 73)) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Ctrl + Shift + J -> DevTools Console
      if (isCtrlOrCmd && e.shiftKey && (e.key === "J" || e.key === "j" || e.keyCode === 74)) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Ctrl + Shift + C -> DevTools Inspect Element Picker
      if (isCtrlOrCmd && e.shiftKey && (e.key === "C" || e.key === "c" || e.keyCode === 67)) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }

      // Ctrl + S -> Save Page As
      if (isCtrlOrCmd && (e.key === "s" || e.key === "S" || e.keyCode === 83)) {
        e.preventDefault();
        e.stopPropagation();
        return false;
      }
    };

    // 3. Institutional Security Console Warning
    const warnConsole = () => {
      try {
        console.clear();
        console.log(
          "%c[SECURITY PROTOCOL ACTIVE] Bangladesh Debaters Society",
          "color: #F59E0B; font-size: 16px; font-weight: bold; background: #0B1528; padding: 6px 12px; border-radius: 6px;"
        );
        console.log(
          "%cThis is an institutional system under zero-trust policy. Unauthorized source code extraction, DOM tampering, or script injection is logged and prohibited.",
          "color: #94A3B8; font-size: 12px; line-height: 1.5;"
        );
      } catch {
        // Safe fallback
      }
    };

    warnConsole();
    const interval = setInterval(warnConsole, 3000);

    window.addEventListener("contextmenu", handleContextMenu, { capture: true });
    window.addEventListener("keydown", handleKeyDown, { capture: true });

    return () => {
      clearInterval(interval);
      window.removeEventListener("contextmenu", handleContextMenu, { capture: true });
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
    };
  }, []);

  return null;
}
