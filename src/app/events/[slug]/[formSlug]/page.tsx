"use client";

import React from "react";
import { useParams } from "next/navigation";
import SingleEventView from "@/components/SingleEventView";

export default function SingleEventFormPage() {
  const params = useParams<{ slug: string; formSlug: string }>();
  return (
    <SingleEventView
      eventSlug={params?.slug || ""}
      autoOpenFormSlug={params?.formSlug || ""}
    />
  );
}
