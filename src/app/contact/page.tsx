"use client";

import React, { useState } from "react";
import { siteContent } from "@/content/siteContent";
import { MapPin, Phone, Mail, Send, CheckCircle2 } from "lucide-react";

export default function ContactPage() {
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
    setTimeout(() => setSent(false), 5000);
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      <div className="border-b border-slate-200/80 dark:border-white/10 pb-6 sm:pb-8 space-y-2.5 sm:space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 text-teal-700 dark:text-teal-300 text-[11px] sm:text-xs font-bold uppercase tracking-wider border border-teal-500/20 w-fit">
          Secretariat Desk
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight text-[#0B2545] dark:text-white font-editorial-en leading-tight">
          Contact & Secretariat
        </h1>
        <p className="text-xs sm:text-sm md:text-base text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
          Official secretariat contacts, club affiliation inquiries, and circuit coordination
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 lg:gap-10">
        {/* Contact Info Card */}
        <div className="md:col-span-5 editorial-card rounded-3xl p-6 sm:p-8 space-y-6 text-[#0B2545] dark:text-white">
          <h2 className="font-bold text-base sm:text-lg font-editorial-en">National Secretariat Headquarters</h2>

          <ul className="space-y-4 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <span>{siteContent.contact.office}</span>
            </li>
            <li className="flex items-center gap-3">
              <Phone className="w-4 h-4 text-emerald-500 shrink-0" />
              <span>{siteContent.contact.phone}</span>
            </li>
            <li className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-cyan-500 shrink-0" />
              <span>{siteContent.contact.email}</span>
            </li>
            <li className="flex items-center gap-3">
              <svg className="w-4 h-4 text-blue-500 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <a
                href={siteContent.socials.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
              >
                facebook.com/BangladeshDebatersSociety
              </a>
            </li>
          </ul>

          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 text-xs text-slate-500">
            Office hours: {siteContent.contact.officeHours}
          </div>
        </div>

        {/* Message Form Card */}
        <div className="md:col-span-7 editorial-card rounded-3xl p-6 sm:p-8 space-y-6 text-[#0B2545] dark:text-white">
          <h2 className="font-bold text-base sm:text-lg font-editorial-en">Submit Institutional Message</h2>

          {sent ? (
            <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs sm:text-sm flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Inquiry received! The BDS Secretariat will respond to your official email.</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 text-xs sm:text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">Your Full Name</label>
                  <input
                    required
                    placeholder="Delegate or Representative"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">Institution / Club</label>
                  <input
                    required
                    placeholder="Debating Society / University"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">Inquiry Type</label>
                <select className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20">
                  <option>Club Institutional Affiliation Request</option>
                  <option>Tournament Verification & Circuit Sanctioning</option>
                  <option>General Secretariat Query</option>
                  <option>Sponsorship & Corporate Partnership</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1.5 text-slate-700 dark:text-slate-300">Message</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Describe your request..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0B2545]/20 dark:focus:ring-amber-400/20"
                />
              </div>

              <button
                type="submit"
                className="h-11 px-7 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] font-bold text-xs sm:text-sm shadow-md active:scale-95 transition flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>Send Secretariat Message</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
