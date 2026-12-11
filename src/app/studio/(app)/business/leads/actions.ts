"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { withAdmin, parse, assertNoDbError, formToObject, ActionError } from "@/lib/studio/action";
import { logActivity } from "@/lib/studio/activity";
import type { AdminSession } from "@/lib/studio/auth";
import { appOrigin } from "@/lib/studio/origin";
import { fromLocalDateTime } from "@/lib/studio/date-range";
import { LEAD_SOURCES, LEAD_STATUSES, type Lead, type LeadStatus } from "@/lib/studio/types";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { readSetting } from "@/lib/settings/server";
import { isMailConfigured, sendContactNotification } from "@/lib/mail";
import { reportError } from "@/lib/monitoring/errors";
import { siteConfig } from "@/data/siteConfig";
import { leadStatusLabel, safeHttpUrl } from "@/components/studio/leads/labels";

/* -------------------------------------------------------------------------- */
/* Field schemas                                                              */
/* -------------------------------------------------------------------------- */
const id = z.uuid();

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : null));

const amount = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v.replace(/[,\s]/g, ""));
    if (!Number.isFinite(n) || n < 0 || n >= 1e10) {
      ctx.addIssue({ code: "custom", message: "Enter a positive amount." });
      return z.NEVER;
    }
    return Math.round(n * 100) / 100;
  });

const currency = z
  .string()
  .optional()
  .transform((v) => (v ?? "").trim().toUpperCase() || "USD")
  .pipe(z.string().regex(/^[A-Z]{3}$/, "Use a 3-letter currency code such as USD."));

const localDateTime = z
  .string()
  .optional()
  .transform((v, ctx) => {
    if (!v || !v.trim()) return null;
    const iso = fromLocalDateTime(v);
    if (!iso) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date and time." });
      return z.NEVER;
    }
    return iso;
  });

const referenceUrl = z
  .string()
  .trim()
  .max(500, "Keep the link under 500 characters.")
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const safe = safeHttpUrl(/^https?:\/\//i.test(v) ? v : `https://${v}`);
    if (!safe) {
      ctx.addIssue({ code: "custom", message: "Enter a valid http(s) link." });
      return z.NEVER;
    }
    return safe;
  });

const leadFields = z.object({
  full_name: z.string({ error: "Name is required." }).trim().min(1, "Name is required.").max(160, "Name is too long."),
  email: z.string({ error: "Email is required." }).trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(254)),
  phone: text(40),
  company: text(160),
  project_type: text(80),
  description: z
    .string()
    .trim()
    .max(10000, "Keep the message under 10,000 characters.")
    .optional()
    .transform((v) => v ?? ""),
  budget_range: text(80),
  budget_amount: amount,
  currency,
  timeline: text(80),
  reference_url: referenceUrl,
  source: z.enum(LEAD_SOURCES, { error: "Choose a source." }),
});

const createSchema = leadFields.extend({
  source: z.enum(["manual", "referral", "email", "social", "other"], { error: "Choose a source." }),
  status: z.enum(LEAD_STATUSES).optional().default("new"),
  follow_up_at: localDateTime,
});

const statusSchema = z.enum(LEAD_STATUSES, { error: "Unknown status." });

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */
type Supabase = AdminSession["supabase"];

async function loadLead<K extends keyof Lead>(supabase: Supabase, leadId: string, columns: K[]): Promise<Pick<Lead, K>> {
  const { data, error } = await supabase.from("leads").select(columns.join(", ")).eq("id", leadId).maybeSingle<Pick<Lead, K>>();
  assertNoDbError(error, "load lead");
  if (!data) throw new ActionError("This lead no longer exists.");
  return data;
}

/** Manual timeline entries for events the database triggers do not record. */
async function addTimelineEntry(supabase: Supabase, leadId: string, actorId: string, type: string, detail: Record<string, unknown> = {}) {
  const { error } = await supabase.from("lead_activities").insert({ lead_id: leadId, actor_id: actorId, type, detail });
  if (error) console.warn("lead timeline entry failed:", error.message);
}

