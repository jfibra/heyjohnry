import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import type { AdminProfile } from "./types";

export interface AdminSession {
  userId: string;
  email: string;
  profile: AdminProfile;
  /** Session-bound client: every query runs as this admin under RLS. */
  supabase: SupabaseClient;
}

/**
 * Resolves the signed-in Studio administrator for this request.
 * Authorization comes from public.admin_profiles (is_active) — never from
 * client-provided role claims. Memoised per request.
 */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (error || typeof userId !== "string") return null;

  const { data: profile } = await supabase
    .from("admin_profiles")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle<AdminProfile>();

  if (!profile || !profile.is_active) return null;

  return {
    userId,
    email: profile.email || (typeof data?.claims?.email === "string" ? data.claims.email : ""),
    profile,
    supabase,
  };
});

/** For pages and layouts: redirect to the login screen when not an admin. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/studio/login");
  return session;
}

/** For owner-only screens (administrator management). */
export async function requireOwner(): Promise<AdminSession> {
  const session = await requireAdmin();
  if (session.profile.role !== "owner") redirect("/studio?denied=owner");
  return session;
}

/** Only allow redirects back into the Studio after login. */
export function safeStudioPath(next: unknown): string {
  if (typeof next !== "string") return "/studio";
  if (!next.startsWith("/studio") || next.startsWith("//") || next.includes("\\")) return "/studio";
  if (next.startsWith("/studio/login") || next.startsWith("/studio/forgot-password")) return "/studio";
  return next;
}
