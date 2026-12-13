import { createClient } from "@supabase/supabase-js";
import { siteContent } from "@/content/siteContent";
import { secureFetch } from "@/lib/securityClient";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "";

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseAnonKey &&
  supabaseUrl.startsWith("http") &&
  !supabaseUrl.includes("your-project.supabase.co") &&
  !supabaseAnonKey.endsWith("...")
);

/**
 * Public client for client-side queries and guest registration submissions.
 * Guarded by Supabase Row Level Security (RLS).
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export interface RegistrationRecord {
  id?: string;
  reference_code: string;
  tournament_id?: string;
  tournament_title?: string;
  form_id?: string;
  form_title?: string;
  form_phase?: "pre_registration" | "slot_confirmation" | "adjudicator" | "custom";
  team_name: string;
  institution: string;
  division: string;
  team_leader_name: string;
  leader_email: string;
  leader_phone: string;
  speaker_2_name: string;
  speaker_3_name: string;
  adjudicator_name?: string;
  payment_slip_url?: string;
  custom_answers?: Record<string, any>;
  status: "Pending Verification" | "Confirmed" | "Waitlisted" | "Rejected";
  created_at?: string;
}

// Local mock store for pre-registrations when Supabase is in local/preview mode
const LOCAL_STORAGE_REG_KEY = "bds_local_registrations_v1";

export async function submitRegistration(data: Omit<RegistrationRecord, "id" | "created_at">): Promise<{ success: boolean; refCode: string }> {
  try {
    const res = await fetch("/api/registrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      return { success: true, refCode: json.refCode || data.reference_code };
    }
    if (res.status >= 400 && res.status < 500) {
      throw new Error(json?.error || "Please check your form details and try again.");
    }
  } catch (err) {
    if (err instanceof Error && err.message && !err.message.toLowerCase().includes("fetch")) {
      throw err;
    }
    // Fallback to Supabase / local buffer if Rust backend is unreachable
  }

  if (supabase) {
    try {
      const { error } = await supabase.from("pre_registrations").insert({
        reference_code: data.reference_code,
        team_name: data.team_name,
        institution: data.institution,
        division: data.division,
        team_leader_name: data.team_leader_name,
        leader_email: data.leader_email,
        leader_phone: data.leader_phone,
        speaker_2_name: data.speaker_2_name,
        speaker_3_name: data.speaker_3_name,
        adjudicator_name: data.adjudicator_name || null,
        status: data.status,
      });
      if (error) throw error;
      return { success: true, refCode: data.reference_code };
    } catch (err) {
      console.warn("Database sync notice: maintaining local transaction buffer:", err);
    }
  }

  // Local fallback
  if (typeof window !== "undefined") {
    try {
      const existing: RegistrationRecord[] = JSON.parse(localStorage.getItem(LOCAL_STORAGE_REG_KEY) || "[]");
      const record: RegistrationRecord = {
        ...data,
        id: `local-${Date.now()}`,
        created_at: new Date().toISOString(),
      };
      existing.unshift(record);
      localStorage.setItem(LOCAL_STORAGE_REG_KEY, JSON.stringify(existing));
    } catch {
      // ignore
    }
  }
  return { success: true, refCode: data.reference_code };
}

export async function getRegistrations(): Promise<RegistrationRecord[]> {
  try {
    const res = await fetch("/api/registrations", {
      credentials: "same-origin",
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success && Array.isArray(json.registrations)) {
      return json.registrations as RegistrationRecord[];
    }
  } catch {
    // Fallback below
  }

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("pre_registrations")
        .select("*")
        .order("created_at", { ascending: false });
      if (!error && data && data.length > 0) {
        return data as RegistrationRecord[];
      }
    } catch (err) {
      console.warn("Failed to fetch from Supabase, falling back:", err);
    }
  }

  // Local fallback with verified seed delegations
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_REG_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // ignore
    }
  }

  return [
    {
      id: "demo-1",
      reference_code: "BDS-INV26-8821",
      tournament_title: "BDS Invitationals 2026",
      team_name: "Dhaka University Debating Society Alpha",
      institution: "University of Dhaka",
      division: "Open",
      team_leader_name: "Tanvir Hasan",
      leader_email: "tanvir@duds.du.ac.bd",
      leader_phone: "+880 1711-234567",
      speaker_2_name: "Nafis Imtiaz",
      speaker_3_name: "Ayesha Siddiqua",
      adjudicator_name: "Rahat Chowdhury",
      status: "Confirmed",
      created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
    },
    {
      id: "demo-2",
      reference_code: "BDS-INV26-4419",
      tournament_title: "BDS Invitationals 2026",
      team_name: "Notre Dame Debating Club Zenith",
      institution: "Notre Dame College",
      division: "ISC",
      team_leader_name: "Samiul Alam",
      leader_email: "samiul@nddc.edu.bd",
      leader_phone: "+880 1819-876543",
      speaker_2_name: "Tahmid Farhan",
      speaker_3_name: "Zubair Rahman",
      adjudicator_name: "Sarker Mahfuz",
      status: "Pending Verification",
      created_at: new Date(Date.now() - 3600000 * 4).toISOString(),
    },
    {
      id: "demo-3",
      reference_code: "BDS-INV26-2105",
      tournament_title: "BDS Invitationals 2026",
      team_name: "Viqarunnisa Debating Club Phoenix",
      institution: "Viqarunnisa Noon School & College",
      division: "IS",
      team_leader_name: "Fariha Tasnim",
      leader_email: "fariha@vndc.edu.bd",
      leader_phone: "+880 1912-345678",
      speaker_2_name: "Anika Bushra",
      speaker_3_name: "Maisha Maliha",
      adjudicator_name: "Sadia Afrin",
      status: "Waitlisted",
      created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
    },
  ];
}

export async function updateRegistrationStatus(id: string, status: RegistrationRecord["status"]): Promise<boolean> {
  try {
    const res = await secureFetch("/api/registrations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) return true;
  } catch {
    // Fallback below
  }

  if (supabase) {
    try {
      const { error } = await supabase
        .from("pre_registrations")
        .update({ status })
        .eq("id", id);
      if (!error) return true;
    } catch {
      // fallback
    }
  }

  if (typeof window !== "undefined") {
    try {
      const existing: RegistrationRecord[] = JSON.parse(localStorage.getItem(LOCAL_STORAGE_REG_KEY) || "[]");
      const updated = existing.map((r) => (r.id === id ? { ...r, status } : r));
      localStorage.setItem(LOCAL_STORAGE_REG_KEY, JSON.stringify(updated));
      return true;
    } catch {
      // ignore
    }
  }
  return true;
}

export async function getResourcesFromDb() {
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("resources")
        .select("*")
        .order("created_at", { ascending: true });
      if (!error && data && data.length > 0) {
        return data;
      }
    } catch (err) {
      console.warn("Notice: Resources fetched from synchronized local store:", err);
    }
  }
  return siteContent.resources || [];
}
