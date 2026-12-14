"use client";

import React, { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Clock,
  ExternalLink,
  Globe,
  MapPin,
  Tag,
  Trophy,
  Users,
} from "lucide-react";
import { useCMS } from "@/context/CMSContext";
import {
  findFormBySlug,
  findTournamentBySlug,
  formatDateRange,
  formatTournamentDescription,
  getActiveEventForms,
  getTournamentCategories,
  sanitizeFeeDisplay,
} from "@/content/siteContent";
import BlurUpImage from "@/components/BlurUpImage";

interface SingleEventViewProps {
  eventSlug: string;
  autoOpenFormSlug?: string;
}

export default function SingleEventView({
  eventSlug,
  autoOpenFormSlug,
}: SingleEventViewProps) {
  const { tournaments, tournamentForms, openPreRegisterModal } = useCMS();
  const autoOpenedRef = useRef<string>("");

  const tournament = useMemo(
    () => findTournamentBySlug(tournaments, eventSlug),
    [tournaments, eventSlug]
  );

  const todayStr = useMemo(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }, []);

  useEffect(() => {
    if (!autoOpenFormSlug || !tournament) return;
    const key = `${tournament.id}:${autoOpenFormSlug}`;
    if (autoOpenedRef.current === key) return;
    const preferredIds = [
      tournament.activeFormId || "",
      ...(Array.isArray(tournament.attachedFormIds) ? tournament.attachedFormIds : []),
    ];
    const matchedForm = findFormBySlug(tournamentForms, autoOpenFormSlug, preferredIds);
    autoOpenedRef.current = key;
    const timer = window.setTimeout(() => {
      openPreRegisterModal(tournament.id, matchedForm?.id || autoOpenFormSlug);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [autoOpenFormSlug, tournament, tournamentForms, openPreRegisterModal]);

  if (!tournament) {
    return (
      <div className="max-w-3xl mx-auto py-8">
        <div className="editorial-card rounded-3xl p-8 sm:p-10 text-center space-y-4">
          <h1 className="text-xl sm:text-2xl font-bold font-editorial-en text-[#0B2545] dark:text-white">
            Event Not Found
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            This tournament link may have changed or been removed.
          </p>
          <div className="pt-2">
            <Link
              href="/events"
              className="inline-flex items-center gap-2 min-h-[42px] px-6 rounded-full btn-bds-primary text-xs sm:text-sm font-bold"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Browse BDS Tournaments</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const endKey = tournament.endDate || tournament.startDate || "";
  const isEnded = Boolean(endKey && endKey < todayStr);
  const isPreRegOpen = !isEnded && tournament.status === "Pre-Registration Open";
  const hasExternalPreReg = Boolean(
    tournament.preRegUrl &&
      !tournament.isPreRegTba &&
      tournament.preRegUrl.trim() !== "" &&
      tournament.preRegUrl.trim().toUpperCase() !== "TBA"
  );
  const hasEventUrl = Boolean(
    tournament.facebookEventUrl &&
      !tournament.isFacebookUrlTba &&
      tournament.facebookEventUrl.trim() !== "" &&
      tournament.facebookEventUrl.trim().toUpperCase() !== "TBA"
  );

  const activeForms = getActiveEventForms(tournament, tournamentForms);
  const cats = getTournamentCategories(tournament);
  const schedule = tournament.startDate
    ? formatDateRange(tournament.startDate, tournament.endDate)
    : tournament.dates || "TBA";
  const locationText =
    tournament.locationType === "Online"
      ? "Online (Virtual)"
      : tournament.isLocationTba || tournament.locationType === "TBA"
      ? "TBA"
      : [tournament.venue, tournament.city].filter(Boolean).join(", ") || "Dhaka";
  const formattedDesc = formatTournamentDescription(tournament.description || "");

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <Link
          href="/events"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-[#293581] dark:hover:text-[#96CCDE] transition"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>All BDS Tournaments</span>
        </Link>
      </div>

      <article className="editorial-card rounded-3xl overflow-hidden border border-slate-200/80 dark:border-white/10 shadow-lg">
        {tournament.imageUrl && (
          <div className="relative w-full h-52 sm:h-72 bg-slate-100 dark:bg-slate-900">
            <BlurUpImage
              src={tournament.imageUrl}
              alt={tournament.title}
              priority
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="p-5 sm:p-8 space-y-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#4374DA]/12 text-[#293581] dark:bg-[#96CCDE]/15 dark:text-[#96CCDE]">
                {tournament.status}
              </span>
              {cats.map((c) => (
                <span
                  key={c}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200"
                >
                  <Tag className="w-3 h-3" />
                  <span>{c}</span>
                </span>
              ))}
              {tournament.format && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                  <Trophy className="w-3 h-3" />
                  <span>{tournament.format}</span>
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold font-editorial-en text-[#0B2545] dark:text-white leading-tight">
              {tournament.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              Organized by{" "}
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {tournament.organizer || "Bangladesh Debaters Society"}
              </span>
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-2xl bg-slate-50/90 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/10 text-xs sm:text-sm">
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Schedule</span>
              </div>
              <div className="font-semibold text-slate-900 dark:text-white">{schedule}</div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                {tournament.locationType === "Online" ? (
                  <Globe className="w-3.5 h-3.5" />
                ) : (
                  <MapPin className="w-3.5 h-3.5" />
                )}
                <span>Location</span>
              </div>
              <div className="font-semibold text-slate-900 dark:text-white">{locationText}</div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Registration Fee
              </div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {tournament.isFeeTba || tournament.teamFee?.trim().toUpperCase() === "TBA"
                  ? "TBA"
                  : sanitizeFeeDisplay(tournament.teamFee || "TBA")}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>Team Slots</span>
              </div>
              <div className="font-semibold text-slate-900 dark:text-white">
                {tournament.isSlotsTba || String(tournament.totalSlots).toUpperCase() === "TBA"
                  ? "TBA"
                  : `${tournament.totalSlots} Teams`}
              </div>
            </div>
          </div>

          {formattedDesc && (
            <div className="space-y-2 pt-1">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                About This Tournament
              </h2>
              <div className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {formattedDesc}
              </div>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200/70 dark:border-white/10 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5">
            {isPreRegOpen &&
              (hasExternalPreReg ? (
                <a
                  href={tournament.preRegUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto sm:flex-1 sm:min-w-[160px] min-h-[44px] px-5 py-2.5 rounded-xl btn-bds-primary font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
                >
                  <span>{activeForms[0]?.ctaLabel || "Confirm your slot"}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </a>
              ) : (
                activeForms.map((fm, idx) => (
                  <button
                    key={fm.formId || `single-form-${idx}`}
                    type="button"
                    onClick={() => openPreRegisterModal(tournament.id, fm.formId)}
                    className={`w-full sm:w-auto sm:flex-1 sm:min-w-[160px] min-h-[44px] px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer ${
                      idx === 0 ? "btn-bds-primary" : "btn-bds-shader"
                    }`}
                  >
                    <span>{fm.ctaLabel}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                ))
              ))}

            {hasEventUrl ? (
              <a
                href={tournament.facebookEventUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto sm:flex-1 sm:min-w-[160px] min-h-[44px] px-5 py-2.5 rounded-xl btn-bds-secondary font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
              >
                <span>See the Event</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>
            ) : (
              <div className="w-full sm:w-auto sm:flex-1 sm:min-w-[160px] min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-slate-500 dark:text-slate-400 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Event Not Launched</span>
              </div>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