/** Status patch with the bookkeeping columns that go with it. */
function statusPatch(from: LeadStatus, to: LeadStatus): Record<string, unknown> {
  const now = new Date().toISOString();
  const patch: Record<string, unknown> = { status: to };
  if (to === "contacted") patch.last_contacted_at = now;
  if (to === "archived") patch.archived_at = now;
  else if (from === "archived") patch.archived_at = null;
  return patch;
}

/* -------------------------------------------------------------------------- */
/* Create / edit                                                              */
/* -------------------------------------------------------------------------- */
export async function createLead(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(async (session) => {
    const parsed = parse(createSchema, formToObject(formData));
    if (!parsed.ok) return parsed;
    const { status, follow_up_at, ...fields } = parsed.data;
    const now = new Date().toISOString();
    const { data, error } = await session.supabase
      .from("leads")
      .insert({
        ...fields,
        status,
        is_priority: formData.get("is_priority") === "on",
        follow_up_at,
        notification_status: "skipped",
        last_contacted_at: status === "contacted" ? now : null,
        archived_at: status === "archived" ? now : null,
      })
      .select("id")
      .single();
    assertNoDbError(error, "create lead");
    if (!data) throw new ActionError("The lead could not be saved.");
    const leadId = String(data.id);
    // redirect() ends the action, so the activity entry is written here.
    await logActivity(session, { action: "lead.created", entityType: "lead", entityId: leadId, summary: `Added lead ${fields.full_name}` });
    redirect(`/studio/business/leads/${leadId}`);
  });
}

const TRACKED_FIELDS = ["full_name", "email", "phone", "company", "project_type", "description", "timeline", "reference_url", "source", "currency"] as const;

export async function updateLead(leadId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsedId = parse(id, leadId);
      if (!parsedId.ok) return parsedId;
      const parsed = parse(leadFields, formToObject(formData));
      if (!parsed.ok) return parsed;

      const current = await loadLead(supabase, parsedId.data, [...TRACKED_FIELDS]);
      const { error } = await supabase.from("leads").update(parsed.data).eq("id", parsedId.data);
      assertNoDbError(error, "update lead");

      // Budget changes are recorded by the database trigger; log the rest.
      const changed = TRACKED_FIELDS.filter((key) => (current[key] ?? null) !== (parsed.data[key] ?? null));
      if (changed.length) await addTimelineEntry(supabase, parsedId.data, userId, "details_updated", { fields: changed });

      return { ok: true, message: "Lead updated", entityId: parsedId.data, summary: `Edited lead ${parsed.data.full_name}` };
    },
    { activity: { action: "lead.updated", entityType: "lead" } }
  );
}

/* -------------------------------------------------------------------------- */
/* Pipeline                                                                   */
/* -------------------------------------------------------------------------- */
/** Used by the status select and the board (drag and drop). */
export async function setLeadStatus(leadId: string, status: string): Promise<ActionResult> {
  return withAdmin(async (session) => {
    const { supabase } = session;
    const parsedId = parse(id, leadId);
    if (!parsedId.ok) return parsedId;
    const parsed = parse(statusSchema, status);
    if (!parsed.ok) return parsed;

    const current = await loadLead(supabase, parsedId.data, ["status", "full_name"]);
    if (current.status === parsed.data) return { ok: true };
    const { error } = await supabase.from("leads").update(statusPatch(current.status, parsed.data)).eq("id", parsedId.data);
    assertNoDbError(error, "update status");
    // Logged here (not via withAdmin) so no-op moves leave no entry.
    await logActivity(session, {
      action: "lead.status_changed",
      entityType: "lead",
      entityId: parsedId.data,
      summary: `${current.full_name}: ${leadStatusLabel(current.status)} → ${leadStatusLabel(parsed.data)}`,
    });
    return { ok: true, message: `Moved to ${leadStatusLabel(parsed.data)}` };
  });
}

export async function toggleLeadPriority(leadId: string, priority: boolean): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsedId = parse(id, leadId);
    if (!parsedId.ok) return parsedId;
    const { error } = await supabase.from("leads").update({ is_priority: priority === true }).eq("id", parsedId.data);
    assertNoDbError(error, "update priority");
    return { ok: true, message: priority ? "Marked as priority" : "Priority removed" };
  });
}

