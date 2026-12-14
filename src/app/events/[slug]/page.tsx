"use client";

import React from "react";
import { useParams } from "next/navigation";
import SingleEventView from "@/components/SingleEventView";

export default function SingleEventPage() {
  const params = useParams<{ slug: string }>();
  return <SingleEventView eventSlug={params?.slug || ""} />;
}
