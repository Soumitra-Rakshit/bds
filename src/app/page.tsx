"use client";

import React from "react";
import Link from "next/link";
import { useCMS } from "@/context/CMSContext";
import { getTournamentCategories } from "@/content/siteContent";
import { ArrowRight, Trophy, Users, FileText, Shield } from "lucide-react";

export default function HomePage() {
  const { brand, tournaments, notices } = useCMS();

  const signatureTournament = tournaments.find((t) => t.isSignature) || tournaments[0] || {
    id: "default",
    title: "BDS Invitationals 2026",
    category: "Open",
    format: "Asian Parliamentary (3v3)",
    dates: "18–20 Dec 2026",
    teamFee: "৳ ২,৫০০ (BDT)",
    slotsFilled: 48,
    totalSlots: 64,
    status: "Pre-Registration Open",
    description: "The premier inter-institutional debating championship of Bangladesh.",
  };

  const recentNotices = notices.slice(0, 2);

  return (
    <div className="space-y-16">
      {/* HERO SECTION: DUDS SIDE-BY-SIDE ON PC, CLEAN ON MOBILE */}
      <section className="pt-4 sm:pt-12 pb-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-center">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-5 text-left">
          <div className="space-y-1.5">
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-tight text-[#0B2545] dark:text-white font-editorial-en">
              Find your voice.
            </h1>
            <h1 className="text-3xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-tight text-[#B45309] dark:text-[#E8B84B] font-editorial-en">
              Then use it well.
            </h1>
          </div>

          <p className="text-slate-700 dark:text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl font-sans">
            {brand.overview}
          </p>

          {/* Slogan Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/20 text-[#B45309] dark:text-[#E8B84B]">
            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span className="text-xs sm:text-sm font-bold font-editorial-bn">{brand.sloganBn}</span>
          </div>

          {/* Single Primary Action: Discover the Society */}
          <div className="pt-2 flex flex-wrap items-center gap-4">
            <Link
              href="/#about"
              className="h-11 px-7 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] text-xs sm:text-sm font-bold shadow-md hover:shadow-lg transition-all duration-200 flex items-center gap-2 active:scale-95"
            >
              <span>Discover the Society</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/events"
              className="h-11 px-6 rounded-full border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 text-xs sm:text-sm font-semibold transition active:scale-95 flex items-center gap-1.5"
            >
              <span>BDS Tournaments</span>
            </Link>
          </div>
        </div>

        {/* Right Column: Dignified Static BDS Crest */}
        <div className="hero-crest-container lg:col-span-5 hidden lg:flex flex-col items-center justify-center text-center select-none">
          <div className="text-2xl font-black text-[#0B2545] dark:text-amber-300 font-editorial-bn tracking-wider mb-3">
            {brand.sloganBn}
          </div>

          <div className="relative w-64 h-76 rounded-2xl bg-gradient-to-b from-[#0F284E] via-[#0B2142] to-[#07162C] p-3 border-4 border-[#C59B27] shadow-2xl flex flex-col items-center justify-between">
            <div className="w-full text-center pt-2">
              <div className="text-[12px] font-bold tracking-widest uppercase text-amber-300 font-editorial-bn">
                জ্ঞানই আলো • যুক্তিই শক্তি
              </div>
              <div className="w-20 h-0.5 bg-[#C59B27]/60 mx-auto mt-1" />
            </div>

            <div className="w-24 h-24 rounded-full bg-gradient-to-tr from-[#134074] to-[#0B2545] flex items-center justify-center border-2 border-[#C59B27] text-white shadow-inner my-2">
              <svg className="w-12 h-12 text-amber-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>

            <div className="w-full text-center pb-2">
              <div className="text-[11px] font-bold text-amber-200 font-editorial-en tracking-wider">
                {brand.name.toUpperCase()}
              </div>
              <div className="text-[9px] text-slate-300 font-sans tracking-widest mt-0.5 uppercase">
                Est. {brand.foundingYear}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* COMPACT NOTICES TICKER */}
      {recentNotices.length > 0 && (
        <section className="p-4 rounded-2xl bg-slate-100/80 dark:bg-white/5 border border-slate-200 dark:border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-lg bg-[#0B2545] text-amber-300 text-[10px] font-bold uppercase tracking-wider shrink-0">
              Official Notices
            </span>
            <div className="text-xs text-slate-700 dark:text-slate-300 font-medium truncate max-w-xl">
              {recentNotices[0]?.title}
            </div>
          </div>
          <Link href="/notices" className="text-xs font-bold text-[#0B2545] dark:text-amber-400 hover:underline shrink-0 flex items-center gap-1">
            <span>View All Notices ({notices.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </section>
      )}

      {/* UPCOMING EVENT SPOTLIGHT: BDS INVITATIONALS 2026 */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
              Upcoming Event Spotlight
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
              BDS Tournaments
            </h2>
          </div>
          <Link
            href="/events"
            className="text-xs font-bold text-[#0B2545] dark:text-amber-400 hover:underline flex items-center gap-1"
          >
            <span>All BDS Tournaments ({tournaments.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="editorial-card rounded-3xl p-6 md:p-8 space-y-5 overflow-hidden">
          {signatureTournament.imageUrl && (
            <div className="relative w-full h-48 sm:h-72 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 shadow-sm bg-slate-900 group">
              <img
                src={signatureTournament.imageUrl}
                alt={signatureTournament.title}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-white text-xs">
                <span className="font-editorial-en font-bold text-sm drop-shadow-md">
                  {signatureTournament.title}
                </span>
                <span className="text-[10px] bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-full border border-white/20 font-bold uppercase tracking-wider text-amber-300">
                  Official Poster
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {getTournamentCategories(signatureTournament).map((cat) => (
                <span
                  key={cat}
                  className="px-3 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-900/50 dark:text-amber-300 uppercase"
                >
                  {cat}
                </span>
              ))}
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800 uppercase">
                {signatureTournament.format}
              </span>
              {signatureTournament.isSignature && (
                <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-400/30 uppercase">
                  ★ Upcoming Event
                </span>
              )}
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                {signatureTournament.status}
              </span>
            </div>
            <div className="text-xs text-slate-500 font-medium">
              Slots: {signatureTournament.slotsFilled}/{signatureTournament.totalSlots} filled
            </div>
          </div>

          <h3 className="text-xl sm:text-2xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
            {signatureTournament.title}
          </h3>

          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl leading-relaxed">
            {signatureTournament.description}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">Format</span>
              <strong className="text-slate-900 dark:text-white">{signatureTournament.format}</strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">Dates</span>
              <strong className="text-slate-900 dark:text-white">{signatureTournament.dates}</strong>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400 block text-[10px] uppercase font-bold">Delegation Fee</span>
              <strong className="text-emerald-700 dark:text-emerald-400 font-editorial-bn text-sm">
                {signatureTournament.teamFee}
              </strong>
            </div>
          </div>

          <div className="pt-3 flex flex-wrap items-center gap-3">
            <Link
              href="/events"
              className="h-10 px-6 rounded-full bg-[#0B2545] hover:bg-[#134074] dark:bg-amber-400 dark:hover:bg-amber-300 text-white dark:text-[#0B2545] font-bold text-xs flex items-center gap-2 active:scale-95 transition"
            >
              <span>Pre-Register Team Delegation</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* ABOUT BDS & VISION */}
      <section id="about" className="space-y-6 pt-6">
        <div className="text-left space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            About The Society
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#0B2545] dark:text-white font-editorial-en">
            Founding Charter & Constitutional Vision
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            Uniting over 15,000 debaters across 120+ affiliated institutional clubs and 64 districts nationwide since {brand.foundingYear}.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="editorial-card rounded-3xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base font-editorial-en text-[#0B2545] dark:text-white">Vision & Slogan</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              &quot;{brand.sloganBn}&quot; — dedicated to making parliamentary debate open, accessible, and inclusive to every student regardless of background.
            </p>
          </div>

          <div className="editorial-card rounded-3xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-100 text-blue-900 dark:bg-blue-500/20 dark:text-blue-300 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base font-editorial-en text-[#0B2545] dark:text-white">National Circuit</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Standardized divisions across Open, IC (Inter Club), IS (Inter School), ISC, and ISC Open with certified adjudication rubrics.
            </p>
          </div>

          <div className="editorial-card rounded-3xl p-6 space-y-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base font-editorial-en text-[#0B2545] dark:text-white">Executive Council</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Led by Chairman Zaman Apple and Deputy Chairman Soumitra Rakshit, stewarding national invitations and youth parliamentary training.
            </p>
          </div>
        </div>

        {/* Milestone Stats */}
        <div className="p-6 rounded-3xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 grid grid-cols-2 md:grid-cols-4 gap-6 text-center shadow-sm">
          <div>
            <div className="text-3xl font-black text-[#0B2545] dark:text-amber-300 font-editorial-en">64</div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase mt-1">Districts Connected</div>
          </div>
          <div>
            <div className="text-3xl font-black text-[#134074] dark:text-cyan-300 font-editorial-en">120+</div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase mt-1">Affiliated Clubs</div>
          </div>
          <div>
            <div className="text-3xl font-black text-emerald-700 dark:text-emerald-300 font-editorial-en">14</div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase mt-1">Championship Editions</div>
          </div>
          <div>
            <div className="text-3xl font-black text-purple-700 dark:text-purple-300 font-editorial-en">15K+</div>
            <div className="text-xs text-slate-600 dark:text-slate-400 font-bold uppercase mt-1">Debaters Nationwide</div>
          </div>
        </div>
      </section>

      {/* GATEWAY HUBS */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Link
          href="/events"
          className="editorial-card rounded-2xl p-5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300 flex items-center justify-center">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">BDS Tournaments</div>
              <div className="text-[11px] text-slate-500">Invitationals & Championships</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B2545] dark:group-hover:text-amber-400 group-hover:translate-x-1 transition" />
        </Link>

        <Link
          href="/tournaments"
          className="editorial-card rounded-2xl p-5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-900 dark:bg-blue-500/20 dark:text-blue-300 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">External Tournaments</div>
              <div className="text-[11px] text-slate-500">Verified Institutional Directory</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B2545] dark:group-hover:text-amber-400 group-hover:translate-x-1 transition" />
        </Link>

        <Link
          href="/notices"
          className="editorial-card rounded-2xl p-5 flex items-center justify-between group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="font-bold text-sm text-[#0B2545] dark:text-white font-editorial-en">Notices & Circulars</div>
              <div className="text-[11px] text-slate-500">Official Executive Council Orders</div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-[#0B2545] dark:group-hover:text-amber-400 group-hover:translate-x-1 transition" />
        </Link>
      </section>
    </div>
  );
}
