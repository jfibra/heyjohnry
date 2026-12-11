"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import type { PaymentRecordStatus, ProjectFinancials, ProjectPaymentStatus, ProjectStatus } from "@/lib/studio/types";
import { formatCurrency } from "@/lib/studio/format";
import { fromLocalDateTime, localDateString } from "@/lib/studio/date-range";
import { PAYMENT_RECORD_STATUSES, PAYMENT_STATUSES, PROJECT_STATUSES, PROJECT_STATUS_LABELS } from "@/components/studio/business/constants";
import { derivePaymentStatus } from "@/components/studio/business/money";
import { businessToday } from "@/components/studio/business/dates";
import {
  currencySchema,
  idSchema,
  optionalAmount,
  optionalDate,
  optionalHttpUrl,
  optionalId,
  optionalText,
  requiredAmount,
  requiredText,
  tagList,
} from "@/components/studio/business/validation";

const BASE = "/studio/business/projects";

/* -------------------------------------------------------------------------- */
/* Projects                                                                   */
/* -------------------------------------------------------------------------- */
const projectBase = z.object({
  name: requiredText(200, "Project title"),
  client_id: optionalId,
  description: optionalText(5000),
  status: z.enum(PROJECT_STATUSES).default("planning"),
  budget: optionalAmount,
  currency: currencySchema,
  start_date: optionalDate,
  deadline: optionalDate,
  technologies: tagList(30, 60),
});

const datesInOrder = (v: { start_date: string | null; deadline: string | null }) => !v.start_date || !v.deadline || v.deadline >= v.start_date;
const datesMessage = { message: "The deadline must be on or after the start date", path: ["deadline"] };

const projectCreateSchema = projectBase.refine(datesInOrder, datesMessage);
const projectUpdateSchema = projectBase
  .extend({
    payment_status: z.enum(PAYMENT_STATUSES),
    category: optionalText(80),
    repository_url: optionalHttpUrl,
    production_url: optionalHttpUrl,
    internal_notes: optionalText(10000),
  })
  .refine(datesInOrder, datesMessage);

export async function createProject(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await withAdmin<{ id: string }>(
    async ({ supabase }) => {
      const parsed = parse(projectCreateSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("client_projects").insert(parsed.data).select("id").single();
      assertNoDbError(error, "create project");
      if (!data) throw new Error("Insert returned no row");
      return { ok: true, message: "Project created", data: { id: data.id }, entityId: data.id, summary: `Created project ${parsed.data.name}` };
    },
    { activity: { action: "project.created", entityType: "client_project" }, refresh: false }
  );
  if (result.ok && result.data) redirect(`${BASE}/${result.data.id}`);
  return result;
}

export async function updateProject(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, projectId);
      if (!id.ok) return id;
      const parsed = parse(projectUpdateSchema, formToObject(formData));
      if (!parsed.ok) return parsed;

      const { data: current, error: readError } = await supabase
        .from("client_projects")
        .select("id, currency")
        .eq("id", id.data)
        .maybeSingle<{ id: string; currency: string }>();
      assertNoDbError(readError, "load project");
      if (!current) return { ok: false, error: "This project no longer exists." };

      const patch = { ...parsed.data, ...(parsed.data.status !== "completed" ? { completed_at: null } : {}) };
      const { error } = await supabase.from("client_projects").update(patch).eq("id", id.data);
      assertNoDbError(error, "update project");

      // Payments are always recorded in the project's currency (the financials view sums them together).
      if (current.currency !== parsed.data.currency) {
        const { error: payError } = await supabase.from("project_payments").update({ currency: parsed.data.currency }).eq("project_id", id.data);
        assertNoDbError(payError, "relabel payments");
      }
      return { ok: true, message: "Project saved", entityId: id.data, summary: `Updated project ${parsed.data.name}` };
    },
    { activity: { action: "project.updated", entityType: "client_project" } }
  );
}

const statusSchema = z.object({ id: idSchema, status: z.enum(PROJECT_STATUSES) });

