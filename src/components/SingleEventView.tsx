"use client";

import React, { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useCMS } from "@/context/CMSContext";
import { findFormBySlug, findTournamentBySlug } from "@/content/siteContent";
import TournamentCameraShowcase from "@/components/TournamentCameraShowcase";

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

  return (
    <div className="py-2 sm:py-4">
      <TournamentCameraShowcase
        tournaments={[{ ...tournament, isBds: true }]}
        todayStr={todayStr}
        getTournamentEndDateKey={(t) => t.endDate || t.startDate || ""}
        onOpenPreRegister={openPreRegisterModal}
        mode="slide"
        filterKey={tournament.id}
      />
    </div>
  );
}
