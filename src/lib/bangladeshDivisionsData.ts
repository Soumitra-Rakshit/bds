"use client";

import { useEffect, useState } from "react";

export interface Division {
  id: string;
  nameEn: string;
  nameBn: string;
  color: string;
  d: string;
}

let cachedDivisions: Division[] | null = null;
let inflightPromise: Promise<Division[]> | null = null;

function loadBangladeshDivisions(): Promise<Division[]> {
  if (cachedDivisions) return Promise.resolve(cachedDivisions);
  if (inflightPromise) return inflightPromise;
  inflightPromise = fetch("/data/bangladesh-divisions.json")
    .then((res) => (res.ok ? res.json() : []))
    .then((data: Division[]) => {
      cachedDivisions = Array.isArray(data) ? data : [];
      return cachedDivisions;
    })
    .catch(() => [])
    .finally(() => {
      inflightPromise = null;
    });
  return inflightPromise;
}

export function useBangladeshDivisions(): Division[] {
  const [divisions, setDivisions] = useState<Division[]>(
    () => cachedDivisions ?? []
  );

  useEffect(() => {
    if (cachedDivisions) {
      setDivisions(cachedDivisions);
      return;
    }
    let active = true;
    void loadBangladeshDivisions().then((data) => {
      if (active && data.length > 0) setDivisions(data);
    });
    return () => {
      active = false;
    };
  }, []);

  return divisions;
}