/** Status select + board move. The DB trigger stamps completed_at and notifies admins. */
export async function setProjectStatus(projectId: string, status: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(statusSchema, { id: projectId, status });
      if (!parsed.ok) return parsed;
      const { data: current, error: readError } = await supabase
        .from("client_projects")
        .select("id, name, status")
        .eq("id", parsed.data.id)
        .maybeSingle<{ id: string; name: string; status: ProjectStatus }>();
      assertNoDbError(readError, "load project");
      if (!current) return { ok: false, error: "This project no longer exists." };
      if (current.status === parsed.data.status) return { ok: true };
      const patch: Record<string, unknown> = { status: parsed.data.status };
      if (parsed.data.status !== "completed") patch.completed_at = null;
      const { error } = await supabase.from("client_projects").update(patch).eq("id", current.id);
      assertNoDbError(error, "update project status");
      return {
        ok: true,
        message: `Moved to ${PROJECT_STATUS_LABELS[parsed.data.status]}`,
        entityId: current.id,
        summary: `${current.name}: ${PROJECT_STATUS_LABELS[current.status]} → ${PROJECT_STATUS_LABELS[parsed.data.status]}`,
      };
    },
    { activity: { action: "project.status_changed", entityType: "client_project" } }
  );
}

/** Milestones, payments and follow-ups of the project are deleted with it (ON DELETE CASCADE). */
export async function deleteProject(projectId: string): Promise<ActionResult> {
  const result = await withAdmin<undefined>(
    async ({ supabase }) => {
      const id = parse(idSchema, projectId);
      if (!id.ok) return id;
      const { data, error } = await supabase.from("client_projects").delete().eq("id", id.data).select("id, name").maybeSingle();
      assertNoDbError(error, "delete project");
      if (!data) return { ok: false, error: "This project no longer exists." };
      return { ok: true, message: "Project deleted", entityId: data.id, summary: `Deleted project ${data.name}` };
    },
    { activity: { action: "project.deleted", entityType: "client_project" }, refresh: false }
  );
  if (result.ok) redirect(BASE);
  return result;
}

/* -------------------------------------------------------------------------- */
/* Payment status sync                                                        */
/* -------------------------------------------------------------------------- */
/** Re-derive client_projects.payment_status from the financials view (skips "not applicable"). */
async function syncPaymentStatus(supabase: SupabaseClient, projectId: string): Promise<ProjectPaymentStatus | null> {
  const [{ data: project, error: projectError }, { data: fin, error: finError }] = await Promise.all([
    supabase.from("client_projects").select("payment_status").eq("id", projectId).maybeSingle<{ payment_status: ProjectPaymentStatus }>(),
    supabase.from("client_project_financials").select("*").eq("project_id", projectId).maybeSingle<ProjectFinancials>(),
  ]);
  assertNoDbError(projectError, "load project");
  assertNoDbError(finError, "load financials");
  if (!project || !fin || project.payment_status === "not_applicable") return null;
  const next = derivePaymentStatus(fin);
  if (next !== project.payment_status) {
    const { error } = await supabase.from("client_projects").update({ payment_status: next }).eq("id", projectId);
    assertNoDbError(error, "update payment status");
  }
  return next;
}

export async function syncProjectPaymentStatus(projectId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, projectId);
      if (!id.ok) return id;
      const next = await syncPaymentStatus(supabase, id.data);
      return { ok: true, message: next ? "Payment status updated" : "Payment status unchanged", entityId: id.data, summary: `Synced payment status (${next ?? "unchanged"})` };
    },
    { activity: { action: "project.payment_status_synced", entityType: "client_project" } }
  );
}

/* -------------------------------------------------------------------------- */
/* Milestones                                                                 */
/* -------------------------------------------------------------------------- */
const milestoneSchema = z.object({
  title: requiredText(200, "Title"),
  due_date: optionalDate,
});

export async function addMilestone(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, projectId);
      if (!id.ok) return id;
      const parsed = parse(milestoneSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { data: last, error: orderError } = await supabase
        .from("project_milestones")
        .select("display_order")
        .eq("project_id", id.data)
        .order("display_order", { ascending: false })
        .limit(1)
        .maybeSingle<{ display_order: number }>();
      assertNoDbError(orderError, "load milestones");
      const { error } = await supabase
        .from("project_milestones")
        .insert({ ...parsed.data, project_id: id.data, display_order: (last?.display_order ?? -1) + 1 });
      assertNoDbError(error, "add milestone");
      return { ok: true, message: "Milestone added", entityId: id.data, summary: `Added milestone ${parsed.data.title}` };
    },
    { activity: { action: "project.milestone_added", entityType: "client_project" } }
  );
}

