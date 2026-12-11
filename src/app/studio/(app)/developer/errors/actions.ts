"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { withAdmin, parse, assertNoDbError } from "@/lib/studio/action";
import { logActivity } from "@/lib/studio/activity";
import type { ActionResult } from "@/lib/studio/form-state";

const id = z.uuid();

/** Mark an error group resolved (or reopen it). A new occurrence reopens it automatically. */
export async function setErrorResolved(errorId: string, resolved: boolean): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(id, errorId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase
        .from("application_errors")
        .update({ resolved_at: resolved ? new Date().toISOString() : null })
        .eq("id", parsed.data)
        .select("id, error_type")
        .maybeSingle<{ id: string; error_type: string }>();
      assertNoDbError(error, "update error");
      if (!data) return { ok: false, error: "That error no longer exists." };
      return {
        ok: true,
        message: resolved ? "Marked as resolved" : "Reopened",
        entityId: data.id,
        summary: `${resolved ? "Resolved" : "Reopened"} ${data.error_type}`,
      };
    },
    { activity: { action: resolved ? "error.resolved" : "error.reopened", entityType: "application_error" } }
  );
}

/** Resolve every open error group. */
export async function resolveAllErrors(): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const { data, error } = await supabase
        .from("application_errors")
        .update({ resolved_at: new Date().toISOString() })
        .is("resolved_at", null)
        .select("id");
      assertNoDbError(error, "resolve errors");
      const n = data?.length ?? 0;
      return { ok: true, message: n ? `${n} error${n === 1 ? "" : "s"} resolved` : "No open errors", summary: `Resolved ${n} open errors` };
    },
    { activity: { action: "error.resolved_all", entityType: "application_error" } }
  );
}

/** Delete an error group. From the detail page, return to the list afterwards. */
export async function deleteErrorGroup(errorId: string, returnToList = false): Promise<ActionResult> {
  return withAdmin(
    async (session) => {
      const parsed = parse(id, errorId);
      if (!parsed.ok) return parsed;
      const { data, error } = await session.supabase
        .from("application_errors")
        .delete()
        .eq("id", parsed.data)
        .select("id, error_type")
        .maybeSingle<{ id: string; error_type: string }>();
      assertNoDbError(error, "delete error");
      if (!data) return { ok: false, error: "That error no longer exists." };
      if (returnToList) {
        await logActivity(session, { action: "error.deleted", entityType: "application_error", entityId: data.id, summary: `Deleted ${data.error_type}` });
        redirect("/studio/developer/errors?m=deleted");
      }
      return { ok: true, message: "Error deleted", entityId: data.id, summary: `Deleted ${data.error_type}` };
    },
    { activity: { action: "error.deleted", entityType: "application_error" } }
  );
}

/** Delete all resolved error groups. */
export async function deleteResolvedErrors(): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const { data, error } = await supabase.from("application_errors").delete().not("resolved_at", "is", null).select("id");
      assertNoDbError(error, "delete resolved errors");
      const n = data?.length ?? 0;
      return { ok: true, message: n ? `${n} resolved error${n === 1 ? "" : "s"} deleted` : "Nothing to delete", summary: `Deleted ${n} resolved errors` };
    },
    { activity: { action: "error.deleted_resolved", entityType: "application_error" } }
  );
}
