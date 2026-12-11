"use server";

import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/studio/auth";
import { logActivity } from "@/lib/studio/activity";

/** Sign out of this browser. */
export async function signOutAction() {
  const session = await getAdminSession();
  if (session) await logActivity(session, { action: "auth.sign_out", entityType: "admin", entityId: session.userId, summary: "Signed out" });
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/studio/login?m=signed_out");
}

/** Revoke every session for this account (all devices). */
export async function signOutEverywhereAction() {
  const session = await getAdminSession();
  if (session) await logActivity(session, { action: "auth.sign_out_all", entityType: "admin", entityId: session.userId, summary: "Signed out of all sessions" });
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/studio/login?m=signed_out");
}
