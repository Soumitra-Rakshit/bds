import { NextRequest, NextResponse } from "next/server";
import { readStore, writeStore } from "@/lib/cmsStore";

export const dynamic = "force-dynamic";

const hits = new Map<string, number[]>();
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const MAX_QUEUE = 200;

function clean(v: unknown, max = 300): string {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "";
}

function cleanUrl(v: unknown): string {
  const s = clean(v, 500);
  if (!s || s.toUpperCase() === "TBA") return s;
  return /^https?:\/\//i.test(s) || s.startsWith("/uploads/") ? s : "";
}

/** Public: a visitor proposes an external tournament. It lands in the admin approval queue. */
export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "local";
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    return NextResponse.json({ success: false, error: "Too many submissions. Please try again later." }, { status: 429 });
  }

  try {
    const body = await req.json();
    const it = body?.item;
    const title = clean(it?.title, 160);
    const organizer = clean(it?.organizer, 160);
    if (!title || !organizer) {
      return NextResponse.json({ success: false, error: "Title and organizer are required." }, { status: 400 });
    }

    const categories = Array.isArray(it?.categories) ? it.categories.map((c: unknown) => clean(c, 40)).filter(Boolean).slice(0, 6) : [];
    const locationType = ["Offline", "Online", "Hybrid", "TBA"].includes(it?.locationType) ? it.locationType : "Offline";
    const totalSlots = it?.totalSlots === "TBA" ? "TBA" : Math.max(0, Math.min(1000, Number(it?.totalSlots) || 0));

    const item = {
      id: `circuit-sub-${now}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      organizer,
      locationType,
      city: clean(it?.city, 80) || "TBA",
      venue: clean(it?.venue, 200),
      venueMapUrl: cleanUrl(it?.venueMapUrl),
      isLocationTba: Boolean(it?.isLocationTba),
      category: categories.join(", "),
      categories,
      format: clean(it?.format, 60) || "AP",
      startDate: clean(it?.startDate, 20),
      endDate: clean(it?.endDate, 20),
      dates: clean(it?.dates, 80),
      teamFee: clean(it?.teamFee, 60) || "TBA",
      isFeeTba: Boolean(it?.isFeeTba),
      totalSlots,
      isSlotsTba: Boolean(it?.isSlotsTba),
      facebookEventUrl: cleanUrl(it?.facebookEventUrl),
      isFacebookUrlTba: Boolean(it?.isFacebookUrlTba),
      preRegUrl: cleanUrl(it?.preRegUrl),
      isPreRegTba: Boolean(it?.isPreRegTba),
      imageUrl: cleanUrl(it?.imageUrl),
      description: clean(it?.description, 2000),
      status: "Pending Review",
    };

    const snap = readStore();
    const submissions = [item, ...snap.submissions].slice(0, MAX_QUEUE);
    // Submissions do not change published content, so the public version is untouched.
    writeStore({ version: snap.version, data: snap.data, submissions });

    hits.set(ip, [...recent, now]);
    return NextResponse.json({ success: true, id: item.id });
  } catch {
    return NextResponse.json({ success: false, error: "Could not submit." }, { status: 500 });
  }
}
