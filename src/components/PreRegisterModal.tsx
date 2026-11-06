"use client";

import React, { useState } from "react";
import { X, Trophy, Check, Copy, CheckCircle2 } from "lucide-react";
import { submitRegistration, RegistrationRecord } from "@/lib/supabase";

interface PreRegisterModalProps {
  isOpen: boolean;
  tournamentTitle: string;
  onClose: () => void;
}

export default function PreRegisterModal({ isOpen, tournamentTitle, onClose }: PreRegisterModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<RegistrationRecord | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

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

    await submitRegistration(newRecord);
    setSubmitting(false);
    setSubmittedRecord(newRecord);
  };

  const copyRefCode = () => {
    if (submittedRecord?.reference_code) {
      navigator.clipboard.writeText(submittedRecord.reference_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#0B172A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto no-scrollbar">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Institutional Registration
            </div>
            <h2 className="text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en flex items-center gap-1.5">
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
              <h3 className="font-bold text-base text-[#0B2545] dark:text-white font-editorial-en">
                Pre-Registration Received!
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Your institutional delegation slot has been recorded for secretariat verification.
              </p>
            </div>

            {/* Reference Code Box */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 tracking-wider">
                Official Reference Code
              </div>
              <div className="flex items-center justify-center gap-2">
                <span className="font-mono text-lg font-bold text-[#0B2545] dark:text-amber-400 tracking-wider">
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
              {copied && <div className="text-[10px] text-emerald-600 font-semibold">Copied to clipboard!</div>}
            </div>

            {/* Delegation Summary */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1.5 border border-slate-200/80 dark:border-slate-700/50">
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

            <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-relaxed">
              The BDS Secretariat will contact team leader <strong>{submittedRecord.team_leader_name}</strong> at <strong>{submittedRecord.leader_email}</strong> with slot confirmation and briefing documents.
            </p>

            <button
              onClick={() => {
                setSubmittedRecord(null);
                onClose();
              }}
              className="w-full py-2.5 rounded-full bg-[#0B2545] hover:bg-[#133E68] text-white font-bold text-xs shadow-md transition active:scale-95"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[#0B2545] dark:text-amber-200 flex items-center justify-between">
              <div>
                <span className="text-[10px] text-amber-600 dark:text-amber-400 uppercase font-bold block">Tournament</span>
                <strong className="font-bold">{tournamentTitle}</strong>
              </div>
              <span className="text-[9px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                Pre-Reg Open
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Team Name *</label>
                <input
                  name="teamName"
                  required
                  placeholder="e.g. DUDS Alpha"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Institution / Club *</label>
                <input
                  name="institution"
                  required
                  placeholder="e.g. University of Dhaka"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Circuit Division *</label>
              <select
                name="division"
                defaultValue="Open"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
              >
                <option value="Open">Open (University & Open Circuit)</option>
                <option value="IC">IC (Inter Club)</option>
                <option value="IS">IS (Inter School)</option>
                <option value="ISC">ISC (Inter School & College)</option>
                <option value="ISC Open">ISC Open</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Team Leader Name *</label>
                <input
                  name="teamLeaderName"
                  required
                  placeholder="Primary Delegate"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Leader Phone *</label>
                <input
                  name="leaderPhone"
                  type="tel"
                  required
                  placeholder="+880 1..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Leader Email *</label>
              <input
                name="leaderEmail"
                type="email"
                required
                placeholder="leader@institution.edu.bd"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Speaker 2 Name *</label>
                <input
                  name="speaker2Name"
                  required
                  placeholder="Full Name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Speaker 3 Name *</label>
                <input
                  name="speaker3Name"
                  required
                  placeholder="Full Name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">
                Institutional Adjudicator (Optional)
              </label>
              <input
                name="adjudicatorName"
                placeholder="Accompanying Adjudicator Name"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 rounded-full bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md active:scale-95 transition disabled:opacity-50"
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
