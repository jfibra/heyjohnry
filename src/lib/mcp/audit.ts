import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { AuditLogger } from "./server";

/**
 * Writes connector tool calls to Studio's audit log (admin_activity_logs,
 * shown under Developer -> Activity), as the administrator who connected the
 * app. The service-role client is needed because there is no Studio session.
 */
export function createAuditLogger(db: SupabaseClient = getSupabaseAdmin()): AuditLogger {
  return async (ctx, entry) => {
    const { error } = await db.from("admin_activity_logs").insert({
      actor_id: ctx.userId,
      actor_email: ctx.email,
      action: entry.action.slice(0, 80),
      entity_type: entry.entityType ?? null,
      entity_id: entry.entityId ?? null,
      summary: entry.summary.slice(0, 500),
      metadata: { ...entry.metadata, ok: entry.ok, via: "mcp" },
    });
    if (error) throw new Error(`activity log failed: ${error.message}`);
  };
}
