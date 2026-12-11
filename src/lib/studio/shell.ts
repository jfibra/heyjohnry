import "server-only";
import type { AdminSession } from "./auth";

export interface ShellBadges {
  unreadNotifications: number;
  newLeads: number;
  dueFollowUps: number;
  openErrors: number;
}

/** Sidebar counters. Each query is a cheap head-count under the admin's RLS. */
export async function getShellBadges(session: AdminSession): Promise<ShellBadges> {
  const { supabase, userId } = session;
  const endOfToday = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  const [notifications, leads, followUps, leadFollowUps, errors] = await Promise.all([
    supabase.from("admin_notifications").select("id", { count: "exact", head: true }).eq("recipient_id", userId).is("read_at", null),
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("follow_ups").select("id", { count: "exact", head: true }).is("completed_at", null).lte("due_at", endOfToday),
    supabase
      .from("leads")
      .select("id", { count: "exact", head: true })
      .not("follow_up_at", "is", null)
      .lte("follow_up_at", endOfToday)
      .not("status", "in", "(won,lost,archived)"),
    supabase.from("application_errors").select("id", { count: "exact", head: true }).is("resolved_at", null),
  ]);
  return {
    unreadNotifications: notifications.count ?? 0,
    newLeads: leads.count ?? 0,
    dueFollowUps: (followUps.count ?? 0) + (leadFollowUps.count ?? 0),
    openErrors: errors.count ?? 0,
  };
}