export async function updateMilestone(milestoneId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(async ({ supabase }) => {
    const id = parse(idSchema, milestoneId);
    if (!id.ok) return id;
    const parsed = parse(milestoneSchema, formToObject(formData));
    if (!parsed.ok) return parsed;
    const { data, error } = await supabase.from("project_milestones").update(parsed.data).eq("id", id.data).select("id").maybeSingle();
    assertNoDbError(error, "update milestone");
    if (!data) return { ok: false, error: "This milestone no longer exists." };
    return { ok: true, message: "Milestone saved" };
  });
}

export async function setMilestoneCompleted(milestoneId: string, completed: boolean): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, milestoneId);
      if (!id.ok) return id;
      const { data, error } = await supabase
        .from("project_milestones")
        .update({ completed_at: completed ? new Date().toISOString() : null })
        .eq("id", id.data)
        .select("project_id, title")
        .maybeSingle<{ project_id: string; title: string }>();
      assertNoDbError(error, "update milestone");
      if (!data) return { ok: false, error: "This milestone no longer exists." };
      return {
        ok: true,
        message: completed ? "Milestone completed" : "Milestone reopened",
        entityId: data.project_id,
        summary: `${completed ? "Completed" : "Reopened"} milestone ${data.title}`,
      };
    },
    { activity: { action: "project.milestone_updated", entityType: "client_project" } }
  );
}

const moveMilestoneSchema = z.object({ id: idSchema, direction: z.enum(["up", "down"]) });

export async function moveMilestone(milestoneId: string, direction: "up" | "down"): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(moveMilestoneSchema, { id: milestoneId, direction });
    if (!parsed.ok) return parsed;
    const { data: target, error: targetError } = await supabase
      .from("project_milestones")
      .select("project_id")
      .eq("id", parsed.data.id)
      .maybeSingle<{ project_id: string }>();
    assertNoDbError(targetError, "load milestone");
    if (!target) return { ok: false, error: "This milestone no longer exists." };
    const { data: siblings, error } = await supabase
      .from("project_milestones")
      .select("id, display_order")
      .eq("project_id", target.project_id)
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: true })
      .overrideTypes<{ id: string; display_order: number }[], { merge: false }>();
    assertNoDbError(error, "load milestones");
    const list = (siblings ?? []).map((m) => m.id);
    const index = list.indexOf(parsed.data.id);
    const swap = parsed.data.direction === "up" ? index - 1 : index + 1;
    if (index < 0 || swap < 0 || swap >= list.length) return { ok: true };
    [list[index], list[swap]] = [list[swap]!, list[index]!];
    // Renumber sequentially so gaps/duplicates from older rows are fixed too.
    const updates = list
      .map((mid, order) => ({ mid, order, before: siblings!.find((s) => s.id === mid)!.display_order }))
      .filter((u) => u.order !== u.before)
      .map((u) => supabase.from("project_milestones").update({ display_order: u.order }).eq("id", u.mid));
    for (const result of await Promise.all(updates)) assertNoDbError(result.error, "reorder milestones");
    return { ok: true };
  });
}

export async function deleteMilestone(milestoneId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, milestoneId);
      if (!id.ok) return id;
      const { data, error } = await supabase.from("project_milestones").delete().eq("id", id.data).select("project_id, title").maybeSingle<{ project_id: string; title: string }>();
      assertNoDbError(error, "delete milestone");
      if (!data) return { ok: false, error: "This milestone no longer exists." };
      return { ok: true, message: "Milestone deleted", entityId: data.project_id, summary: `Deleted milestone ${data.title}` };
    },
    { activity: { action: "project.milestone_deleted", entityType: "client_project" } }
  );
}

/* -------------------------------------------------------------------------- */
/* Payments                                                                   */
/* -------------------------------------------------------------------------- */
const paymentSchema = z.object({
  amount: requiredAmount,
  status: z.enum(PAYMENT_RECORD_STATUSES).default("pending"),
  due_date: optionalDate,
  paid_date: optionalDate,
  method: optionalText(80),
  reference: optionalText(120),
  notes: optionalText(2000),
});

/**
 * Pending/overdue follow the due date the same way the daily reminder job
 * does; paid payments always carry a paid_at timestamp.
 */