export async function setLeadFollowUp(leadId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(async ({ supabase }) => {
    const parsedId = parse(id, leadId);
    if (!parsedId.ok) return parsedId;
    const parsed = parse(z.object({ follow_up_at: localDateTime }), formToObject(formData));
    if (!parsed.ok) return parsed;
    const { error } = await supabase.from("leads").update({ follow_up_at: parsed.data.follow_up_at }).eq("id", parsedId.data);
    assertNoDbError(error, "set follow-up");
    return { ok: true, message: parsed.data.follow_up_at ? "Follow-up date saved" : "Follow-up date cleared" };
  });
}

/** Clears a lead's follow-up date (also "Mark done" on the follow-ups screen). */
export async function clearLeadFollowUp(leadId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsedId = parse(id, leadId);
    if (!parsedId.ok) return parsedId;
    const { error } = await supabase.from("leads").update({ follow_up_at: null }).eq("id", parsedId.data);
    assertNoDbError(error, "clear follow-up");
    return { ok: true, message: "Follow-up cleared" };
  });
}

export async function updateLeadBudget(leadId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(async ({ supabase }) => {
    const parsedId = parse(id, leadId);
    if (!parsedId.ok) return parsedId;
    const parsed = parse(z.object({ budget_amount: amount, currency }), formToObject(formData));
    if (!parsed.ok) return parsed;
    const { error } = await supabase.from("leads").update(parsed.data).eq("id", parsedId.data);
    assertNoDbError(error, "update budget");
    return { ok: true, message: "Budget saved" };
  });
}

/** Records that the lead was contacted; a new lead moves to "contacted". */
export async function logLeadContact(leadId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsedId = parse(id, leadId);
      if (!parsedId.ok) return parsedId;
      const current = await loadLead(supabase, parsedId.data, ["status", "full_name"]);
      const patch: Record<string, unknown> = { last_contacted_at: new Date().toISOString() };
      if (current.status === "new") patch.status = "contacted";
      const { error } = await supabase.from("leads").update(patch).eq("id", parsedId.data);
      assertNoDbError(error, "log contact");
      await addTimelineEntry(supabase, parsedId.data, userId, "contacted");
      return { ok: true, message: "Contact logged", entityId: parsedId.data, summary: `Logged contact with ${current.full_name}` };
    },
    { activity: { action: "lead.contacted", entityType: "lead" } }
  );
}

export async function archiveLead(leadId: string, archive: boolean): Promise<ActionResult> {
  return withAdmin(
    async (session) => {
      const { supabase } = session;
      const parsedId = parse(id, leadId);
      if (!parsedId.ok) return parsedId;
      const current = await loadLead(supabase, parsedId.data, ["status", "full_name"]);

      let next: LeadStatus = "archived";
      if (!archive) {
        if (current.status !== "archived") return { ok: true };
        // Restore the status the lead had before it was archived.
        const { data } = await supabase
          .from("lead_activities")
          .select("detail")
          .eq("lead_id", parsedId.data)
          .eq("type", "status_changed")
          .eq("detail->>to", "archived")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle<{ detail: { from?: string } }>();
        const previous = statusSchema.safeParse(data?.detail?.from);
        next = previous.success && previous.data !== "archived" ? previous.data : "new";
      } else if (current.status === "archived") {
        return { ok: true };
      }

      const { error } = await supabase.from("leads").update(statusPatch(current.status, next)).eq("id", parsedId.data);
      assertNoDbError(error, archive ? "archive lead" : "restore lead");
      await logActivity(session, {
        action: archive ? "lead.archived" : "lead.restored",
        entityType: "lead",
        entityId: parsedId.data,
        summary: `${archive ? "Archived" : "Restored"} lead ${current.full_name}`,
      });
      return { ok: true, message: archive ? "Lead archived" : `Lead restored as ${leadStatusLabel(next)}` };
    }
  );
}

