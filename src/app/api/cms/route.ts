import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/serverAuth";
import { PUBLIC_KEYS, readStore, writeStore } from "@/lib/cmsStore";

export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

function isAdmin(req: NextRequest): boolean {
  const token = req.cookies.get("bds_session")?.value;
  return Boolean(token && verifySessionToken(token).valid);
}

/** Public snapshot of site content. Pending submissions are only revealed to admins. */
export async function GET(req: NextRequest) {
  const snap = readStore();
  const canEdit = isAdmin(req);
  return NextResponse.json(
    {
      version: snap.version,
      data: snap.data,
      canEdit,
      submissions: canEdit ? snap.submissions : [],
    },
    { headers: NO_STORE }
  );
}

/** Admin-only: replace the published content. */
export async function PUT(req: NextRequest) {
  if (!isAdmin(req)) {
    return NextResponse.json({ success: false, error: "Session expired. Please log in again." }, { status: 401 });
  }
  try {
    const raw = await req.text();
    if (raw.length > 6 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: "Content is too large." }, { status: 413 });
    }
    const body = JSON.parse(raw);
    const incoming = body?.data;
    if (!incoming || typeof incoming !== "object") {
      return NextResponse.json({ success: false, error: "Invalid payload." }, { status: 400 });
    }

    const prev = readStore();
    const data: Record<string, unknown> = { ...(prev.data || {}) };
    for (const key of PUBLIC_KEYS) {
      if (incoming[key] !== undefined) data[key] = incoming[key];
    }

    // Drop submissions that have been absorbed into the calendar.
    const circuitIds = new Set(
      (Array.isArray(data.circuitTournaments) ? (data.circuitTournaments as { id?: string }[]) : []).map((c) => c.id)
    );
    const submissions = prev.submissions.filter((s) => !circuitIds.has((s as { id?: string }).id));

    const version = Math.max(Date.now(), prev.version + 1);
    writeStore({ version, data, submissions });
    return NextResponse.json({ success: true, version }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ success: false, error: "Could not save content." }, { status: 500 });
  }
}
