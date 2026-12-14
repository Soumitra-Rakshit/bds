"use client";

import { Suspense, useEffect } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";

function DirectFormRedirect() {
  const params = useParams<{ formId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    const rawFormId = decodeURIComponent(params?.formId || "").trim();
    const eventParam = (searchParams.get("event") || "").trim();
    const q = new URLSearchParams();
    if (eventParam) q.set("register", eventParam);
    if (rawFormId) q.set("form", rawFormId);
    router.replace(`/events${q.toString() ? `?${q.toString()}` : ""}`);
  }, [params, searchParams, router]);

  return null;
}

export default function DirectFormPage() {
  return (
    <Suspense fallback={null}>
      <DirectFormRedirect />
    </Suspense>
  );
}
