"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import BDSBrandLogo from "@/components/BDSBrandLogo";
import { AdminThemeToggle } from "../components/AdminPolish";

export interface DispatchedResetEmail {
  from: string;
  to: string;
  subject: string;
  verificationCode: string;
  securityNotice: string;
}

export interface AdminLoginVaultProps {
  authView: "login" | "lost_password" | "reset_password";
  setAuthView: (v: "login" | "lost_password" | "reset_password") => void;
  usernameOrEmail: string;
  setUsernameOrEmail: (v: string) => void;
  loginPassword: string;
  setLoginPassword: (v: string) => void;
  rememberMe: boolean;
  setRememberMe: (v: boolean) => void;
  showPassword: boolean;
  setShowPassword: (v: boolean) => void;
  authError: string;
  setAuthError: (v: string) => void;
  authNotice: string;
  setAuthNotice: (v: string) => void;
  authSuccess: string;
  isSubmitting: boolean;
  isUnlocking: boolean;
  authShakeCount: number;
  clientIp: string;
  ipLockoutUntil: number | null;
  setIpLockoutUntil: (v: number | null) => void;
  lockoutRemainingSeconds: number;
  resetIdentifier: string;
  setResetIdentifier: (v: string) => void;
  inputResetCode: string;
  setInputResetCode: (v: string) => void;
  newResetPassword: string;
  setNewResetPassword: (v: string) => void;
  confirmResetPassword: string;
  setConfirmResetPassword: (v: string) => void;
  showResetPassword: boolean;
  setShowResetPassword: (v: boolean) => void;
  isEmailModalOpen: boolean;
  setIsEmailModalOpen: (v: boolean) => void;
  dispatchedEmail: DispatchedResetEmail | null;
  onLogin: (e: React.FormEvent) => void;
  onRequestPasswordReset: (e: React.FormEvent) => void;
  onCompletePasswordReset: (e: React.FormEvent) => void;
}

type CharacterMood = "idle" | "typing" | "shy" | "peeking" | "worried" | "celebrating";

