"use client";

import React, { Suspense, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import PreRegisterModal from "@/components/PreRegisterModal";
import { useCMS } from "@/context/CMSContext";
import { EventFormPhase } from "@/content/siteContent";

const PHASES = new Set<string>(["pre_registration", "slot_confirmation", "adjudicator", "custom"]);

function DirectFormContent() {
  const params = useParams<{ formId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { tournaments, tournamentForms } = useCMS();

  const rawFormId = decodeURIComponent(params?.formId || "").trim();
  const eventParam = (searchParams.get("event") || "").trim();

  const matchedTournament = useMemo(() => {
    if (!eventParam) return null;
    const lower = eventParam.toLowerCase();
    return (
      tournaments.find(
        (t) => t.id === eventParam || t.title.trim().toLowerCase() === lower
      ) || null
    );
  }, [tournaments, eventParam]);

  const isPhase = PHASES.has(rawFormId);
  const matchedForm = useMemo(() => {
    if (isPhase || !rawFormId) return null;
    return tournamentForms.find((f) => f.id === rawFormId) || null;
  }, [isPhase, rawFormId, tournamentForms]);

  const title =
    matchedTournament?.title ||
    matchedForm?.config.title ||
    matchedForm?.name ||
    "BDS Registration Form";

  return (
    <div className="py-4 sm:py-8">
      <PreRegisterModal
        isOpen
        inline
        tournament={matchedTournament}
        tournamentTitle={title}
        forcedFormId={isPhase ? null : rawFormId}
        forcedPhase={isPhase ? (rawFormId as EventFormPhase) : null}
        onClose={() => router.push("/events")}
      />
    </div>
  );
}

export default function DirectFormPage() {
  return (
    <Suspense fallback={null}>
      <DirectFormContent />
    </Suspense>
  );
}