export async function deleteLead(leadId: string): Promise<ActionResult> {
  return withAdmin(
    async (session) => {
      const parsedId = parse(id, leadId);
      if (!parsedId.ok) return parsedId;
      const { data, error } = await session.supabase.from("leads").delete().eq("id", parsedId.data).select("id, full_name");
      assertNoDbError(error, "delete lead");
      const deleted = (data ?? [])[0] as { full_name?: string } | undefined;
      if (!deleted) return { ok: false, error: "This lead no longer exists." };
      await logActivity(session, { action: "lead.deleted", entityType: "lead", entityId: parsedId.data, summary: `Deleted lead ${deleted.full_name ?? ""}`.trim() });
      redirect("/studio/business/leads");
    },
    { owner: true }
  );
}

/* -------------------------------------------------------------------------- */
/* Notes                                                                      */
/* -------------------------------------------------------------------------- */
export async function addLeadNote(leadId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(async ({ supabase, userId }) => {
    const parsedId = parse(id, leadId);
    if (!parsedId.ok) return parsedId;
    const parsed = parse(
      z.object({ body: z.string({ error: "Write a note first." }).trim().min(1, "Write a note first.").max(10000, "Notes are limited to 10,000 characters.") }),
      formToObject(formData)
    );
    if (!parsed.ok) return parsed;
    // The timeline entry is written by the lead_notes trigger.
    const { error } = await supabase.from("lead_notes").insert({ lead_id: parsedId.data, author_id: userId, body: parsed.data.body });
    assertNoDbError(error, "add note");
    return { ok: true, message: "Note added" };
  });
}

export async function deleteLeadNote(noteId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase, userId }) => {
    const parsedId = parse(id, noteId);
    if (!parsedId.ok) return parsedId;
    const { data, error } = await supabase.from("lead_notes").delete().eq("id", parsedId.data).eq("author_id", userId).select("id, lead_id");
    assertNoDbError(error, "delete note");
    const deleted = (data ?? [])[0] as { lead_id?: string } | undefined;
    if (!deleted?.lead_id) return { ok: false, error: "You can only delete your own notes." };
    await addTimelineEntry(supabase, deleted.lead_id, userId, "note_deleted");
    return { ok: true, message: "Note deleted" };
  });
}

/* -------------------------------------------------------------------------- */
/* Conversion                                                                 */
/* -------------------------------------------------------------------------- */
const convertSchema = z
  .object({
    client_status: z.enum(["prospect", "active"]).optional().default("active"),
    mark_won: z.literal("on").optional(),
    create_opportunity: z.literal("on").optional(),
    opportunity_title: z.string().trim().max(200, "Keep the title under 200 characters.").optional(),
    estimated_value: amount,
  })
  .refine((v) => !v.create_opportunity || !!v.opportunity_title, { message: "Give the opportunity a title.", path: ["opportunity_title"] });

export async function convertLeadToClient(leadId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsedId = parse(id, leadId);
      if (!parsedId.ok) return parsedId;
      const parsed = parse(convertSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const opts = parsed.data;

      const lead = await loadLead(supabase, parsedId.data, ["full_name", "email", "phone", "company", "client_id", "currency", "description", "budget_amount"]);
      if (lead.client_id) return { ok: false, error: "This lead is already linked to a client." };

      const { data: client, error: clientError } = await supabase
        .from("clients")
        .insert({
          name: lead.full_name,
          email: lead.email,
          phone: lead.phone,
          company: lead.company,
          status: opts.client_status,
          source_lead_id: parsedId.data,
        })
        .select("id")
        .single();
      assertNoDbError(clientError, "create client");
      if (!client) throw new ActionError("The client could not be created.");
      const clientId = String(client.id);

      const patch: Record<string, unknown> = { client_id: clientId };
      if (opts.mark_won) patch.status = "won";
      const { error: leadError } = await supabase.from("leads").update(patch).eq("id", parsedId.data);
      if (leadError) {
        await supabase.from("clients").delete().eq("id", clientId); // undo the half-finished conversion
        assertNoDbError(leadError, "link client");
      }

      let message = "Converted to client";
      if (opts.create_opportunity && opts.opportunity_title) {
        const { data: opp, error: oppError } = await supabase
          .from("opportunities")
          .insert({
            title: opts.opportunity_title,
            lead_id: parsedId.data,
            client_id: clientId,
            estimated_value: opts.estimated_value ?? lead.budget_amount ?? null,
            currency: lead.currency,
            stage: opts.mark_won ? "won" : "new",
            requirements: lead.description || null,
          })
          .select("id")
          .single();
        if (oppError) {
          message = "Converted to client, but the opportunity could not be created";
          console.warn("opportunity from lead failed:", oppError.message);
        } else {
          await addTimelineEntry(supabase, parsedId.data, userId, "opportunity_created", { title: opts.opportunity_title, opportunity_id: opp.id });
          message = "Converted to client and opportunity created";
        }
      }

      return { ok: true, message, entityId: clientId, summary: `Converted lead ${lead.full_name} to a client` };
    },
    { activity: { action: "lead.converted", entityType: "client" } }
  );
}

