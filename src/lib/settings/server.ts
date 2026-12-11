import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { SETTINGS_DEFAULTS, withDefaults } from "@/lib/content/defaults";
import type { SettingsKey, SettingsMap } from "@/lib/studio/types";

/**
 * Reads a setting (public or private) on the server. Uses the given client
 * (an admin's session client in Studio) or the service-role client for
 * server-side pipelines such as lead intake and cron jobs. Falls back to the
 * defaults when the row is missing or the database is unreachable.
 */
export async function readSetting<K extends SettingsKey>(
  key: K,
  client?: SupabaseClient
): Promise<SettingsMap[K]> {
  try {
    const supabase = client ?? (hasSupabaseAdmin() ? getSupabaseAdmin() : null);
    if (!supabase) return SETTINGS_DEFAULTS[key];
    const { data, error } = await supabase.from("site_settings").select("value").eq("key", key).maybeSingle();
    if (error) throw error;
    return withDefaults(key, data?.value);
  } catch (err) {
    console.warn(`[settings] ${key} unavailable:`, err instanceof Error ? err.message : err);
    return SETTINGS_DEFAULTS[key];
  }
}
