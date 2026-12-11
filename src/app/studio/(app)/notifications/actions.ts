"use server";

import { z } from "zod";
import { withAdmin, parse, assertNoDbError } from "@/lib/studio/action";
import { NOTIFICATION_TYPES } from "@/lib/studio/types";
import type { ActionResult, FormState } from "@/lib/studio/form-state";

const id = z.uuid();

export async function markNotificationRead(notificationId: string, read = true): Promise<ActionResult> {
  return withAdmin(async ({ supabase, userId }) => {
    const parsed = parse(id, notificationId);
    if (!parsed.ok) return parsed;
    const { error } = await supabase
      .from("admin_notifications")
      .update({ read_at: read ? new Date().toISOString() : null })
      .eq("id", parsed.data)
      .eq("recipient_id", userId);
    assertNoDbError(error, "update notification");
    return { ok: true };
  });
}

export async function markAllNotificationsRead(): Promise<ActionResult> {
  return withAdmin(async ({ supabase, userId }) => {
    const { error } = await supabase
      .from("admin_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("recipient_id", userId)
      .is("read_at", null);
    assertNoDbError(error, "mark all read");
    return { ok: true, message: "All notifications marked as read" };
  });
}

export async function deleteReadNotifications(): Promise<ActionResult> {
  return withAdmin(async ({ supabase, userId }) => {
    const { error } = await supabase.from("admin_notifications").delete().eq("recipient_id", userId).not("read_at", "is", null);
    assertNoDbError(error, "clear notifications");
    return { ok: true, message: "Read notifications cleared" };
  });
}

/** Per-admin opt-outs, stored in admin_profiles.preferences.notifications. */
export async function saveNotificationPreferences(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId, profile }) => {
      const enabled = new Set(formData.getAll("types").map(String));
      const notifications = Object.fromEntries(Object.keys(NOTIFICATION_TYPES).map((type) => [type, enabled.has(type)]));
      const { error } = await supabase
        .from("admin_profiles")
        .update({ preferences: { ...(profile.preferences ?? {}), notifications } })
        .eq("user_id", userId);
      assertNoDbError(error, "save preferences");
      return { ok: true, message: "Notification preferences saved" };
    },
    { activity: { action: "notifications.preferences_updated", entityType: "admin", summary: "Updated notification preferences" } }
  );
}
