"use client";

import React, { useState } from "react";
import { X, Trophy, Check, Copy, CheckCircle2, FileUp, Sparkles } from "lucide-react";
import { useCMS } from "@/context/CMSContext";
import { submitRegistration, RegistrationRecord } from "@/lib/supabase";
import { uploadWithLosslessCompression, formatBytes } from "@/lib/clientCompression";
import { haptics } from "@/lib/haptics";

interface PreRegisterModalProps {
  isOpen: boolean;
  tournamentTitle: string;
  onClose: () => void;
}

export default function PreRegisterModal({ isOpen, tournamentTitle, onClose }: PreRegisterModalProps) {
  const { formFields } = useCMS();
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<RegistrationRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const [attachmentUrl, setAttachmentUrl] = useState<string>("");
  const [attachmentMeta, setAttachmentMeta] = useState<{
    original: number;
    compressed: number;
    percent: number;
    name: string;
    isCompressing: boolean;
  } | null>(null);

  if (!isOpen) return null;

  const registrationFields = formFields
    .filter((f) => f.formType === "pre_registration" && f.enabled)
    .sort((a, b) => a.order - b.order);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const refCode = `BDS-INV26-${Math.floor(1000 + Math.random() * 9000)}`;

    const standardKeys = new Set([
      "teamName",
      "institution",
      "division",
      "teamLeaderName",
      "leaderEmail",
      "leaderPhone",
      "speaker2Name",
      "speaker3Name",
      "adjudicatorName",
    ]);
    const customAnswers: Record<string, string> = {};
    formData.forEach((val, key) => {
      if (!standardKeys.has(key) && typeof val === "string" && val.trim() !== "") {
        customAnswers[key] = val.trim();
      }
    });

    const newRecord: Omit<RegistrationRecord, "id" | "created_at"> = {
      reference_code: refCode,
      tournament_title: tournamentTitle,
      team_name: String(formData.get("teamName") || ""),
      institution: String(formData.get("institution") || ""),
      division: (formData.get("division") as RegistrationRecord["division"]) || "Open",
      team_leader_name: String(formData.get("teamLeaderName") || ""),
      leader_email: String(formData.get("leaderEmail") || ""),
      leader_phone: String(formData.get("leaderPhone") || ""),
      speaker_2_name: String(formData.get("speaker2Name") || ""),
      speaker_3_name: String(formData.get("speaker3Name") || ""),
      adjudicator_name: String(formData.get("adjudicatorName") || ""),
      payment_slip_url: attachmentUrl || undefined,
      custom_answers: Object.keys(customAnswers).length > 0 ? customAnswers : undefined,
      status: "Pending Verification",
    };

    try {
      await submitRegistration(newRecord);
      setSubmitting(false);
      setSubmittedRecord(newRecord);
      haptics.success();
    } catch {
      setSubmitting(false);
      haptics.error();
    }
  };

  const copyRefCode = () => {
    const code = submittedRecord?.reference_code;
    if (!code) return;
    const markCopied = () => {
      setCopied(true);
      haptics.success();
      setTimeout(() => setCopied(false), 2500);
    };
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).then(markCopied).catch(() => {
        try {
          const ta = document.createElement("textarea");
          ta.value = code;
          ta.style.position = "fixed";
          ta.style.opacity = "0";
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
          markCopied();
        } catch {}
      });
    } else {
      try {
        const ta = document.createElement("textarea");
        ta.value = code;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        markCopied();
      } catch {}
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[95] bg-black/60 dark:bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 smooth-backdrop transition-opacity duration-300"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="smooth-modal glass-surface-elevated bg-white/95 dark:bg-[#080E1E]/95 backdrop-blur-2xl rounded-t-[32px] sm:rounded-3xl max-w-lg w-full p-5 sm:p-6 shadow-2xl space-y-4 sm:space-y-5 max-h-[90vh] max-h-[90dvh] overflow-y-auto overscroll-contain no-scrollbar border-t sm:border border-white/60 dark:border-white/15 transition-all duration-350 ease-[cubic-bezier(0.16,1,0.3,1)]">
        {/* Tactile Mobile Grab / Pull Handle */}
        <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-white/20 mx-auto -mt-1 mb-2 sm:hidden shrink-0" />
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-200/80 dark:border-white/10">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Institutional Registration
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#0B2545] dark:text-white font-editorial-en flex items-center gap-2 mt-0.5">
              <Trophy className="w-5 h-5 text-[#4374DA] dark:text-[#96CCDE]" />
              <span>Pre-Register Team Delegation</span>
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Pre-Registration"
            className="w-9 h-9 rounded-full flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white transition shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submittedRecord ? (
          <div className="py-4 space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto text-2xl font-bold">
              <Check className="w-7 h-7" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="font-bold text-base sm:text-lg text-[#0B2545] dark:text-white font-editorial-en">
                Pre-Registration Received!
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                Your institutional delegation slot has been recorded for executive verification.
              </p>
            </div>

            {/* Reference Code Box */}
            <div className="p-4 rounded-2xl glass-surface-subtle text-center space-y-2">
              <div className="text-xs uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                Official Reference Code
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="font-mono text-xl font-bold text-[#293581] dark:text-[#96CCDE] tracking-wider">
                  {submittedRecord.reference_code}
                </span>
                <button
                  type="button"
                  onClick={copyRefCode}
                  className="p-2 rounded-lg bg-white dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 transition cursor-pointer"
                  title="Copy Reference Code"
                >
                  {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              {copied && <div className="text-xs text-emerald-600 font-semibold">Copied to clipboard!</div>}
            </div>

            {/* Delegation Summary */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-[13px] space-y-2 border border-slate-200/80 dark:border-slate-700/50">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Tournament:</span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">{tournamentTitle}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Team:</span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">{submittedRecord.team_name}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Institution:</span>
                <span className="font-semibold text-slate-900 dark:text-white text-right">{submittedRecord.institution}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Division:</span>
                <span className="font-bold text-[#4374DA] dark:text-[#96CCDE] text-right">{submittedRecord.division}</span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-center text-slate-500 dark:text-slate-400 leading-relaxed">
              The BDS Executive Panel will contact team leader <strong>{submittedRecord.team_leader_name}</strong> at <strong>{submittedRecord.leader_email}</strong> with slot confirmation and briefing documents.
            </p>

            <button
              onClick={() => {
                setSubmittedRecord(null);
                onClose();
              }}
              className="w-full min-h-[44px] py-2.5 rounded-full btn-bds-primary font-bold text-xs sm:text-sm cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
            <div className="p-3.5 rounded-2xl glass-surface-subtle text-[#0B2545] dark:text-white flex items-center justify-between gap-3 border-l-4 border-l-[#4374DA] dark:border-l-[#96CCDE]">
              <div className="min-w-0">
                <span className="text-xs text-[#4374DA] dark:text-[#96CCDE] uppercase font-bold block">Tournament</span>
                <strong className="font-bold text-xs sm:text-sm truncate block">{tournamentTitle}</strong>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20 uppercase tracking-wider shrink-0">
                Pre-Reg Open
              </span>
            </div>

            {/* Dynamic Form Questions from CMS */}
            <div className="space-y-3.5">
              {registrationFields.map((field) => (
                <div key={field.id}>
                  <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300 text-xs sm:text-sm">
                    {field.label} {field.required && <span className="text-rose-500">*</span>}
                  </label>

                  {field.type === "select" ? (
                    <select
                      name={field.name}
                      required={field.required}
                      className="glass-input w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none cursor-pointer"
                    >
                      {field.options?.map((opt) => (
                        <option key={opt} value={opt} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : field.type === "textarea" ? (
                    <textarea
                      name={field.name}
                      required={field.required}
                      placeholder={field.placeholder}
                      rows={2}
                      className="glass-input w-full px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none"
                    />
                  ) : (
                    <input
                      name={field.name}
                      type={field.type}
                      required={field.required}
                      placeholder={field.placeholder}
                      className="glass-input w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-slate-900 dark:text-white text-sm focus:outline-none"
                    />
                  )}

                  {field.helpText && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{field.helpText}</p>
                  )}
                </div>
              ))}
              {/* Optional Delegation Verification Document / Slip */}
              <div className="p-3.5 rounded-2xl glass-surface-subtle space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Delegation Verification / Payment Slip (Optional)</span>
                  </label>
                  {attachmentUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setAttachmentUrl("");
                        setAttachmentMeta(null);
                      }}
                      className="text-xs text-rose-500 hover:text-rose-600 font-bold"
                    >
                      ✕ Remove
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <label className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-white/20 glass-surface-subtle hover:border-[#4374DA] cursor-pointer flex items-center justify-center gap-2 text-xs sm:text-sm transition">
                    <FileUp className="w-4 h-4 text-[#4374DA] dark:text-[#96CCDE]" />
                    <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {attachmentMeta?.name ? attachmentMeta.name : "Select Image (PNG, JPG, WebP) or PDF"}
                    </span>
                    <input
                      type="file"
                      accept="image/*,application/pdf,.pdf"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setAttachmentMeta({
                            original: file.size,
                            compressed: 0,
                            percent: 0,
                            name: file.name,
                            isCompressing: true,
                          });
                          const res = await uploadWithLosslessCompression(file, "receipts");
                          if (res.success && (res.url || res.dataUrl)) {
                            setAttachmentUrl(res.url || res.dataUrl!);
                            setAttachmentMeta({
                              original: res.originalSize,
                              compressed: res.compressedSize,
                              percent: res.savingsPercent,
                              name: file.name,
                              isCompressing: false,
                            });
                          }
                        }
                      }}
                    />
                  </label>
                </div>

                {attachmentMeta && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                      {attachmentMeta.isCompressing ? (
                        <span>Applying lossless compression...</span>
                      ) : (
                        <span>
                          Losslessly compressed: <strong>{formatBytes(attachmentMeta.original)}</strong> →{" "}
                          <strong>{formatBytes(attachmentMeta.compressed)}</strong>
                        </span>
                      )}
                    </div>
                    {!attachmentMeta.isCompressing && (
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-bold text-xs">
                        -{attachmentMeta.percent}% (100% Lossless)
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-[44px] py-2.5 rounded-full btn-bds-primary font-bold text-xs sm:text-sm disabled:opacity-50 cursor-pointer"
              >
                {submitting ? "Submitting Delegation..." : "Submit Pre-Registration Delegation"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
