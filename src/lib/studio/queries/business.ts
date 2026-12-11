import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readSetting } from "@/lib/settings/server";
import type { Client, ClientProject, FollowUp, Numeric, Opportunity, OpportunityStage, ProjectFinancials, Proposal } from "@/lib/studio/types";
import { businessToday, monthKey, shiftMonth } from "@/components/studio/business/dates";
import { fromLocalDateTime } from "@/lib/studio/date-range";
import { STAGE_LABELS } from "@/components/studio/business/constants";

/**
 * Shared loaders for Clients / Opportunities / Proposals / Projects. Every
 * query runs through the admin's session client, so RLS applies.
 */

type Result<T> = { data: T | null; error: { message: string } | null };

function rows<T>(result: Result<T[]>, context: string): T[] {
  if (result.error) throw new Error(`${context} could not be loaded: ${result.error.message}`);
  return result.data ?? [];
}

function row<T>(result: Result<T>, context: string): T | null {
  if (result.error) throw new Error(`${context} could not be loaded: ${result.error.message}`);
  return result.data ?? null;
}

/* -------------------------------------------------------------------------- */
/* Embedded references                                                        */
/* -------------------------------------------------------------------------- */
export interface ClientRef {
  id: string;
  name: string;
  company: string | null;
}

export interface LeadRef {
  id: string;
  full_name: string;
  company: string | null;
}

export interface OpportunityRef {
  id: string;
  title: string;
}

export type ProjectWithClient = ClientProject & { client: ClientRef | null };
export type OpportunityWithRefs = Opportunity & { client: ClientRef | null; lead: LeadRef | null };
export type ProposalWithRefs = Proposal & { client: ClientRef | null; opportunity: OpportunityRef | null };

export const PROJECT_SELECT = "*, client:clients!client_projects_client_id_fkey(id, name, company)";
export const OPPORTUNITY_SELECT =
  "*, client:clients!opportunities_client_id_fkey(id, name, company), lead:leads!opportunities_lead_id_fkey(id, full_name, company)";
export const PROPOSAL_SELECT =
  "*, client:clients!proposals_client_id_fkey(id, name, company), opportunity:opportunities!proposals_opportunity_id_fkey(id, title)";

export function clientLabel(client: ClientRef | null | undefined): string {
  if (!client) return "No client";
  return client.company && client.company !== client.name ? `${client.name} · ${client.company}` : client.name;
}

/* -------------------------------------------------------------------------- */
/* Select options                                                             */
/* -------------------------------------------------------------------------- */
export interface Option {
  value: string;
  label: string;
}

export async function loadClientOptions(supabase: SupabaseClient): Promise<Option[]> {
  const data = rows(
    await supabase.from("clients").select("id, name, company, status").order("name").limit(1000).overrideTypes<(ClientRef & { status: string })[], { merge: false }>(),
    "Clients"
  );
  return data.map((c) => ({ value: c.id, label: `${clientLabel(c)}${c.status === "archived" ? " (archived)" : ""}` }));
}

/** Recent non-archived leads, plus the currently linked one. */
export async function loadLeadOptions(supabase: SupabaseClient, includeId?: string | null): Promise<Option[]> {
  const [recent, linked] = await Promise.all([
    supabase
      .from("leads")
      .select("id, full_name, company")
      .neq("status", "archived")
      .order("created_at", { ascending: false })
      .limit(300)
      .overrideTypes<LeadRef[], { merge: false }>(),
    includeId
      ? supabase.from("leads").select("id, full_name, company").eq("id", includeId).maybeSingle<LeadRef>()
      : Promise.resolve({ data: null, error: null }),
  ]);
  const list = rows(recent, "Leads");
  const current = row(linked as Result<LeadRef>, "Lead");
  if (current && !list.some((l) => l.id === current.id)) list.unshift(current);
  return list.map((l) => ({ value: l.id, label: l.company ? `${l.full_name} · ${l.company}` : l.full_name }));
}

export async function loadOpportunityOptions(supabase: SupabaseClient): Promise<Option[]> {
  const data = rows(
    await supabase
      .from("opportunities")
      .select("id, title, stage")
      .order("updated_at", { ascending: false })
      .limit(500)
      .overrideTypes<{ id: string; title: string; stage: OpportunityStage }[], { merge: false }>(),
    "Opportunities"
  );
  return data.map((o) => ({ value: o.id, label: `${o.title} (${STAGE_LABELS[o.stage] ?? o.stage})` }));
}

