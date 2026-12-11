import { createBrowserClient } from "@supabase/ssr";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

/**
 * Browser client for client components that need the user's session
 * (e.g. future realtime subscriptions). Uses only the publishable key; all
 * access is governed by RLS. Studio mutations go through server actions.
 */
export function createSupabaseBrowserClient() {
  return createBrowserClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
}
