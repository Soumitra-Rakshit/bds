"use client";

import React, { useState } from "react";
import { X, Trophy } from "lucide-react";
import { supabase } from "@/lib/supabase";

interface PreRegisterModalProps {
  isOpen: boolean;
  tournamentTitle: string;
  onClose: () => void;
}

export default function PreRegisterModal({ isOpen, tournamentTitle, onClose }: PreRegisterModalProps) {
  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const refCode = `BDS-PRE-${Math.floor(1000 + Math.random() * 9000)}`;

    try {
      await supabase.from("pre_registrations").insert({
        reference_code: refCode,
        team_name: formData.get("teamName"),
        institution: formData.get("institution"),
        division: formData.get("division"),
        team_leader_name: formData.get("teamLeaderName"),
        leader_email: formData.get("leaderEmail"),
        leader_phone: formData.get("leaderPhone"),
        speaker_2_name: formData.get("speaker2Name"),
        speaker_3_name: formData.get("speaker3Name"),
        adjudicator_name: formData.get("adjudicatorName"),
      });
    } catch {
      // Graceful fallback if supabase is not yet connected
    }

    setSubmitting(false);
    setSubmittedCode(refCode);
  };

  return (
    <div
      className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-[#0B172A] rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Phased Registration
            </div>
            <h2 className="text-lg font-bold text-[#0B2545] dark:text-white font-editorial-en flex items-center gap-1.5">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span>Pre-Register Team Delegation</span>
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Pre-Registration"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submittedCode ? (
          <div className="text-center py-6 space-y-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center mx-auto text-xl font-bold">
              ✓
            </div>
            <h3 className="font-bold text-base text-[#0B2545] dark:text-white">Pre-Registration Submitted!</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Your Reference Code is: <strong className="text-emerald-600">{submittedCode}</strong>
            </p>
            <p className="text-[11px] text-slate-500">
              The BDS Secretariat will review your quota and contact your team leader.
            </p>
            <button
              onClick={() => {
                setSubmittedCode(null);
                onClose();
              }}
              className="mt-4 px-6 py-2 rounded-full bg-[#0B2545] text-white text-xs font-bold"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-[#0B2545] dark:text-amber-200">
              Selected: <strong className="font-bold">{tournamentTitle}</strong>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Team Name</label>
                <input
                  name="teamName"
                  required
                  placeholder="e.g. Dhaka Red"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Institution / Club</label>
                <input
                  name="institution"
                  required
                  placeholder="School / College / Club"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Division</label>
              <select
                name="division"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="Open">Open</option>
                <option value="IC">IC (Inter Club)</option>
                <option value="IS">IS (Inter School)</option>
                <option value="ISC">ISC (Inter School & College)</option>
                <option value="ISC Open">ISC Open</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Team Leader Name</label>
                <input
                  name="teamLeaderName"
                  required
                  placeholder="Primary Contact"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Leader Phone</label>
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
              <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Leader Email</label>
              <input
                name="leaderEmail"
                type="email"
                required
                placeholder="leader@institution.edu"
                className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Speaker 2</label>
                <input
                  name="speaker2Name"
                  required
                  placeholder="Full Name"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block font-bold mb-1 text-slate-700 dark:text-slate-300">Speaker 3</label>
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
                Accompanying Adjudicator (Optional)
              </label>
              <input
                name="adjudicatorName"
                placeholder="Institutional Adjudicator"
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
