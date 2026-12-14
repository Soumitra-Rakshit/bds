"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import BDSBrandLogo from "@/components/BDSBrandLogo";

export type AuthView = "login" | "lost_password" | "verify_otp" | "reset_password" | "verify_login_otp";

export interface AdminLoginVaultProps {
  authView: AuthView;
  setAuthView: (v: AuthView) => void;
  otpEmail?: string;
  otpIp?: string;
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
  ipLockoutUntil: number | null;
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
  resendCooldown: number;
  onLogin: (e: React.FormEvent) => void;
  onRequestPasswordReset: (e: React.FormEvent) => void;
  onVerifyResetOtp: (code: string) => void;
  onResendResetOtp: () => void;
  onVerifyLoginOtp: (code: string) => void;
  onResendLoginOtp: () => void;
  onCompletePasswordReset: (e: React.FormEvent) => void;
}

type CharacterMood = "idle" | "typing" | "shy" | "peeking" | "worried" | "celebrating";

export function AdminLoginVault({
  authView,
  setAuthView,
  otpEmail,
  otpIp,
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
  resendCooldown,
  onLogin,
  onRequestPasswordReset,
  onVerifyResetOtp,
  onResendResetOtp,
  onVerifyLoginOtp,
  onResendLoginOtp,
  onCompletePasswordReset,
}: AdminLoginVaultProps) {
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [focusedField, setFocusedField] = useState<"none" | "identifier" | "password">("none");
  const stageRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const lastAutoSubmittedCodeRef = useRef<string>("");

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

  // Smooth GPU cursor tracking only on fine-pointer desktop devices
  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const prefersReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    const finePointer = window.matchMedia?.("(pointer: fine)")?.matches;
    if (prefersReduced || !finePointer) return;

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

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;
    const bias = Math.min(1, activeIdentifierLength / 22);
    stageEl.style.setProperty("--type-bias", bias.toFixed(2));
  }, [activeIdentifierLength]);

  useEffect(() => {
    lastAutoSubmittedCodeRef.current = "";
    if (authView === "verify_otp" || authView === "verify_login_otp") {
      const t = window.setTimeout(() => otpRefs.current[0]?.focus(), 60);
      return () => window.clearTimeout(t);
    }
  }, [authView]);

  const handleCapsLockCheck = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (typeof e.getModifierState === "function") {
      setCapsLockOn(e.getModifierState("CapsLock"));
    }
  };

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

  const otpDigits = Array.from({ length: 6 }, (_, i) => inputResetCode[i] || "");

  const maybeAutoSubmitOtp = (code: string) => {
    if (
      code.length === 6 &&
      /^\d{6}$/.test(code) &&
      !isSubmitting &&
      lastAutoSubmittedCodeRef.current !== code
    ) {
      lastAutoSubmittedCodeRef.current = code;
      if (authView === "verify_login_otp") {
        onVerifyLoginOtp(code);
      } else {
        onVerifyResetOtp(code);
      }
    } else if (code.length < 6) {
      lastAutoSubmittedCodeRef.current = "";
    }
  };

  const handleOtpBoxChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, "");
    if (!cleaned) {
      const next = otpDigits.slice();
      next[index] = "";
      const joined = next.join("");
      setInputResetCode(joined);
      lastAutoSubmittedCodeRef.current = "";
      if (authError) setAuthError("");
      return;
    }

    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, 6);
      setInputResetCode(pasted);
      if (authError) setAuthError("");
      const focusIdx = Math.min(5, pasted.length);
      otpRefs.current[focusIdx]?.focus();
      maybeAutoSubmitOtp(pasted);
      return;
    }

    const next = otpDigits.slice();
    next[index] = cleaned;
    const joined = next.join("");
    setInputResetCode(joined);
    if (authError) setAuthError("");
    if (index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
    maybeAutoSubmitOtp(joined);
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      e.preventDefault();
      otpRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      e.preventDefault();
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    setInputResetCode(pasted);
    if (authError) setAuthError("");
    const focusIdx = Math.min(5, pasted.length);
    otpRefs.current[focusIdx]?.focus();
    maybeAutoSubmitOtp(pasted);
  };

  const headingText =
    authView === "login"
      ? "Log in"
      : authView === "lost_password"
      ? "Forgot password"
      : authView === "verify_otp" || authView === "verify_login_otp"
      ? "Check your email"
      : "New password";

  const subheadingText =
    authView === "lost_password"
      ? "Enter your email or username to get a 6-digit code."
      : authView === "reset_password"
      ? "Choose a password with at least 8 characters."
      : null;

  const characterAssembly = (scaleClass: string) => (
    <div
      className={`relative w-[270px] h-[195px] origin-bottom lg:origin-center ${scaleClass} flex items-end justify-center ${
        mood === "worried" ? "bds-char-worried" : ""
      }`}
    >
      {/* Soft Floor Contact Shadow */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[240px] h-[14px] rounded-full bg-slate-900/12 dark:bg-black/45 blur-[6px]"
      />

            {/* CHARACTER 1: Tall Purple Rounded-Rectangle (Back Left) */}
            <div
              className={`bds-char-actor absolute left-[24px] bottom-[4px] z-10 ${
                mood === "idle" ? "bds-char-idle-1" : ""
              } ${mood === "celebrating" ? "bds-char-celebrating" : ""}`}
              style={actorLeanStyle(0.9)}
            >
              <div className="relative w-[82px] h-[186px] rounded-t-[20px] rounded-b-[10px] bg-gradient-to-b from-[#7C3AED] to-[#5B21B6] shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_12px_24px_rgba(91,33,182,0.28)]">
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
                  {mood === "worried" && (
                    <div className="flex items-center justify-between w-[42px] -mb-0.5">
                      <span className="w-3.5 h-[2.5px] rounded-full bg-[#1E1B4B] -rotate-12" />
                      <span className="w-3.5 h-[2.5px] rounded-full bg-[#1E1B4B] rotate-12" />
                    </div>
                  )}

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
              className={`bds-char-actor absolute left-[112px] bottom-[4px] z-10 ${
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
              className={`bds-char-actor absolute left-[2px] bottom-[4px] z-20 ${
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

            {/* CHARACTER 4: Yellow Rounded-Arch Character (Front Right) */}
            <div
              className={`bds-char-actor absolute left-[160px] bottom-[4px] z-20 ${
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
  );

  return (
    <div
      id="bds-admin-portal"
      data-vault-state={vaultState}
      className="min-h-[100dvh] w-full flex flex-col sm:items-center sm:justify-center bg-white dark:bg-[#141418] sm:bg-[#F0F2F5] sm:dark:bg-[#09090B] text-slate-900 dark:text-zinc-100 sm:px-6 sm:py-6 overflow-x-hidden"
    >
      {/* Main Responsive Container */}
      <div
        key={authShakeCount}
        className={`w-full flex-1 sm:flex-initial flex flex-col sm:max-w-[460px] md:max-w-[500px] lg:max-w-[880px] sm:rounded-[24px] lg:rounded-[22px] overflow-hidden lg:grid lg:grid-cols-12 bg-white dark:bg-[#141418] sm:border sm:border-slate-200/90 sm:dark:border-white/10 sm:shadow-[0_10px_36px_rgba(15,23,42,0.08)] sm:dark:shadow-[0_20px_50px_rgba(0,0,0,0.65)] ${
          authShakeCount > 0 ? "bds-vault-shake" : ""
        }`}
      >
        {/* DESKTOP LEFT PANEL — Transparent 4-Character Animated Stage */}
        <div
          ref={stageRef}
          className="hidden lg:flex lg:col-span-6 relative items-center justify-center overflow-hidden bg-transparent lg:border-r border-slate-200/70 dark:border-white/10 lg:min-h-[500px] px-4 select-none"
        >
          {characterAssembly("lg:scale-[1.04]")}
        </div>

        {/* AUTH FORM PANEL — Fits cleanly on one mobile/tablet screen, centered right panel on desktop */}
        <div className="lg:col-span-6 flex-1 lg:flex-initial flex flex-col justify-center px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-7 lg:px-11 lg:py-10">
          <div className="w-full max-w-[360px] mx-auto">
            {/* Brand (Desktop) / Transparent Character Animation (Mobile & Tablet) + Heading */}
            <div className="flex flex-col items-center text-center mb-4 sm:mb-5 lg:mb-6">
              <div className="flex lg:hidden items-end justify-center h-[112px] sm:h-[126px] mb-2 bg-transparent select-none overflow-visible">
                {characterAssembly("scale-[0.54] sm:scale-[0.60]")}
              </div>
              <div className="hidden lg:block mb-3">
                <BDSBrandLogo size={40} className="w-10 h-10" priority />
              </div>
              <h1 className="text-[22px] sm:text-[24px] lg:text-[26px] font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                {headingText}
              </h1>
              {subheadingText && (
                <p className="mt-1 text-[13px] sm:text-[13.5px] text-slate-500 dark:text-slate-400">
                  {subheadingText}
                </p>
              )}
              {(authView === "verify_login_otp" || authView === "verify_otp") && (
                <div className="mt-1.5 flex flex-col items-center gap-2">
                  <p className="text-[13.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    Enter the 6-digit code sent to{" "}
                    <span className="font-semibold text-slate-800 dark:text-zinc-200">
                      {authView === "verify_login_otp"
                        ? otpEmail || "your email"
                        : resetIdentifier || "your email"}
                    </span>
                  </p>
                  {authView === "verify_login_otp" && otpIp && (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-[11.5px] text-slate-600 dark:text-slate-300">
                      <Globe className="w-3.5 h-3.5 text-slate-400" strokeWidth={1.6} />
                      <span className="font-mono font-medium">{otpIp}</span>
                      <span className="text-slate-400">·</span>
                      <span>New network</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Alerts */}
            {(isLocked || authError || authNotice || authSuccess) && (
              <div className="space-y-2.5 mb-4">
                {isLocked && (
                  <div
                    role="alert"
                    className="bds-vault-view-in flex items-start gap-2.5 p-3 rounded-xl text-[13px] bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                    <span>
                      Too many failed attempts. Try again in{" "}
                      <strong className="tabular-nums">{lockoutRemainingSeconds}s</strong>.
                    </span>
                  </div>
                )}

                {authError && !isLocked && (
                  <div
                    role="alert"
                    className="bds-vault-view-in flex items-start gap-2.5 p-3 rounded-xl text-[13px] bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
                    <span>{authError}</span>
                  </div>
                )}

                {authNotice && (
                  <div
                    role="status"
                    className="bds-vault-view-in flex items-start gap-2.5 p-3 rounded-xl text-[13px] bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-500/30 text-blue-900 dark:text-blue-200"
                  >
                    <Mail className="w-4 h-4 shrink-0 mt-0.5 text-[#2563EB]" />
                    <span>{authNotice}</span>
                  </div>
                )}

                {authSuccess && (
                  <div
                    role="status"
                    className="bds-vault-view-in flex items-start gap-2.5 p-3 rounded-xl text-[13px] bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                    <span>{authSuccess}</span>
                  </div>
                )}
              </div>
            )}

            {/* VIEW 1: LOGIN */}
            {authView === "login" && (
              <form onSubmit={onLogin} className="bds-vault-view-in space-y-3 sm:space-y-3.5 lg:space-y-4">
                <div>
                  <label
                    htmlFor="bds-admin-user"
                    className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1 sm:mb-1.5"
                  >
                    Email or username
                  </label>
                  <input
                    id="bds-admin-user"
                    name="username"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="next"
                    value={usernameOrEmail}
                    disabled={isSubmitting || isUnlocking || isLocked}
                    onFocus={() => setFocusedField("identifier")}
                    onBlur={() => setFocusedField("none")}
                    onChange={(e) => {
                      setUsernameOrEmail(e.target.value);
                      if (authError) setAuthError("");
                    }}
                    placeholder="name@bds.org.bd"
                    className="w-full h-11 sm:h-12 px-3.5 rounded-xl bg-white dark:bg-[#0F0F12] border border-slate-300 dark:border-white/15 focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-2 focus:ring-[#2563EB]/20 outline-none text-[16px] sm:text-[15px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bds-admin-pass"
                    className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1 sm:mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="bds-admin-pass"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      enterKeyHint="done"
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
                      placeholder="Enter password"
                      className="w-full h-11 sm:h-12 pl-3.5 pr-12 rounded-xl bg-white dark:bg-[#0F0F12] border border-slate-300 dark:border-white/15 focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-2 focus:ring-[#2563EB]/20 outline-none text-[16px] sm:text-[15px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-1 w-10 h-10 sm:w-11 sm:h-11 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors touch-manipulation"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {capsLockOn && (
                    <p className="mt-1.5 flex items-center gap-1 text-[12px] font-medium text-amber-600 dark:text-amber-400">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Caps Lock is on
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="inline-flex items-center gap-2 cursor-pointer select-none min-h-[34px] text-[13px] text-slate-600 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 dark:border-slate-600 accent-[#2563EB] cursor-pointer"
                    />
                    <span>Remember me for 30 days</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      resetFormAlerts();
                      if (!resetIdentifier && usernameOrEmail.trim()) {
                        setResetIdentifier(usernameOrEmail.trim());
                      }
                      setAuthView("lost_password");
                    }}
                    className="min-h-[34px] text-[13px] font-medium text-[#2563EB] hover:text-[#1D4ED8] dark:text-[#60A5FA] dark:hover:text-[#93C5FD] transition-colors touch-manipulation"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || isUnlocking || isLocked}
                  className="w-full h-11 sm:h-12 rounded-xl inline-flex items-center justify-center gap-2 text-[15px] font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 disabled:cursor-not-allowed transition-colors active:scale-[0.99] touch-manipulation"
                >
                  {isUnlocking ? (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Signing in...</span>
                    </>
                  ) : isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : isLocked ? (
                    <>
                      <Clock className="w-4 h-4" />
                      <span>Locked ({lockoutRemainingSeconds}s)</span>
                    </>
                  ) : (
                    <span>Log in</span>
                  )}
                </button>
              </form>
            )}

            {/* VIEW 2: FORGOT PASSWORD */}
            {authView === "lost_password" && (
              <form onSubmit={onRequestPasswordReset} className="bds-vault-view-in space-y-4">
                <div>
                  <label
                    htmlFor="bds-reset-id"
                    className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Email or username
                  </label>
                  <input
                    id="bds-reset-id"
                    name="identifier"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="send"
                    value={resetIdentifier}
                    disabled={isSubmitting}
                    onFocus={() => setFocusedField("identifier")}
                    onBlur={() => setFocusedField("none")}
                    onChange={(e) => {
                      setResetIdentifier(e.target.value);
                      if (authError) setAuthError("");
                    }}
                    placeholder="name@bds.org.bd"
                    className="w-full h-12 px-3.5 rounded-xl bg-white dark:bg-[#0F0F12] border border-slate-300 dark:border-white/15 focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-2 focus:ring-[#2563EB]/20 outline-none text-[16px] sm:text-[15px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-12 rounded-xl inline-flex items-center justify-center gap-2 text-[15px] font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors active:scale-[0.99] touch-manipulation"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending code...</span>
                    </>
                  ) : (
                    <span>Send code</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    resetFormAlerts();
                    setAuthView("login");
                  }}
                  className="w-full min-h-[40px] text-[13.5px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors touch-manipulation"
                >
                  Back to log in
                </button>
              </form>
            )}

            {/* VIEW 3 & 3B: VERIFY 6-DIGIT OTP (Auto-verifies on 6th digit) */}
            {(authView === "verify_otp" || authView === "verify_login_otp") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const code = inputResetCode.trim();
                  if (code.length === 6 && !isSubmitting) {
                    lastAutoSubmittedCodeRef.current = code;
                    if (authView === "verify_login_otp") {
                      onVerifyLoginOtp(code);
                    } else {
                      onVerifyResetOtp(code);
                    }
                  }
                }}
                className="bds-vault-view-in space-y-5"
              >
                <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                  {[0, 1, 2].map((idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete={idx === 0 ? "one-time-code" : "off"}
                      maxLength={6}
                      aria-label={`Verification code digit ${idx + 1}`}
                      value={otpDigits[idx]}
                      disabled={isSubmitting}
                      onFocus={() => setFocusedField("identifier")}
                      onBlur={() => setFocusedField("none")}
                      onChange={(e) => handleOtpBoxChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      className={`w-11 sm:w-12 h-[52px] sm:h-[56px] text-center rounded-xl border ${
                        authError
                          ? "bg-rose-50/40 dark:bg-rose-950/20 border-rose-500 dark:border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                          : otpDigits[idx]
                          ? "bg-slate-50 dark:bg-[#18181D] border-slate-400 dark:border-white/30 focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-[#2563EB]/20"
                          : "bg-white dark:bg-[#0F0F12] border-slate-300 dark:border-white/15 focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-[#2563EB]/20"
                      } focus:ring-2 outline-none text-[20px] font-semibold tabular-nums text-slate-900 dark:text-white transition-all`}
                    />
                  ))}
                  <span className="text-slate-300 dark:text-slate-600 font-medium px-0.5 select-none" aria-hidden="true">
                    –
                  </span>
                  {[3, 4, 5].map((idx) => (
                    <input
                      key={idx}
                      ref={(el) => {
                        otpRefs.current[idx] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="off"
                      maxLength={6}
                      aria-label={`Verification code digit ${idx + 1}`}
                      value={otpDigits[idx]}
                      disabled={isSubmitting}
                      onFocus={() => setFocusedField("identifier")}
                      onBlur={() => setFocusedField("none")}
                      onChange={(e) => handleOtpBoxChange(idx, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                      onPaste={handleOtpPaste}
                      className={`w-11 sm:w-12 h-[52px] sm:h-[56px] text-center rounded-xl border ${
                        authError
                          ? "bg-rose-50/40 dark:bg-rose-950/20 border-rose-500 dark:border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                          : otpDigits[idx]
                          ? "bg-slate-50 dark:bg-[#18181D] border-slate-400 dark:border-white/30 focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-[#2563EB]/20"
                          : "bg-white dark:bg-[#0F0F12] border-slate-300 dark:border-white/15 focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-[#2563EB]/20"
                      } focus:ring-2 outline-none text-[20px] font-semibold tabular-nums text-slate-900 dark:text-white transition-all`}
                    />
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={inputResetCode.trim().length < 6 || isSubmitting}
                  className="w-full h-11 sm:h-12 rounded-xl inline-flex items-center justify-center gap-2 text-[15px] font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 disabled:cursor-not-allowed transition-colors active:scale-[0.99] touch-manipulation"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <span>Verify</span>
                  )}
                </button>

                <div className="flex flex-col items-center gap-2.5 pt-1 text-[13px]">
                  <div className="text-slate-500 dark:text-slate-400">
                    Didn&apos;t receive a code?{" "}
                    <button
                      type="button"
                      disabled={isSubmitting || resendCooldown > 0}
                      onClick={() => {
                        lastAutoSubmittedCodeRef.current = "";
                        if (authView === "verify_login_otp") {
                          onResendLoginOtp();
                        } else {
                          onResendResetOtp();
                        }
                      }}
                      className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] dark:text-[#60A5FA] disabled:text-slate-400 dark:disabled:text-slate-500 tabular-nums transition-colors touch-manipulation"
                    >
                      {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend"}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      resetFormAlerts();
                      setInputResetCode("");
                      lastAutoSubmittedCodeRef.current = "";
                      setAuthView(authView === "verify_login_otp" ? "login" : "lost_password");
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[32px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors touch-manipulation"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
                    <span>{authView === "verify_login_otp" ? "Back to sign in" : "Use a different email"}</span>
                  </button>
                </div>
              </form>
            )}

            {/* VIEW 4: SET NEW PASSWORD */}
            {authView === "reset_password" && (
              <form onSubmit={onCompletePasswordReset} className="bds-vault-view-in space-y-4">
                <div>
                  <label
                    htmlFor="bds-new-pass"
                    className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    New password
                  </label>
                  <div className="relative flex items-center">
                    <input
                      id="bds-new-pass"
                      name="new-password"
                      type={showResetPassword ? "text" : "password"}
                      autoComplete="new-password"
                      enterKeyHint="next"
                      value={newResetPassword}
                      disabled={isSubmitting}
                      onFocus={() => setFocusedField("password")}
                      onBlur={() => setFocusedField("none")}
                      onChange={(e) => {
                        setNewResetPassword(e.target.value);
                        if (authError) setAuthError("");
                      }}
                      placeholder="At least 8 characters"
                      className="w-full h-12 pl-3.5 pr-12 rounded-xl bg-white dark:bg-[#0F0F12] border border-slate-300 dark:border-white/15 focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-2 focus:ring-[#2563EB]/20 outline-none text-[16px] sm:text-[15px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                    />
                    <button
                      type="button"
                      aria-label={showResetPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowResetPassword(!showResetPassword)}
                      className="absolute right-1 w-11 h-11 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white transition-colors touch-manipulation"
                    >
                      {showResetPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="bds-confirm-pass"
                    className="block text-[13px] font-medium text-slate-700 dark:text-slate-300 mb-1.5"
                  >
                    Confirm password
                  </label>
                  <input
                    id="bds-confirm-pass"
                    name="confirm-password"
                    type={showResetPassword ? "text" : "password"}
                    autoComplete="new-password"
                    enterKeyHint="done"
                    value={confirmResetPassword}
                    disabled={isSubmitting}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField("none")}
                    onChange={(e) => {
                      setConfirmResetPassword(e.target.value);
                      if (authError) setAuthError("");
                    }}
                    placeholder="Re-enter password"
                    className="w-full h-12 px-3.5 rounded-xl bg-white dark:bg-[#0F0F12] border border-slate-300 dark:border-white/15 focus:border-[#2563EB] dark:focus:border-[#60A5FA] focus:ring-2 focus:ring-[#2563EB]/20 outline-none text-[16px] sm:text-[15px] text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full h-12 rounded-xl inline-flex items-center justify-center gap-2 text-[15px] font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors active:scale-[0.99] touch-manipulation"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4" />
                      <span>Save password</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    resetFormAlerts();
                    setAuthView("login");
                  }}
                  className="w-full min-h-[40px] text-[13.5px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors touch-manipulation"
                >
                  Back to log in
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