function normalizePayment(data: z.infer<typeof paymentSchema>, existingPaidAt: string | null, today: string) {
  let status: PaymentRecordStatus = data.status;
  if (status === "pending" || status === "overdue") status = data.due_date && data.due_date < today ? "overdue" : "pending";
  let paidAt: string | null = null;
  if (status === "paid") {
    if (data.paid_date && existingPaidAt && localDateString(new Date(existingPaidAt)) === data.paid_date) paidAt = existingPaidAt;
    else if (data.paid_date) paidAt = fromLocalDateTime(data.paid_date);
    else paidAt = existingPaidAt ?? new Date().toISOString();
  }
  return {
    amount: data.amount,
    status,
    due_date: data.due_date,
    paid_at: paidAt,
    method: data.method,
    reference: data.reference,
    notes: data.notes,
  };
}

async function loadProjectRef(supabase: SupabaseClient, projectId: string) {
  const { data, error } = await supabase
    .from("client_projects")
    .select("id, name, currency")
    .eq("id", projectId)
    .maybeSingle<{ id: string; name: string; currency: string }>();
  assertNoDbError(error, "load project");
  return data;
}

export async function addPayment(projectId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, projectId);
      if (!id.ok) return id;
      const parsed = parse(paymentSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const project = await loadProjectRef(supabase, id.data);
      if (!project) return { ok: false, error: "This project no longer exists." };
      const record = { ...normalizePayment(parsed.data, null, businessToday()), project_id: project.id, currency: project.currency };
      const { error } = await supabase.from("project_payments").insert(record);
      assertNoDbError(error, "add payment");
      await syncPaymentStatus(supabase, project.id);
      return {
        ok: true,
        message: "Payment added",
        entityId: project.id,
        summary: `Added ${record.status} payment of ${formatCurrency(record.amount, project.currency)} to ${project.name}`,
      };
    },
    { activity: { action: "project.payment_added", entityType: "client_project" } }
  );
}

export async function updatePayment(paymentId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, paymentId);
      if (!id.ok) return id;
      const parsed = parse(paymentSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { data: current, error: readError } = await supabase
        .from("project_payments")
        .select("id, project_id, paid_at")
        .eq("id", id.data)
        .maybeSingle<{ id: string; project_id: string; paid_at: string | null }>();
      assertNoDbError(readError, "load payment");
      if (!current) return { ok: false, error: "This payment no longer exists." };
      const record = normalizePayment(parsed.data, current.paid_at, businessToday());
      const { error } = await supabase.from("project_payments").update(record).eq("id", current.id);
      assertNoDbError(error, "update payment");
      await syncPaymentStatus(supabase, current.project_id);
      return { ok: true, message: "Payment saved", entityId: current.project_id, summary: `Updated payment (${record.status})` };
    },
    { activity: { action: "project.payment_updated", entityType: "client_project" } }
  );
}

export async function markPaymentPaid(paymentId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, paymentId);
      if (!id.ok) return id;
      const { data, error } = await supabase
        .from("project_payments")
        .update({ status: "paid", paid_at: new Date().toISOString() })
        .eq("id", id.data)
        .neq("status", "paid")
        .select("project_id, amount, currency")
        .maybeSingle<{ project_id: string; amount: number | string; currency: string }>();
      assertNoDbError(error, "mark payment paid");
      if (!data) return { ok: false, error: "This payment was already paid or no longer exists." };
      await syncPaymentStatus(supabase, data.project_id);
      return {
        ok: true,
        message: "Payment marked as paid",
        entityId: data.project_id,
        summary: `Payment of ${formatCurrency(data.amount, data.currency)} marked paid`,
      };
    },
    { activity: { action: "project.payment_paid", entityType: "client_project" } }
  );
}

export async function deletePayment(paymentId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, paymentId);
      if (!id.ok) return id;
      const { data, error } = await supabase
        .from("project_payments")
        .delete()
        .eq("id", id.data)
        .select("project_id, amount, currency")
        .maybeSingle<{ project_id: string; amount: number | string; currency: string }>();
      assertNoDbError(error, "delete payment");
      if (!data) return { ok: false, error: "This payment no longer exists." };
      await syncPaymentStatus(supabase, data.project_id);
      return {
        ok: true,
        message: "Payment deleted",
        entityId: data.project_id,
        summary: `Deleted payment of ${formatCurrency(data.amount, data.currency)}`,
      };
    },
    { activity: { action: "project.payment_deleted", entityType: "client_project" } }
  );
}
