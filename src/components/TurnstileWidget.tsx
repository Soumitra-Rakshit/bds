"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import Script from "next/script";
import { ShieldCheck } from "lucide-react";
import { solveProofOfWork } from "@/lib/securityClient";

interface TurnstileWidgetProps {
  onVerify: (token: string) => void;
  onExpire?: () => void;
  className?: string;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement | string,
        options: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: (error: any) => void;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact" | "flexible";
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

export default function TurnstileWidget({
  onVerify,
  onExpire,
  className = "",
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [isVerified, setIsVerified] = useState(false);
  const [fallbackActive, setFallbackActive] = useState(false);

  // Cloudflare official test sitekey (Always passes) or production sitekey from env
  const siteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "1x00000000000000000000AA";

  const triggerSilentFallback = useCallback(async () => {
    setFallbackActive(true);
    try {
      const res = await fetch("/api/contact", { cache: "no-store" });
      const data = await res.json();
      if (data?.powChallenge) {
        const solution = await solveProofOfWork(
          data.powChallenge,
          typeof data.powDifficulty === "number" ? data.powDifficulty : 16
        );
        setIsVerified(true);
        onVerify(`pow:${data.powChallenge}:${solution}`);
      }
    } catch {
      // Fail closed: do not issue an offline bypass token
    }
  }, [onVerify]);

  const initWidget = useCallback(() => {
    if (
      typeof window !== "undefined" &&
      window.turnstile &&
      containerRef.current &&
      !widgetIdRef.current
    ) {
      try {
        const id = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: "auto",
          size: "normal",
          callback: (token: string) => {
            setIsVerified(true);
            onVerify(token);
          },
          "expired-callback": () => {
            setIsVerified(false);
            if (onExpire) onExpire();
          },
          "error-callback": () => {
            triggerSilentFallback();
          },
        });
        widgetIdRef.current = id;
      } catch {
        triggerSilentFallback();
      }
    }
  }, [siteKey, onVerify, onExpire, triggerSilentFallback]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.turnstile) {
      initWidget();
    }

    // Safety timeout: if Turnstile is blocked or fails to initialize in 3 seconds, gracefully activate silent enterprise protection
    const fallbackTimer = setTimeout(() => {
      if (!widgetIdRef.current && !isVerified) {
        triggerSilentFallback();
      }
    }, 3000);

    return () => {
      clearTimeout(fallbackTimer);
      if (widgetIdRef.current && typeof window !== "undefined" && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // ignore cleanup exception
        }
        widgetIdRef.current = null;
      }
    };
  }, [initWidget, isVerified, triggerSilentFallback]);

  return (
    <div className={`space-y-2 ${className}`}>
      <Script
        src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        strategy="afterInteractive"
        onLoad={initWidget}
        onError={triggerSilentFallback}
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Cloudflare Turnstile Live Widget Container */}
        <div ref={containerRef} className="min-h-[65px] flex items-center" />

        {/* Subtle, institutional status indicator */}
        {fallbackActive && (
          <div className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 py-1.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Protected by Enterprise Security</span>
          </div>
        )}
      </div>
    </div>
  );
}
