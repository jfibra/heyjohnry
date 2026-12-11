import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL, isSupabaseConfigured } from "./env";

let publicClient: SupabaseClient | null = null;

/**
 * Cookie-less client using the publishable key. Sees only what the public
 * RLS policies allow (published content, public settings). Safe to use inside
 * cached functions because it never touches request data.
 */
export function getSupabasePublic(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  publicClient ??= createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return publicClient;
}
