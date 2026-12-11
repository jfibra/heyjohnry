"use server";

import { z } from "zod";
import { withAdmin, parse, assertNoDbError, formToObject, ActionError } from "@/lib/studio/action";
import { fromLocalDateTime } from "@/lib/studio/date-range";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import type { AdminSession } from "@/lib/studio/auth";

const id = z.uuid();
/** "" or absent = not linked */
const optionalLink = z
  .union([z.literal(""), id])
  .optional()
  .transform((v) => (v ? v : null));
const LINK_FIELDS = ["client_id", "opportunity_id", "project_id"] as const;

const followUpSchema = z.object({
  title: z.string({ error: "Give the follow-up a title." }).trim().min(1, "Give the follow-up a title.").max(200, "Keep the title under 200 characters."),
  notes: z
    .string()
    .trim()
    .max(5000, "Keep notes under 5,000 characters.")
    .optional()
    .transform((v) => (v ? v : null)),
  due_at: z
    .string({ error: "Choose when this is due." })
    .transform((v, ctx) => {
      const iso = fromLocalDateTime(v);
      if (!iso) {
        ctx.addIssue({ code: "custom", message: "Choose when this is due." });
        return z.NEVER;
      }
      return iso;
    }),
  priority: z.enum(["low", "normal", "high"], { error: "Choose a priority." }).optional().default("normal"),
  /** "" = not linked to a lead */
  lead_id: optionalLink,
  client_id: optionalLink,
  opportunity_id: optionalLink,
  project_id: optionalLink,
});

/** Confirms a lead exists (RLS-scoped) before linking to it. */
async function assertLead(supabase: AdminSession["supabase"], leadId: string) {
  const { data, error } = await supabase.from("leads").select("id").eq("id", leadId).maybeSingle();
  assertNoDbError(error, "load lead");
  if (!data) throw new ActionError("The selected lead no longer exists.");
}

export async function createFollowUp(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(followUpSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { lead_id, ...fields } = parsed.data;
      if (lead_id) await assertLead(supabase, lead_id);

      const { data, error } = await supabase
        .from("follow_ups")
        .insert({ ...fields, lead_id, created_by: userId })
        .select("id")
        .single();
      assertNoDbError(error, "create follow-up");
      if (!data) throw new ActionError("The follow-up could not be saved.");

      if (lead_id) {
        // No trigger covers follow-up tasks, so the lead timeline entry is written here.
        const { error: timelineError } = await supabase
          .from("lead_activities")
          .insert({ lead_id, actor_id: userId, type: "follow_up_created", detail: { title: fields.title, follow_up_id: data.id, due_at: fields.due_at } });
        if (timelineError) console.warn("lead timeline entry failed:", timelineError.message);
      }
      return { ok: true, message: "Follow-up added", entityId: String(data.id), summary: `Added follow-up: ${fields.title}` };
    },
    { activity: { action: "follow_up.created", entityType: "follow_up" } }
  );
}

export async function updateFollowUp(followUpId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsedId = parse(id, followUpId);
      if (!parsedId.ok) return parsedId;
      const parsed = parse(followUpSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { lead_id, ...fields } = parsed.data;

      // Links are only changed when the form offers them, so editing a
      // follow-up never drops its client / opportunity / project / lead link.
      const patch: Record<string, unknown> = { ...fields };
      for (const key of LINK_FIELDS) if (!formData.has(key)) delete patch[key];
      if (formData.has("lead_id")) {
        if (lead_id) await assertLead(supabase, lead_id);
        patch.lead_id = lead_id;
      }

      const { data, error } = await supabase.from("follow_ups").update(patch).eq("id", parsedId.data).select("id");
      assertNoDbError(error, "update follow-up");
      if (!data?.length) return { ok: false, error: "That follow-up no longer exists." };
      return { ok: true, message: "Follow-up updated", entityId: parsedId.data, summary: `Updated follow-up: ${fields.title}` };
    },
    { activity: { action: "follow_up.updated", entityType: "follow_up" } }
  );
}

export async function completeFollowUp(followUpId: string, completed: boolean): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsedId = parse(id, followUpId);
      if (!parsedId.ok) return parsedId;
      const { data, error } = await supabase
        .from("follow_ups")
        .update({ completed_at: completed ? new Date().toISOString() : null })
        .eq("id", parsedId.data)
        .select("id, title");
      assertNoDbError(error, "update follow-up");
      const row = (data ?? [])[0] as { title?: string } | undefined;
      if (!row) return { ok: false, error: "That follow-up no longer exists." };
      return {
        ok: true,
        message: completed ? "Marked as done" : "Follow-up reopened",
        entityId: parsedId.data,
        summary: `${completed ? "Completed" : "Reopened"} follow-up: ${row.title ?? ""}`,
      };
    },
    { activity: { action: completed ? "follow_up.completed" : "follow_up.reopened", entityType: "follow_up" } }
  );
}

export async function removeFollowUp(followUpId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsedId = parse(id, followUpId);
      if (!parsedId.ok) return parsedId;
      const { data, error } = await supabase.from("follow_ups").delete().eq("id", parsedId.data).select("id, title");
      assertNoDbError(error, "delete follow-up");
      const row = (data ?? [])[0] as { title?: string } | undefined;
      if (!row) return { ok: false, error: "That follow-up no longer exists." };
      return { ok: true, message: "Follow-up deleted", entityId: parsedId.data, summary: `Deleted follow-up: ${row.title ?? ""}` };
    },
    { activity: { action: "follow_up.deleted", entityType: "follow_up" } }
  );
}