export async function linkLeadToClient(leadId: string, clientId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(z.object({ leadId: id, clientId: id }), { leadId, clientId });
      if (!parsed.ok) return parsed;
      const { data: client, error } = await supabase.from("clients").select("id, name").eq("id", parsed.data.clientId).maybeSingle<{ id: string; name: string }>();
      assertNoDbError(error, "load client");
      if (!client) return { ok: false, error: "That client no longer exists." };
      const { error: updateError } = await supabase.from("leads").update({ client_id: client.id }).eq("id", parsed.data.leadId);
      assertNoDbError(updateError, "link client");
      return { ok: true, message: `Linked to ${client.name}`, entityId: parsed.data.leadId, summary: `Linked lead to client ${client.name}` };
    },
    { activity: { action: "lead.linked_client", entityType: "lead" } }
  );
}

/* -------------------------------------------------------------------------- */
/* Email notification                                                         */
/* -------------------------------------------------------------------------- */
export async function resendLeadNotification(leadId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsedId = parse(id, leadId);
      if (!parsedId.ok) return parsedId;
      if (!isMailConfigured()) {
        return { ok: false, error: "Email is not configured on the server (SMTP_PASSWORD is missing), so nothing was sent." };
      }

      const lead = await loadLead(supabase, parsedId.data, [
        "full_name",
        "email",
        "phone",
        "company",
        "project_type",
        "budget_range",
        "timeline",
        "description",
        "reference_url",
        "notification_status",
      ]);
      const settings = await readSetting("notifications", supabase);
      const to = settings.lead_email_recipient || siteConfig.email;

      let status: "sent" | "failed" = "failed";
      try {
        await sendContactNotification({
          name: lead.full_name,
          email: lead.email,
          phone: lead.phone ?? undefined,
          company: lead.company ?? undefined,
          projectType: lead.project_type ?? undefined,
          budget: lead.budget_range ?? undefined,
          timeline: lead.timeline ?? undefined,
          message: lead.description || "(no message)",
          referenceUrl: lead.reference_url ?? undefined,
          to,
          studioUrl: `${await appOrigin()}/studio/business/leads/${parsedId.data}`,
        });
        status = "sent";
      } catch (err) {
        await reportError(err, { route: "studio:leads.resend-notification", source: "server" });
      }

      const { error } = await supabase.from("leads").update({ notification_status: status }).eq("id", parsedId.data);
      if (error) console.warn("notification status not saved:", error.message);
      // The trigger only records a change of status; record repeats here.
      if (!error && lead.notification_status === status) {
        await addTimelineEntry(supabase, parsedId.data, userId, `notification_${status}`, { resent: true });
      }

      if (status === "failed") {
        refresh();
        return { ok: false, error: "The email could not be sent. Check the SMTP settings; the error has been logged." };
      }
      return { ok: true, message: `Notification sent to ${to}`, entityId: parsedId.data, summary: `Re-sent the inquiry email for ${lead.full_name}` };
    },
    { activity: { action: "lead.notification_resent", entityType: "lead" } }
  );
}
