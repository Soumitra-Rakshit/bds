import { siteContent } from "@/content/siteContent";
import { secureFetch } from "@/lib/securityClient";

/**
 * Direct client-side Supabase access is disabled; all live data flows through
 * the server-side Rust backend guarded by session auth, CSRF, and RLS.
 */
export const isSupabaseConfigured = false;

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

export async function submitRegistration(data: Omit<RegistrationRecord, "id" | "created_at">): Promise<{ success: boolean; refCode: string }> {
  let res: Response;
  try {
    res = await fetch("/api/registrations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
  } catch {
    throw new Error("Unable to submit registration right now. Please check your connection and try again.");
  }

  const json = await res.json().catch(() => null);
  if (res.ok && json?.success) {
    return { success: true, refCode: json.refCode || data.reference_code };
  }
  throw new Error(json?.error || "Unable to submit registration right now. Please try again.");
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
    // Return empty list if request fails
  }
  return [];
}

export async function updateRegistrationStatus(id: string, status: RegistrationRecord["status"]): Promise<boolean> {
  try {
    const res = await secureFetch("/api/registrations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getResourcesFromDb() {
  return siteContent.resources || [];
}