export async function loadDefaultCurrency(supabase: SupabaseClient): Promise<string> {
  const business = await readSetting("business", supabase);
  return /^[A-Z]{3}$/.test(business.default_currency ?? "") ? business.default_currency : "USD";
}

/* -------------------------------------------------------------------------- */
/* Records                                                                    */
/* -------------------------------------------------------------------------- */
export async function loadClient(supabase: SupabaseClient, id: string): Promise<Client | null> {
  return row(await supabase.from("clients").select("*").eq("id", id).maybeSingle<Client>(), "Client");
}

export async function loadProject(supabase: SupabaseClient, id: string): Promise<ProjectWithClient | null> {
  return row(await supabase.from("client_projects").select(PROJECT_SELECT).eq("id", id).maybeSingle<ProjectWithClient>(), "Project");
}

export async function loadOpportunity(supabase: SupabaseClient, id: string): Promise<OpportunityWithRefs | null> {
  return row(await supabase.from("opportunities").select(OPPORTUNITY_SELECT).eq("id", id).maybeSingle<OpportunityWithRefs>(), "Opportunity");
}

export async function loadProposal(supabase: SupabaseClient, id: string): Promise<ProposalWithRefs | null> {
  return row(await supabase.from("proposals").select(PROPOSAL_SELECT).eq("id", id).maybeSingle<ProposalWithRefs>(), "Proposal");
}

/** Per-project money from the client_project_financials view. */
export async function loadFinancials(
  supabase: SupabaseClient,
  filter: { clientIds?: string[]; projectIds?: string[] } = {}
): Promise<ProjectFinancials[]> {
  if ((filter.clientIds && !filter.clientIds.length) || (filter.projectIds && !filter.projectIds.length)) return [];
  let query = supabase.from("client_project_financials").select("*");
  if (filter.clientIds) query = query.in("client_id", filter.clientIds);
  if (filter.projectIds) query = query.in("project_id", filter.projectIds);
  return rows(await query.limit(5000).overrideTypes<ProjectFinancials[], { merge: false }>(), "Project financials");
}

export type FollowUpLink = "client_id" | "project_id" | "opportunity_id";

export async function loadOpenFollowUps(supabase: SupabaseClient, column: FollowUpLink, id: string): Promise<FollowUp[]> {
  return rows(
    await supabase
      .from("follow_ups")
      .select("*")
      .eq(column, id)
      .is("completed_at", null)
      .order("due_at", { ascending: true })
      .limit(50)
      .overrideTypes<FollowUp[], { merge: false }>(),
    "Follow-ups"
  );
}

/* -------------------------------------------------------------------------- */
/* Revenue                                                                    */
/* -------------------------------------------------------------------------- */
export interface PaidPayment {
  amount: Numeric;
  currency: string;
  paid_at: string;
}

export interface RevenueData {
  /** YYYY-MM keys, oldest first (12 months ending with the current month). */
  months: string[];
  currentMonth: string;
  currentYear: string;
  /** currency → month → paid amount */
  paidByMonth: Record<string, Record<string, number>>;
  payments: PaidPayment[];
}

/** Paid payments of the last 12 months (by paid_at, business timezone). */
export async function loadRevenue(supabase: SupabaseClient): Promise<RevenueData> {
  const today = businessToday();
  const currentMonth = today.slice(0, 7);
  const firstMonth = shiftMonth(currentMonth, -11);
  const since = fromLocalDateTime(`${firstMonth}-01`)!;
  const payments = rows(
    await supabase
      .from("project_payments")
      .select("amount, currency, paid_at")
      .eq("status", "paid")
      .not("paid_at", "is", null)
      .gte("paid_at", since)
      .order("paid_at", { ascending: true })
      .limit(10000)
      .overrideTypes<PaidPayment[], { merge: false }>(),
    "Payments"
  );
  const months = Array.from({ length: 12 }, (_, i) => shiftMonth(firstMonth, i));
  const paidByMonth: RevenueData["paidByMonth"] = {};
  for (const p of payments) {
    const key = monthKey(p.paid_at);
    const byMonth = (paidByMonth[p.currency] ??= {});
    byMonth[key] = Math.round(((byMonth[key] ?? 0) + Number(p.amount)) * 100) / 100;
  }
  return { months, currentMonth, currentYear: today.slice(0, 4), paidByMonth, payments };
}
