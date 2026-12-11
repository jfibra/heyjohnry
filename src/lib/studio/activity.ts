import "server-only";
import type { AdminSession } from "./auth";

export interface ActivityEntry {
  action: string;
  entityType?: string;
  entityId?: string;
  summary?: string;
  metadata?: Record<string, unknown>;
}

/** Append to admin_activity_logs (RLS: admins may only log as themselves). */
export async function logActivity(session: AdminSession, entry: ActivityEntry): Promise<void> {
  const { error } = await session.supabase.from("admin_activity_logs").insert({
    actor_id: session.userId,
    actor_email: session.email,
    action: entry.action.slice(0, 80),
    entity_type: entry.entityType ?? null,
    entity_id: entry.entityId ?? null,
    summary: entry.summary?.slice(0, 500) ?? null,
    metadata: entry.metadata ?? {},
  });
  if (error) console.warn("activity log failed:", error.message);
}
