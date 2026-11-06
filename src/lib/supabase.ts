import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder-bds.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-anon-key";

/**
 * Public client for client-side queries and guest registration submissions.
 * Guarded by Supabase Row Level Security (RLS).
 */
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