export function AdminLoginVault({
  authView,
  setAuthView,
  usernameOrEmail,
  setUsernameOrEmail,
  loginPassword,
  setLoginPassword,
  rememberMe,
  setRememberMe,
  showPassword,
  setShowPassword,
  authError,
  setAuthError,
  authNotice,
  setAuthNotice,
  authSuccess,
  isSubmitting,
  isUnlocking,
  authShakeCount,
  clientIp,
  ipLockoutUntil,
  lockoutRemainingSeconds,
  resetIdentifier,
  setResetIdentifier,
  inputResetCode,
  setInputResetCode,
  newResetPassword,
  setNewResetPassword,
  confirmResetPassword,
  setConfirmResetPassword,
  showResetPassword,
  setShowResetPassword,
  isEmailModalOpen,
  setIsEmailModalOpen,
  dispatchedEmail,
  onLogin,
  onRequestPasswordReset,
  onCompletePasswordReset,
}: AdminLoginVaultProps) {
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [focusedField, setFocusedField] = useState<"none" | "identifier" | "password">("none");
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const isLocked = Boolean(ipLockoutUntil && Date.now() < ipLockoutUntil);

  const activePasswordVisible =
    authView === "reset_password" ? showResetPassword : showPassword;

  const activeIdentifierLength =
    authView === "login"
      ? usernameOrEmail.length
      : authView === "lost_password"
      ? resetIdentifier.length
      : inputResetCode.length;

  const mood: CharacterMood =
    isUnlocking || Boolean(authSuccess)
      ? "celebrating"
      : Boolean(authError) || isLocked
      ? "worried"
      : focusedField === "password" && !activePasswordVisible
      ? "shy"
      : focusedField === "password" && activePasswordVisible
      ? "peeking"
      : focusedField === "identifier"
      ? "typing"
      : "idle";

  const vaultState =
    isUnlocking || authSuccess
      ? "unlocking"
      : authError || isLocked
      ? "error"
      : isSubmitting
      ? "verifying"
      : "locked";

  // Smooth GPU cursor tracking across the viewport using CSS custom properties
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = requestAnimationFrame(() => {
        const rect = stageEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / Math.max(240, window.innerWidth * 0.36)));
        const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / Math.max(220, window.innerHeight * 0.36)));
        stageEl.style.setProperty("--mx", nx.toFixed(3));
        stageEl.style.setProperty("--my", ny.toFixed(3));
      });
    };

    const handlePointerLeave = () => {
      stageEl.style.setProperty("--mx", "0");
      stageEl.style.setProperty("--my", "0");
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", handlePointerLeave);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("mouseleave", handlePointerLeave);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Update subtle typing gaze progression as identifier characters are entered
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const bias = Math.min(1, activeIdentifierLength / 22);
    stageEl.style.setProperty("--type-bias", bias.toFixed(2));
  }, [activeIdentifierLength]);

  const handleCapsLockCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

  // Compute CSS transforms per mood for body lean and pupil gaze
  const pupilStyle = (() => {
    switch (mood) {
      case "shy":
        return { transform: "translate3d(-4.2px, -2.2px, 0)" };
      case "peeking":
        return { transform: "translate3d(4.4px, 0.8px, 0)" };
      case "typing":
        return {
          transform:
            "translate3d(calc(3.2px + var(--type-bias, 0) * 1.4px), 1.4px, 0)",
        };
      case "worried":
        return { transform: "translate3d(0px, -1.2px, 0)" };
      case "celebrating":
        return { transform: "translate3d(0px, -1.8px, 0)" };
      default:
        return {
          transform:
            "translate3d(calc(var(--mx, 0) * 3.6px), calc(var(--my, 0) * 2.8px), 0)",
        };
    }
  })();

  const dotEyeGazeStyle = (() => {
    switch (mood) {
      case "shy":
        return { transform: "translate3d(-5px, -1.5px, 0)" };
      case "peeking":
        return { transform: "translate3d(5px, 0.8px, 0)" };
      case "typing":
        return {
          transform:
            "translate3d(calc(4px + var(--type-bias, 0) * 1.5px), 1.2px, 0)",
        };
      case "worried":
        return { transform: "translate3d(0px, -1px, 0)" };
      case "celebrating":
        return { transform: "translate3d(0px, -1.5px, 0)" };
      default:
        return {
          transform:
            "translate3d(calc(var(--mx, 0) * 3.8px), calc(var(--my, 0) * 2.6px), 0)",
        };
    }
  })();

  const actorLeanStyle = (weight: number) => {
    switch (mood) {
      case "shy":
        return {
          transform: `translate3d(${(-7 * weight).toFixed(1)}px, 0, 0) rotate(${(-5.5 * weight).toFixed(1)}deg)`,
        };
      case "peeking":
        return {
          transform: `translate3d(${(5.5 * weight).toFixed(1)}px, 0, 0) rotate(${(3.5 * weight).toFixed(1)}deg)`,
        };
      case "typing":
        return {
          transform: `translate3d(${(4.5 * weight).toFixed(1)}px, 0, 0) rotate(${(2.4 * weight).toFixed(1)}deg)`,
        };
      case "worried":
        return { transform: "translate3d(0, 0, 0) rotate(0deg)" };
      case "celebrating":
        return { transform: "translate3d(0, 0, 0) rotate(0deg)" };
      default:
        return {
          transform: `translate3d(calc(var(--mx, 0) * ${(3.2 * weight).toFixed(1)}px), 0, 0) rotate(calc(var(--mx, 0) * ${(2.1 * weight).toFixed(1)}deg))`,
        };
    }
  };

  const resetFormAlerts = () => {
    setAuthError("");
    setAuthNotice("");
  };

  return (
    <div
      id="bds-admin-portal"
      data-vault-state={vaultState}
      className="min-h-[100dvh] w-full flex flex-col items-center justify-center px-3.5 py-5 sm:px-6 sm:py-8 relative overflow-x-hidden bg-[#F3F6FB] dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 transition-colors duration-300"
    >
      {/* Subtle Ambient Background Halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-32 left-1/4 w-[460px] h-[460px] rounded-full bg-[#4374DA]/10 dark:bg-[#4374DA]/15 blur-[110px]" />
        <div className="absolute -bottom-32 right-1/4 w-[420px] h-[420px] rounded-full bg-[#7C3AED]/8 dark:bg-[#7C3AED]/14 blur-[110px]" />
      </div>

      {/* Top Minimal Utility Bar */}
      <div className="relative z-10 w-full max-w-[920px] flex items-center justify-between gap-3 mb-3 sm:mb-4 px-1">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-full text-[12.5px] font-medium text-slate-600 dark:text-slate-300 bg-white/75 dark:bg-white/[0.06] hover:bg-white dark:hover:bg-white/[0.11] border border-slate-200/80 dark:border-white/12 backdrop-blur-xl shadow-[0_2px_10px_rgba(11,37,69,0.05),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-all active:scale-95"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to BDS</span>
        </Link>

        <div className="flex items-center gap-2">
          <AdminThemeToggle compact />
        </div>
      </div>

      {/* Main Split Card */}
      <div
        key={authShakeCount}
        className={`relative z-10 w-full max-w-[920px] rounded-[24px] sm:rounded-[30px] overflow-hidden grid grid-cols-1 md:grid-cols-12 bg-white/90 dark:bg-[#121216]/94 border border-slate-200/90 dark:border-white/10 backdrop-blur-2xl shadow-[0_24px_64px_rgba(11,37,69,0.10),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_28px_72px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.08)] ${
          authShakeCount > 0 ? "bds-vault-shake" : ""
        }`}
      >
        {/* LEFT PANEL — Expressive 4-Character Animated Stage */}
        <div
          ref={stageRef}
          className="md:col-span-6 relative flex flex-col items-center justify-end overflow-hidden bg-gradient-to-b from-[#EFF3F9] via-[#E8EEF6] to-[#E2E9F3] dark:from-[#18181D] dark:via-[#141418] dark:to-[#101014] border-b md:border-b-0 md:border-r border-slate-200/80 dark:border-white/10 h-[205px] sm:h-[230px] md:h-auto md:min-h-[540px] px-4 pt-5 pb-7 sm:pb-9 select-none"
        >
          {/* Subtle Water-Drop Specular Corner Sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 w-44 h-44 rounded-br-full bg-gradient-to-br from-white/55 via-white/10 to-transparent dark:from-white/10 dark:via-transparent"
          />

          {/* Subtle Mood Indicator Pill (Top Left of Stage) */}
          <div className="absolute top-3.5 left-4 sm:top-5 sm:left-5 flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium tracking-tight bg-white/65 dark:bg-white/[0.08] text-slate-600 dark:text-slate-300 border border-white/80 dark:border-white/10 backdrop-blur-md shadow-xs">
            <span
              className={`w-1.5 h-1.5 rounded-full transition-colors ${
                mood === "celebrating"
                  ? "bg-emerald-500"
                  : mood === "worried"
                  ? "bg-rose-500"
                  : mood === "shy"
                  ? "bg-[#4374DA]"
                  : mood === "peeking"
                  ? "bg-amber-500"
                  : "bg-slate-400 dark:bg-slate-400"
              }`}
            />
            <span>
              {mood === "celebrating"
                ? "Verified"
                : mood === "worried"
                ? isLocked
                  ? "Vault Locked"
                  : "Check Details"
                : mood === "shy"
                ? "Privacy Shield"
                : mood === "peeking"
                ? "Password Visible"
                : mood === "typing"
                ? "Reading ID"
                : "Executive Gate"}
            </span>
          </div>

          {/* Scaled Character Assembly Anchored to Stage Floor */}
          <div
            className={`relative w-[290px] h-[215px] origin-bottom scale-[0.76] sm:scale-[0.86] md:scale-[1.06] lg:scale-[1.12] flex items-end justify-center ${
              mood === "worried" ? "bds-char-worried" : ""
            }`}
          >
            {/* Soft Floor Contact Shadow */}
            <div
              aria-hidden="true"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[256px] h-[16px] rounded-full bg-slate-900/12 dark:bg-black/45 blur-[6px]"
            />

            {/* CHARACTER 1: Tall Purple Rounded-Rectangle (Back Left) */}
            <div
              className={`bds-char-actor absolute left-[34px] bottom-[4px] z-10 ${
                mood === "idle" ? "bds-char-idle-1" : ""
              } ${mood === "celebrating" ? "bds-char-celebrating" : ""}`}
              style={actorLeanStyle(0.9)}
            >
              <div className="relative w-[82px] h-[186px] rounded-t-[20px] rounded-b-[10px] bg-gradient-to-b from-[#7C3AED] to-[#5B21B6] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_12px_24px_rgba(91,33,182,0.28)]">
                {/* Face Container */}
                <div
                  className="bds-char-face absolute top-[26px] left-0 right-0 flex flex-col items-center"
                  style={
                    mood === "shy"
                      ? { transform: "translate3d(-7px, -2px, 0)" }
                      : mood === "peeking"
                      ? { transform: "translate3d(6px, 0, 0)" }
                      : undefined
                  }
                >
                  {/* Worried Brows */}
                  {mood === "worried" && (
                    <div className="flex items-center justify-between w-[42px] -mb-0.5">
                      <span className="w-3.5 h-[2.5px] rounded-full bg-[#1E1B4B] -rotate-12" />
                      <span className="w-3.5 h-[2.5px] rounded-full bg-[#1E1B4B] rotate-12" />
                    </div>
                  )}

                  {/* Eyes Row */}
                  <div className="flex items-center justify-center gap-[10px]">
                    {[0, 1].map((idx) =>
                      mood === "shy" ? (
                        <div
                          key={idx}
                          className="w-[14px] h-[14px] flex items-center justify-center"
                        >
                          <div className="w-[13px] h-[3px] rounded-full bg-[#1E1B4B] -rotate-6" />
                        </div>
                      ) : mood === "celebrating" ? (
                        <div
                          key={idx}
                          className="w-[14px] h-[14px] flex items-center justify-center"
                        >
                          <svg viewBox="0 0 16 10" className="w-[13px] h-[9px]">
                            <path
                              d="M2 8 Q8 1 14 8"
                              fill="none"
                              stroke="#FFFFFF"
                              strokeWidth="2.6"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                      ) : (
                        <div
                          key={idx}
                          className="bds-char-eye w-[14px] h-[14px] rounded-full bg-white flex items-center justify-center overflow-hidden shadow-inner"
                        >
                          <div
                            className="bds-char-pupil w-[6.5px] h-[6.5px] rounded-full bg-[#111827]"
                            style={pupilStyle}
                          />
                        </div>
                      )
                    )}
                  </div>

                  {/* Mouth */}
                  <div className="mt-[9px] flex items-center justify-center h-[16px]">
                    {mood === "celebrating" ? (
                      <svg viewBox="0 0 22 12" className="w-[18px] h-[11px]">
                        <path
                          d="M3 2 Q11 11 19 2"
                          fill="none"
                          stroke="#1E1B4B"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : mood === "worried" ? (
                      <div className="bds-char-mouth w-[11px] h-[13px] rounded-full bg-[#1E1B4B]" />
                    ) : mood === "shy" ? (
                      <div className="bds-char-mouth w-[10px] h-[3px] rounded-full bg-[#1E1B4B]" />
                    ) : (
                      <div className="bds-char-mouth w-[5px] h-[13px] rounded-full bg-[#1E1B4B]" />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* CHARACTER 2: Tall Slim Pink/Magenta Block (Back Center-Right) */}
            <div
              className={`bds-char-actor absolute left-[122px] bottom-[4px] z-10 ${
                mood === "idle" ? "bds-char-idle-2" : ""
              } ${mood === "celebrating" ? "bds-char-celebrating" : ""}`}
              style={{
                ...actorLeanStyle(1.05),
                animationDelay: mood === "celebrating" ? "90ms" : undefined,
              }}
            >
              <div className="relative w-[56px] h-[146px] rounded-t-[16px] rounded-b-[10px] bg-gradient-to-b from-[#EC4899] to-[#BE185D] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_12px_22px_rgba(190,24,93,0.26)]">
                <div
                  className="bds-char-face absolute top-[22px] left-0 right-0 flex flex-col items-center"
                  style={
                    mood === "shy"
                      ? { transform: "translate3d(-6px, -2px, 0)" }
                      : mood === "peeking"
                      ? { transform: "translate3d(5px, 0, 0)" }
                      : undefined
                  }
                >
                  {mood === "worried" && (
                    <div className="flex items-center justify-between w-[30px] -mb-0.5">
                      <span className="w-2.5 h-[2px] rounded-full bg-[#3B0764] -rotate-12" />
                      <span className="w-2.5 h-[2px] rounded-full bg-[#3B0764] rotate-12" />
                    </div>
                  )}

                  <div className="flex items-center justify-center gap-[6px]">
                    {[0, 1].map((idx) =>
                      mood === "shy" ? (
                        <div
                          key={idx}
                          className="w-[12px] h-[12px] flex items-center justify-center"
                        >
                          <div className="w-[10px] h-[2.5px] rounded-full bg-[#3B0764] rotate-6" />
                        </div>
                      ) : mood === "celebrating" ? (
                        <div
                          key={idx}
                          className="w-[12px] h-[12px] flex items-center justify-center"
                        >
                          <svg viewBox="0 0 14 9" className="w-[11px] h-[8px]">
                            <path
                              d="M2 7 Q7 1 12 7"
                              fill="none"
                              stroke="#FFFFFF"
                              strokeWidth="2.4"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                      ) : (
                        <div
                          key={idx}
                          className="bds-char-eye delay-1 w-[12px] h-[12px] rounded-full bg-white flex items-center justify-center overflow-hidden shadow-inner"
                        >
                          <div
                            className="bds-char-pupil w-[5.5px] h-[5.5px] rounded-full bg-[#111827]"
                            style={pupilStyle}
                          />
                        </div>
                      )
                    )}
                  </div>

                  {/* Subtle Mouth */}
                  <div className="mt-[8px] flex items-center justify-center h-[10px]">
                    {mood === "celebrating" ? (
                      <svg viewBox="0 0 18 10" className="w-[14px] h-[9px]">
                        <path
                          d="M2 2 Q9 9 16 2"
                          fill="none"
                          stroke="#3B0764"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : mood === "worried" ? (
                      <div className="bds-char-mouth w-[8px] h-[8px] rounded-full bg-[#3B0764]" />
                    ) : (
                      <div className="bds-char-mouth w-[10px] h-[2.5px] rounded-full bg-[#3B0764]/80" />
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* CHARACTER 3: Wide Orange Semi-Circle Dome (Front Left) */}
            <div
              className={`bds-char-actor absolute left-[12px] bottom-[4px] z-20 ${
                mood === "idle" ? "bds-char-idle-3" : ""
              } ${mood === "celebrating" ? "bds-char-celebrating" : ""}`}
              style={{
                ...actorLeanStyle(0.8),
                animationDelay: mood === "celebrating" ? "50ms" : undefined,
              }}
            >
              <div className="relative w-[138px] h-[74px] rounded-t-[74px] rounded-b-[12px] bg-gradient-to-b from-[#FB923C] to-[#EA580C] shadow-[inset_0_2px_0_rgba(255,255,255,0.34),0_10px_22px_rgba(234,88,12,0.26)]">
                <div
                  className="bds-char-face absolute top-[22px] left-0 right-0 flex flex-col items-center"
                  style={
                    mood === "shy"
                      ? { transform: "translate3d(-9px, 2px, 0)" }
                      : mood === "peeking"
                      ? { transform: "translate3d(7px, -1px, 0)" }
                      : undefined
                  }
                >
                  {/* Eyes Row */}
                  <div className="flex items-center justify-center gap-[22px]">
                    {[0, 1].map((idx) =>
                      mood === "shy" ? (
                        <div
                          key={idx}
                          className="w-[10px] h-[10px] flex items-center justify-center"
                        >
                          <div className="w-[9px] h-[2.5px] rounded-full bg-[#111827]" />
                        </div>
                      ) : mood === "celebrating" ? (
                        <div
                          key={idx}
                          className="w-[10px] h-[10px] flex items-center justify-center"
                        >
                          <svg viewBox="0 0 12 8" className="w-[10px] h-[7px]">
                            <path
                              d="M1.5 6.5 Q6 1 10.5 6.5"
                              fill="none"
                              stroke="#111827"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                      ) : (
                        <div
                          key={idx}
                          className="bds-char-eye delay-2 w-[9px] h-[9px] rounded-full bg-[#111827] relative"
                          style={dotEyeGazeStyle}
                        >
                          <span className="absolute top-[1.5px] left-[2px] w-[2.5px] h-[2.5px] rounded-full bg-white/85" />
                        </div>
                      )
                    )}
                  </div>

                  {/* Cute Mouth */}
                  <div className="mt-[6px] flex items-center justify-center h-[12px]">
                    {mood === "worried" ? (
                      <div className="bds-char-mouth w-[9px] h-[9px] rounded-full bg-[#111827]" />
                    ) : mood === "celebrating" ? (
                      <svg viewBox="0 0 24 12" className="w-[20px] h-[10px]">
                        <path
                          d="M3 2 Q12 12 21 2"
                          fill="#111827"
                          stroke="#111827"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : mood === "shy" ? (
                      <div className="bds-char-mouth w-[12px] h-[2.5px] rounded-full bg-[#111827]" />
                    ) : (
                      <svg viewBox="0 0 20 10" className="w-[15px] h-[8px]">
                        <path
                          d="M3 2 Q10 9 17 2"
                          fill="none"
                          stroke="#111827"
                          strokeWidth="2.4"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* CHARACTER 4: Yellow Rounded-Arch Character with Horizontal Beak Mouth (Front Right) */}
            <div
              className={`bds-char-actor absolute left-[170px] bottom-[4px] z-20 ${
                mood === "idle" ? "bds-char-idle-4" : ""
              } ${mood === "celebrating" ? "bds-char-celebrating" : ""}`}
              style={{
                ...actorLeanStyle(0.95),
                animationDelay: mood === "celebrating" ? "140ms" : undefined,
              }}
            >
              <div className="relative w-[84px] h-[106px] rounded-t-[44px] rounded-b-[12px] bg-gradient-to-b from-[#FDE047] to-[#EAB308] shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_10px_22px_rgba(202,138,4,0.24)]">
                <div
                  className="bds-char-face absolute top-[26px] left-0 right-0 flex flex-col items-center"
                  style={
                    mood === "shy"
                      ? { transform: "translate3d(-7px, 1px, 0)" }
                      : mood === "peeking"
                      ? { transform: "translate3d(6px, -1px, 0)" }
                      : undefined
                  }
                >
                  {/* Eyes Row */}
                  <div className="flex items-center justify-center gap-[16px]">
                    {[0, 1].map((idx) =>
                      mood === "shy" ? (
                        <div
                          key={idx}
                          className="w-[9px] h-[9px] flex items-center justify-center"
                        >
                          <div className="w-[8.5px] h-[2.5px] rounded-full bg-[#111827]" />
                        </div>
                      ) : mood === "celebrating" ? (
                        <div
                          key={idx}
                          className="w-[10px] h-[10px] flex items-center justify-center"
                        >
                          <svg viewBox="0 0 12 8" className="w-[10px] h-[7px]">
                            <path
                              d="M1.5 6.5 Q6 1 10.5 6.5"
                              fill="none"
                              stroke="#111827"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>
                      ) : (
                        <div
                          key={idx}
                          className="bds-char-eye delay-3 w-[8.5px] h-[8.5px] rounded-full bg-[#111827] relative"
                          style={dotEyeGazeStyle}
                        >
                          <span className="absolute top-[1.5px] left-[2px] w-[2px] h-[2px] rounded-full bg-white/85" />
                        </div>
                      )
                    )}
                  </div>

                  {/* Signature Horizontal Beak / Line Mouth */}
                  <div className="mt-[13px] flex items-center justify-center h-[12px]">
                    {mood === "worried" ? (
                      <svg viewBox="0 0 26 10" className="w-[22px] h-[9px]">
                        <path
                          d="M2 6 Q7 2 13 6 T24 6"
                          fill="none"
                          stroke="#111827"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : mood === "celebrating" ? (
                      <svg viewBox="0 0 24 12" className="w-[20px] h-[10px]">
                        <path
                          d="M3 2 Q12 11 21 2"
                          fill="none"
                          stroke="#111827"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                        />
                      </svg>
                    ) : (
                      <div
                        className="bds-char-mouth w-[28px] h-[3.5px] rounded-full bg-[#111827]"
                        style={{
                          transform:
                            mood === "shy"
                              ? "translateX(-4px)"
                              : mood === "peeking" || mood === "typing"
                              ? "translateX(5px)"
                              : "translateX(3px)",
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Subtle Bottom Institutional Caption (Desktop/Tablet) */}
          <p className="hidden md:block mt-4 text-[11.5px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
            Bangladesh Debaters Society · Executive Access
          </p>
        </div>

        {/* RIGHT PANEL — Clean Minimalist Auth Form */}
        <div className="md:col-span-6 flex flex-col justify-between px-6 py-7 sm:px-10 sm:py-9 lg:px-12 lg:py-10">
          {/* Crest & Title */}
          <div className="flex flex-col items-center text-center mb-6 sm:mb-7">
            <div className="mb-3.5 p-2 rounded-2xl bg-slate-100/90 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]">
              <BDSBrandLogo size={42} className="w-10 h-10" priority />
            </div>
            <h1 className="font-editorial-en text-[26px] sm:text-[30px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
              {authView === "login"
                ? "Welcome back!"
                : authView === "lost_password"
                ? "Recover Access"
                : "Set New Password"}
            </h1>
            <p className="mt-1.5 text-[13.5px] text-slate-500 dark:text-slate-400">
              {authView === "login"
                ? "Please enter your executive credentials"
                : authView === "lost_password"
                ? "Enter your admin username or email to request a reset code"
                : "Enter the 6-digit verification code and your new password"}
            </p>
          </div>

          {/* Alerts Region */}
          <div className="space-y-3 mb-4">
            {isLocked && (
              <div
                role="alert"
                className="bds-vault-view-in flex items-start gap-2.5 p-3.5 rounded-2xl text-[13px] bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200"
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <div>
                  <strong className="font-semibold">Temporary Security Lockout:</strong>{" "}
                  Too many failed attempts from{" "}
                  <code className="text-[11.5px] px-1 py-0.5 rounded bg-rose-100 dark:bg-rose-900/50">
                    {clientIp}
                  </code>
                  . Try again in{" "}
                  <strong className="tabular-nums">{lockoutRemainingSeconds}s</strong>.
                </div>
              </div>
            )}

            {authError && !isLocked && (
              <div
                role="alert"
                className="bds-vault-view-in flex items-start gap-2.5 p-3.5 rounded-2xl text-[13px] bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                <span>{authError}</span>
              </div>
            )}

            {authNotice && (
              <div
                role="status"
                className="bds-vault-view-in flex items-start justify-between gap-2.5 p-3.5 rounded-2xl text-[13px] bg-blue-50/90 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-500/30 text-blue-900 dark:text-blue-200"
              >
                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 shrink-0 mt-0.5 text-[#4374DA]" />
                  <span>{authNotice}</span>
                </div>
                {dispatchedEmail && (
                  <button
                    type="button"
                    onClick={() => setIsEmailModalOpen(true)}
                    className="shrink-0 text-[12px] font-semibold text-[#4374DA] hover:underline"
                  >
                    View email
                  </button>
                )}
              </div>
            )}

            {authSuccess && (
              <div
                role="status"
                className="bds-vault-view-in flex items-start gap-2.5 p-3.5 rounded-2xl text-[13px] bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                <span>{authSuccess}</span>
              </div>
            )}
          </div>

          {/* VIEW 1: LOGIN */}
          {authView === "login" && (
            <form onSubmit={onLogin} className="bds-vault-view-in space-y-5 flex-1 flex flex-col justify-center">
              <div>
                <label
                  htmlFor="bds-admin-user"
                  className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Email or Username
                </label>
                <input
                  id="bds-admin-user"
                  type="text"
                  autoComplete="username"
                  value={usernameOrEmail}
                  disabled={isSubmitting || isUnlocking || isLocked}
                  onFocus={() => setFocusedField("identifier")}
                  onBlur={() => setFocusedField("none")}
                  onChange={(e) => {
                    setUsernameOrEmail(e.target.value);
                    if (authError) setAuthError("");
                  }}
                  placeholder="executive@bds.org.bd"
                  className="w-full min-h-[46px] px-0 py-2 bg-transparent border-0 border-b-2 border-slate-200 dark:border-slate-700 focus:border-[#4374DA] dark:focus:border-[#60A5FA] outline-none text-[14.5px] font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="bds-admin-pass"
                  className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Password
                </label>
                <div className="relative flex items-center">
                  <input
                    id="bds-admin-pass"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={loginPassword}
                    disabled={isSubmitting || isUnlocking || isLocked}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField("none")}
                    onKeyUp={handleCapsLockCheck}
                    onKeyDown={handleCapsLockCheck}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      if (authError) setAuthError("");
                    }}
                    placeholder="••••••••"
                    className="w-full min-h-[46px] pr-11 pl-0 py-2 bg-transparent border-0 border-b-2 border-slate-200 dark:border-slate-700 focus:border-[#4374DA] dark:focus:border-[#60A5FA] outline-none text-[14.5px] font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-0 w-10 h-10 inline-flex items-center justify-center rounded-full text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {capsLockOn && (
                  <p className="mt-1.5 flex items-center gap-1 text-[11.5px] font-medium text-amber-600 dark:text-amber-400">
                    <AlertCircle className="w-3.5 h-3.5" />
                    Caps Lock is active
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer select-none min-h-[36px] text-[12.5px] text-slate-600 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#4374DA] cursor-pointer"
                  />
                  <span>Remember for 30 days</span>
                </label>

                <button
                  type="button"
                  onClick={() => {
                    resetFormAlerts();
                    setAuthView("lost_password");
                  }}
                  className="min-h-[36px] text-[12.5px] font-medium text-slate-500 hover:text-[#4374DA] dark:text-slate-400 dark:hover:text-[#60A5FA] transition-colors"
                >
                  Forgot password?
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || isUnlocking || isLocked}
                className="w-full min-h-[48px] mt-2 rounded-full inline-flex items-center justify-center gap-2 text-[14.5px] font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#4374DA] dark:hover:bg-[#3662C4] shadow-[0_10px_24px_rgba(15,23,42,0.18),inset_0_1px_0_rgba(255,255,255,0.22)] dark:shadow-[0_12px_28px_rgba(67,116,218,0.34),inset_0_1px_0_rgba(255,255,255,0.25)] disabled:opacity-60 disabled:cursor-not-allowed transition-all active:scale-[0.97]"
              >
                {isUnlocking ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Unlocking Workspace...</span>
                  </>
                ) : isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : isLocked ? (
                  <>
                    <Clock className="w-4 h-4" />
                    <span>Locked ({lockoutRemainingSeconds}s)</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Log in</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* VIEW 2: LOST PASSWORD */}
          {authView === "lost_password" && (
            <form
              onSubmit={onRequestPasswordReset}
              className="bds-vault-view-in space-y-5 flex-1 flex flex-col justify-center"
            >
              <div>
                <label
                  htmlFor="bds-reset-id"
                  className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Username or Email Address
                </label>
                <input
                  id="bds-reset-id"
                  type="text"
                  value={resetIdentifier}
                  disabled={isSubmitting}
                  onFocus={() => setFocusedField("identifier")}
                  onBlur={() => setFocusedField("none")}
                  onChange={(e) => {
                    setResetIdentifier(e.target.value);
                    if (authError) setAuthError("");
                  }}
                  placeholder="executive@bds.org.bd"
                  className="w-full min-h-[46px] px-0 py-2 bg-transparent border-0 border-b-2 border-slate-200 dark:border-slate-700 focus:border-[#4374DA] dark:focus:border-[#60A5FA] outline-none text-[14.5px] font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] rounded-full inline-flex items-center justify-center gap-2 text-[14.5px] font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#4374DA] dark:hover:bg-[#3662C4] shadow-[0_10px_24px_rgba(15,23,42,0.18)] dark:shadow-[0_12px_28px_rgba(67,116,218,0.34)] disabled:opacity-60 transition-all active:scale-[0.97]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Sending Verification Code...</span>
                  </>
                ) : (
                  <>
                    <Mail className="w-4 h-4" />
                    <span>Get Verification Code</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  resetFormAlerts();
                  setAuthView("login");
                }}
                className="w-full min-h-[40px] text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                Return to Sign In
              </button>
            </form>
          )}

          {/* VIEW 3: RESET PASSWORD */}
          {authView === "reset_password" && (
            <form
              onSubmit={onCompletePasswordReset}
              className="bds-vault-view-in space-y-4 flex-1 flex flex-col justify-center"
            >
              <div>
                <label
                  htmlFor="bds-reset-code"
                  className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  6-Digit Verification Code
                </label>
                <input
                  id="bds-reset-code"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={inputResetCode}
                  disabled={isSubmitting}
                  onFocus={() => setFocusedField("identifier")}
                  onBlur={() => setFocusedField("none")}
                  onChange={(e) => setInputResetCode(e.target.value)}
                  placeholder="000000"
                  className="w-full min-h-[44px] px-0 py-1.5 bg-transparent border-0 border-b-2 border-slate-200 dark:border-slate-700 focus:border-[#4374DA] outline-none text-[15px] font-semibold tracking-[0.25em] text-slate-900 dark:text-white transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="bds-new-pass"
                  className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  New Password
                </label>
                <div className="relative flex items-center">
                  <input
                    id="bds-new-pass"
                    type={showResetPassword ? "text" : "password"}
                    value={newResetPassword}
                    disabled={isSubmitting}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField("none")}
                    onChange={(e) => setNewResetPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full min-h-[44px] pr-11 pl-0 py-1.5 bg-transparent border-0 border-b-2 border-slate-200 dark:border-slate-700 focus:border-[#4374DA] outline-none text-[14px] font-medium text-slate-900 dark:text-white transition-colors"
                  />
                  <button
                    type="button"
                    aria-label={showResetPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowResetPassword(!showResetPassword)}
                    className="absolute right-0 w-10 h-10 inline-flex items-center justify-center rounded-full text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 transition-colors"
                  >
                    {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="bds-confirm-pass"
                  className="block text-[12.5px] font-semibold text-slate-700 dark:text-slate-300 mb-1"
                >
                  Confirm New Password
                </label>
                <input
                  id="bds-confirm-pass"
                  type={showResetPassword ? "text" : "password"}
                  value={confirmResetPassword}
                  disabled={isSubmitting}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField("none")}
                  onChange={(e) => setConfirmResetPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full min-h-[44px] px-0 py-1.5 bg-transparent border-0 border-b-2 border-slate-200 dark:border-slate-700 focus:border-[#4374DA] outline-none text-[14px] font-medium text-slate-900 dark:text-white transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full min-h-[48px] mt-1 rounded-full inline-flex items-center justify-center gap-2 text-[14.5px] font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-[#4374DA] dark:hover:bg-[#3662C4] shadow-[0_10px_24px_rgba(15,23,42,0.18)] dark:shadow-[0_12px_28px_rgba(67,116,218,0.34)] disabled:opacity-60 transition-all active:scale-[0.97]"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>Update Password</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  resetFormAlerts();
                  setAuthView("login");
                }}
                className="w-full min-h-[38px] text-[13px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                Return to Sign In
              </button>
            </form>
          )}

          {/* Subtle Footer Attribution */}
          <div className="mt-6 pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-slate-400 dark:text-slate-500">
            <span className="font-bangla">বিতর্ক হোক সবার জন্য উন্মুক্ত</span>
            <span>Admin Session Protected</span>
          </div>
        </div>
      </div>

      {/* Verification Email Dispatch Preview Modal (for reset verification codes) */}
      {isEmailModalOpen && dispatchedEmail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Password Reset Verification Email"
        >
          <div className="bds-vault-view-in w-full max-w-md rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-white/12 p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-white/10">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white font-semibold text-sm">
                <Mail className="w-4 h-4 text-[#4374DA]" />
                <span>Dispatched Security Email</span>
              </div>
              <button
                type="button"
                aria-label="Close email preview"
                onClick={() => setIsEmailModalOpen(false)}
                className="w-8 h-8 rounded-full inline-flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-[13px] text-slate-600 dark:text-slate-300">
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200">From:</span>{" "}
                {dispatchedEmail.from}
              </div>
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200">To:</span>{" "}
                {dispatchedEmail.to}
              </div>
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200">Subject:</span>{" "}
                {dispatchedEmail.subject}
              </div>

              <div className="my-3 p-4 rounded-xl bg-slate-100 dark:bg-white/[0.06] text-center border border-slate-200 dark:border-white/10">
                <div className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Verification Code
                </div>
                <div className="mt-1 text-2xl font-bold tracking-[0.3em] text-[#4374DA] dark:text-[#60A5FA] tabular-nums">
                  {dispatchedEmail.verificationCode}
                </div>
              </div>

              <p className="text-[12px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {dispatchedEmail.securityNotice}
              </p>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setIsEmailModalOpen(false)}
                className="min-h-[38px] px-4 rounded-full text-[13px] font-semibold bg-slate-900 text-white dark:bg-[#4374DA] hover:opacity-90 transition-opacity"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
