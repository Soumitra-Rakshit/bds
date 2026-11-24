"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldAlert,
  User,
  X,
} from "lucide-react";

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

const inputCls =
  "w-full h-10 pl-9 pr-3 rounded-[6px] border border-[#D4D4DC] bg-white text-[#15171A] text-base sm:text-[13.5px] placeholder:text-[#98A2B3] focus:outline-none focus:ring-2 focus:ring-[#15171A]/10 focus:border-[#15171A] disabled:opacity-50 transition";
const labelCls = "block text-[12.5px] font-medium text-[#3C3F47] mb-1.5";
const primaryBtn =
  "w-full h-10 rounded-[6px] bg-[#15171A] hover:bg-[#2C2F36] text-white text-[13.5px] font-medium transition disabled:opacity-60 inline-flex items-center justify-center gap-2";
const linkBtn = "text-[12.5px] font-medium text-[#1D4ED8] hover:text-[#1E40AF] hover:underline";

export function AdminLoginVault(p: AdminLoginVaultProps) {
  const [shaking, setShaking] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  useEffect(() => {
    if (!p.authShakeCount) return;
    setShaking(true);
    const t = setTimeout(() => setShaking(false), 360);
    return () => clearTimeout(t);
  }, [p.authShakeCount]);

  const isLocked = Boolean(p.ipLockoutUntil && p.ipLockoutUntil > Date.now());
  const vaultState = isLocked
    ? "locked"
    : p.authError
    ? "error"
    : p.isUnlocking || p.authSuccess
    ? "success"
    : p.isSubmitting
    ? "submitting"
    : "idle";

  const caps = (e: React.KeyboardEvent<HTMLInputElement>) =>
    typeof e.getModifierState === "function" && setCapsLock(e.getModifierState("CapsLock"));

  const title =
    p.authView === "login"
      ? "Sign in to BDS Desk"
      : p.authView === "lost_password"
      ? "Reset password"
      : "Set new password";
  const subtitle =
    p.authView === "login"
      ? "Enter your executive credentials to continue."
      : p.authView === "lost_password"
      ? "Enter your username or registered email to receive a 6-digit code."
      : `Enter the verification code sent for ${p.resetIdentifier}.`;

  const backToLogin = () => {
    p.setAuthView("login");
    p.setAuthError("");
    p.setAuthNotice("");
  };

  const passLenOk = p.newResetPassword.length >= 10;
  const passMatchOk = Boolean(p.newResetPassword && p.newResetPassword === p.confirmResetPassword);

  return (
    <div
      id="bds-admin-portal"
      data-vault-state={vaultState}
      className="min-h-screen min-h-[100dvh] flex flex-col items-center justify-center px-4 py-10 bg-[#F8F8F9] text-[#15171A]"
      style={{
        fontFamily:
          '-apple-system, BlinkMacSystemFont, "Segoe UI", "Helvetica Neue", Arial, var(--font-kalpurush), var(--font-noto-bengali), sans-serif',
      }}
    >
      <div className="w-full max-w-[390px]">
        {/* Brand Header */}
        <Link href="/" className="flex items-center gap-3 mb-6 group" title="Bangladesh Debaters Society">
          <span className="w-10 h-10 rounded-[8px] bg-[#15171A] flex items-center justify-center p-2 shrink-0">
            <Image
              src="/bds-logo-dark-trimmed.png"
              alt="BDS"
              width={28}
              height={28}
              className="w-full h-full object-contain"
              priority
            />
          </span>
          <div className="min-w-0">
            <span className="block text-[14px] font-semibold tracking-[-0.01em] text-[#15171A] truncate">
              Bangladesh Debaters Society
            </span>
            <span className="block text-[12px] text-[#6E717A] font-editorial-en">
              বিতর্ক হোক সবার জন্য উন্মুক্ত
            </span>
          </div>
        </Link>

        {/* Auth Card */}
        <div
          className={`${shaking ? "bds-vault-shake" : ""} bg-white border border-[#E6E6EA] rounded-[10px] p-6 sm:p-7 shadow-[0_1px_3px_rgba(0,0,0,0.04)]`}
        >
          <div key={p.authView} className="bds-vault-view-in">
            <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-[#15171A]">{title}</h1>
            <p className="text-[13px] text-[#6E717A] mt-1 mb-5">{subtitle}</p>

            {/* Messages */}
            {p.authError && (
              <div
                role="alert"
                className="mb-4 flex items-start gap-2 rounded-[6px] border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-[12.5px] text-[#B42318]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{p.authError}</span>
              </div>
            )}
            {p.authNotice && (
              <div
                role="status"
                className="mb-4 flex items-start gap-2 rounded-[6px] border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-[12.5px] text-[#1E40AF]"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{p.authNotice}</span>
              </div>
            )}
            {p.authSuccess && (
              <div
                role="status"
                className="mb-4 flex items-start gap-2 rounded-[6px] border border-[#ABEFC6] bg-[#ECFDF3] px-3 py-2 text-[12.5px] text-[#067647]"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>{p.authSuccess}</span>
              </div>
            )}
            {isLocked && (
              <div className="mb-4 flex items-start gap-2 rounded-[6px] border border-[#FECDCA] bg-[#FEF3F2] px-3 py-2 text-[12.5px] text-[#B42318]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
                <span>
                  Too many failed attempts. Try again in{" "}
                  <strong className="font-mono tabular-nums">
                    {Math.floor(p.lockoutRemainingSeconds / 60)}:
                    {(p.lockoutRemainingSeconds % 60).toString().padStart(2, "0")}
                  </strong>
                  .
                </span>
              </div>
            )}

            {/* LOGIN */}
            {p.authView === "login" && (
              <form onSubmit={p.onLogin} className="space-y-4">
                <div>
                  <label htmlFor="bds-login-user" className={labelCls}>
                    Username or email
                  </label>
                  <div className="relative">
                    <User
                      className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="bds-login-user"
                      type="text"
                      name="log"
                      autoComplete="username"
                      required
                      disabled={isLocked || p.isUnlocking}
                      value={p.usernameOrEmail}
                      onChange={(e) => p.setUsernameOrEmail(e.target.value)}
                      placeholder="chairman@bds.org.bd"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="bds-login-pass" className="text-[12.5px] font-medium text-[#3C3F47]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        p.setAuthView("lost_password");
                        p.setAuthError("");
                        p.setAuthNotice("");
                      }}
                      className={linkBtn}
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="bds-login-pass"
                      type={p.showPassword ? "text" : "password"}
                      name="pwd"
                      autoComplete="current-password"
                      required
                      disabled={isLocked || p.isUnlocking}
                      value={p.loginPassword}
                      onKeyUp={caps}
                      onKeyDown={caps}
                      onChange={(e) => p.setLoginPassword(e.target.value)}
                      placeholder="Enter your password"
                      className={`${inputCls} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => p.setShowPassword(!p.showPassword)}
                      aria-label={p.showPassword ? "Hide password" : "Show password"}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-8 h-8 flex items-center justify-center text-[#6E717A] hover:text-[#15171A]"
                    >
                      {p.showPassword ? (
                        <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                      ) : (
                        <Eye className="w-4 h-4" strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                  {capsLock && (
                    <p className="mt-1.5 inline-flex items-center gap-1.5 text-[12px] text-[#B54708]">
                      <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                      <span>Caps Lock is on</span>
                    </p>
                  )}
                </div>

                <label className="flex items-center gap-2 text-[12.5px] text-[#6E717A] select-none cursor-pointer">
                  <input
                    type="checkbox"
                    checked={p.rememberMe}
                    onChange={(e) => p.setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[#D4D4DC] accent-[#15171A]"
                  />
                  Keep me signed in
                </label>

                <button type="submit" disabled={p.isSubmitting || p.isUnlocking || isLocked} className={primaryBtn}>
                  {(p.isSubmitting || p.isUnlocking) && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{p.isUnlocking ? "Signing in…" : p.isSubmitting ? "Verifying…" : "Sign in"}</span>
                </button>
              </form>
            )}

            {/* LOST PASSWORD */}
            {p.authView === "lost_password" && (
              <form onSubmit={p.onRequestPasswordReset} className="space-y-4">
                <div>
                  <label htmlFor="bds-reset-id" className={labelCls}>
                    Username or email
                  </label>
                  <div className="relative">
                    <User
                      className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="bds-reset-id"
                      type="text"
                      required
                      value={p.resetIdentifier}
                      onChange={(e) => p.setResetIdentifier(e.target.value)}
                      placeholder="username or email@bds.org.bd"
                      className={inputCls}
                    />
                  </div>
                </div>
                <button type="submit" disabled={p.isSubmitting} className={primaryBtn}>
                  {p.isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{p.isSubmitting ? "Sending…" : "Send verification code"}</span>
                </button>
                <div className="text-center">
                  <button type="button" onClick={backToLogin} className={linkBtn}>
                    Back to sign in
                  </button>
                </div>
              </form>
            )}

            {/* RESET PASSWORD */}
            {p.authView === "reset_password" && (
              <form onSubmit={p.onCompletePasswordReset} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="bds-reset-code" className="text-[12.5px] font-medium text-[#3C3F47]">
                      Verification code
                    </label>
                    {p.dispatchedEmail && (
                      <button type="button" onClick={() => p.setIsEmailModalOpen(true)} className={linkBtn}>
                        View email
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <KeyRound
                      className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="bds-reset-code"
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={p.inputResetCode}
                      onChange={(e) => p.setInputResetCode(e.target.value.trim())}
                      placeholder="000000"
                      className={`${inputCls} text-center font-mono tracking-[0.35em]`}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="bds-new-pass" className="text-[12.5px] font-medium text-[#3C3F47]">
                      New password
                    </label>
                    <button type="button" onClick={() => p.setShowResetPassword(!p.showResetPassword)} className={linkBtn}>
                      {p.showResetPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="bds-new-pass"
                      type={p.showResetPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={p.newResetPassword}
                      onChange={(e) => p.setNewResetPassword(e.target.value)}
                      placeholder="At least 10 characters"
                      className={inputCls}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="bds-confirm-pass" className={labelCls}>
                    Confirm password
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#98A2B3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      strokeWidth={1.75}
                    />
                    <input
                      id="bds-confirm-pass"
                      type={p.showResetPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      value={p.confirmResetPassword}
                      onChange={(e) => p.setConfirmResetPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-4 text-[12px] text-[#6E717A]">
                  <span className={`inline-flex items-center gap-1 ${passLenOk ? "text-[#067647]" : ""}`}>
                    {passLenOk ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                    10+ characters
                  </span>
                  <span className={`inline-flex items-center gap-1 ${passMatchOk ? "text-[#067647]" : ""}`}>
                    {passMatchOk ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                    Passwords match
                  </span>
                </div>

                <button type="submit" disabled={p.isSubmitting} className={primaryBtn}>
                  {p.isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Update password</span>
                </button>
                <div className="text-center">
                  <button type="button" onClick={backToLogin} className={linkBtn}>
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between text-[12px] text-[#6E717A]">
          <Link href="/" className="inline-flex items-center gap-1.5 hover:text-[#15171A] transition">
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
            <span>Back to bds.org.bd</span>
          </Link>
          <span>Authorized personnel only</span>
        </div>
      </div>

      {/* Dispatched email preview */}
      {p.isEmailModalOpen && p.dispatchedEmail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-[2px]"
          onClick={() => p.setIsEmailModalOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white border border-[#E6E6EA] rounded-[10px] shadow-lg p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[15px] font-semibold text-[#15171A]">Verification email</h2>
              <button
                type="button"
                onClick={() => p.setIsEmailModalOpen(false)}
                aria-label="Close"
                className="text-[#6E717A] hover:text-[#15171A]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <dl className="text-[13px] space-y-1 text-[#3C3F47]">
              <div>
                <dt className="inline font-medium">To: </dt>
                <dd className="inline">{p.dispatchedEmail.to}</dd>
              </div>
              <div>
                <dt className="inline font-medium">Subject: </dt>
                <dd className="inline">{p.dispatchedEmail.subject}</dd>
              </div>
            </dl>
            <div className="my-5 rounded-[8px] bg-[#F8F8F9] border border-[#E6E6EA] py-4 text-center">
              <div className="text-[11.5px] text-[#6E717A] mb-1">One-time code</div>
              <div className="font-mono text-2xl font-semibold tracking-[0.3em] text-[#15171A]">
                {p.dispatchedEmail.verificationCode}
              </div>
            </div>
            <p className="text-[12px] text-[#6E717A] mb-5">
              Expires in 15 minutes. {p.dispatchedEmail.securityNotice}
            </p>
            <button
              type="button"
              onClick={() => {
                p.setInputResetCode(p.dispatchedEmail!.verificationCode);
                p.setIsEmailModalOpen(false);
              }}
              className={primaryBtn}
            >
              Use this code
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
