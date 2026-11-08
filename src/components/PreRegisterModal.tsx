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
    if (submittedRecord?.reference_code) {
      navigator.clipboard.writeText(submittedRecord.reference_code);
      setCopied(true);
      haptics.success();
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 smooth-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#0B172A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar smooth-modal-entrance">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Institutional Registration
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#0B2545] dark:text-white font-editorial-en flex items-center gap-1.5">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span>Pre-Register Team Delegation</span>
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Pre-Registration"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition"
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
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <div className="text-xs uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                Official Reference Code
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="font-mono text-xl font-bold text-[#0B2545] dark:text-amber-400 tracking-wider">
                  {submittedRecord.reference_code}
                </span>
                <button
                  type="button"
                  onClick={copyRefCode}
                  className="p-1.5 rounded-lg bg-white dark:bg-white/10 hover:bg-slate-100 dark:hover:bg-white/20 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10 transition"
                  title="Copy Reference Code"
                >
                  {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
              {copied && <div className="text-xs text-emerald-600 font-semibold">Copied to clipboard!</div>}
            </div>

            {/* Delegation Summary */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs sm:text-[13px] space-y-2 border border-slate-200/80 dark:border-slate-700/50">
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Tournament:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{tournamentTitle}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Team:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{submittedRecord.team_name}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Institution:</span>
                <span className="font-semibold text-slate-900 dark:text-white">{submittedRecord.institution}</span>
              </div>
              <div className="flex justify-between text-slate-500 dark:text-slate-400">
                <span>Division:</span>
                <span className="font-bold text-amber-600 dark:text-amber-400">{submittedRecord.division}</span>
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
              className="w-full py-2.5 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white font-bold text-xs sm:text-sm shadow-md transition active:scale-95"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[#0B2545] dark:text-amber-200 flex items-center justify-between">
              <div>
                <span className="text-xs text-amber-600 dark:text-amber-400 uppercase font-bold block">Tournament</span>
                <strong className="font-bold text-xs sm:text-sm">{tournamentTitle}</strong>
              </div>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 uppercase tracking-wider">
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
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                    >
                      {field.options?.map((opt) => (
                        <option key={opt} value={opt}>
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
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                    />
                  ) : (
                    <input
                      name={field.name}
                      type={field.type}
                      required={field.required}
                      placeholder={field.placeholder}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm"
                    />
                  )}

                  {field.helpText && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{field.helpText}</p>
                  )}
                </div>
              ))}
              {/* Optional Delegation Verification Document / Slip */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-white/10 space-y-2">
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
                  <label className="flex-1 px-3 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-500 cursor-pointer flex items-center justify-center gap-2 text-xs sm:text-sm transition">
                    <FileUp className="w-4 h-4 text-emerald-500" />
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
                className="w-full py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs sm:text-sm shadow-md active:scale-95 transition disabled:opacity-50"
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
