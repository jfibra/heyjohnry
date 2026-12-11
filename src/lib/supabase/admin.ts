import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./env";

let adminClient: SupabaseClient | null = null;

/**
 * Service-role client. Bypasses RLS — use only in narrowly scoped server code
 * (analytics ingestion, public lead intake, admin provisioning, cron jobs),
 * always after validating input. Never import this from client components.
 */
export function getSupabaseAdmin(): SupabaseClient {
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !secret) {
    throw new Error("Supabase service credentials are not configured.");
  }
  adminClient ??= createClient(SUPABASE_URL, secret, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  return adminClient;
}

export function hasSupabaseAdmin(): boolean {
  return Boolean(SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
}
