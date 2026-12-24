import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { likePattern, oneOf, param, type SearchParams } from "@/lib/studio/page";
import { RANGE_PRESETS, resolveDateRange, type DateRange } from "@/lib/studio/date-range";
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  type Client,
  type FollowUp,
  type Lead,
  type LeadActivity,
  type LeadNote,
  type LeadStatus,
  type Opportunity,
} from "@/lib/studio/types";

/* -------------------------------------------------------------------------- */
/* Filters (shared by the list, the board and the CSV export)                 */
/* -------------------------------------------------------------------------- */
export const LEAD_SORTS = ["newest", "oldest", "follow_up"] as const;
export type LeadSort = (typeof LEAD_SORTS)[number];

export const LEAD_SOURCE_FILTER_VALUES = [...LEAD_SOURCES, "tool"] as const;
export type LeadSourceFilter = (typeof LEAD_SOURCE_FILTER_VALUES)[number];

export interface LeadFilters {
  /** null = every lead except archived ones */
  status: LeadStatus | null;
  source: LeadSourceFilter | null;
  priority: boolean;
  q: string;
  /** null = all time */
  range: DateRange | null;
  sort: LeadSort;
}

/** Query parameters that make up the lead filters (used to build links). */
export const LEAD_FILTER_PARAMS = ["status", "source", "priority", "q", "range", "from", "to", "sort"] as const;

export function parseLeadFilters(sp: SearchParams): LeadFilters {
  const rangeKey = param(sp, "range");
  const validRange = rangeKey === "custom" || RANGE_PRESETS.some((p) => p.key === rangeKey);
  return {
    status: oneOf(sp, "status", LEAD_STATUSES) ?? null,
    source: oneOf(sp, "source", LEAD_SOURCE_FILTER_VALUES) ?? null,
    priority: param(sp, "priority") === "1",
    q: (param(sp, "q") ?? "").trim().slice(0, 100),
    range: validRange ? resolveDateRange({ range: rangeKey, from: param(sp, "from"), to: param(sp, "to") }) : null,
    sort: oneOf(sp, "sort", LEAD_SORTS, "newest")!,
  };
}

/** Builds a query string from the current params with some keys changed. */
export function withParams(sp: SearchParams, changes: Record<string, string | null | undefined>, keep: readonly string[] = LEAD_FILTER_PARAMS): string {
  const next = new URLSearchParams();
  for (const key of keep) {
    const value = param(sp, key);
    if (value) next.set(key, value);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === null || value === undefined || value === "") next.delete(key);
    else next.set(key, value);
  }
  const qs = next.toString();
  return qs ? `?${qs}` : "";
}

/** Filter builder returned by `supabase.from(table).select(...)`. */
type SelectQuery = ReturnType<ReturnType<SupabaseClient["from"]>["select"]>;

export function applyLeadFilters(query: SelectQuery, f: LeadFilters, opts: { status?: boolean } = {}): SelectQuery {
  let q = query;
  if (opts.status !== false) q = f.status ? q.eq("status", f.status) : q.neq("status", "archived");
  if (f.source === "tool") {
    q = q.or("source.like.tool:%,source.eq.audit_tool");
  } else if (f.source) {
    q = q.eq("source", f.source);
  }
  if (f.priority) q = q.eq("is_priority", true);
  if (f.range) q = q.gte("created_at", f.range.from.toISOString()).lt("created_at", f.range.to.toISOString());
  if (f.q) {
    const p = likePattern(f.q);
    q = q.or(`full_name.ilike.${p},email.ilike.${p},company.ilike.${p},description.ilike.${p}`);
  }
  return q;
}

export function applyLeadSort(query: SelectQuery, sort: LeadSort): SelectQuery {
  switch (sort) {
    case "oldest":
      return query.order("created_at", { ascending: true });
    case "follow_up":
      return query.order("follow_up_at", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false });
    default:
      return query.order("created_at", { ascending: false });
  }
}

/* -------------------------------------------------------------------------- */
/* List + board                                                               */
/* -------------------------------------------------------------------------- */
export const LEAD_LIST_COLUMNS: string =
  "id, full_name, email, phone, company, project_type, budget_range, budget_amount, currency, status, is_priority, source, follow_up_at, notification_status, client_id, created_at, tool_slug, tool_name, checked_domain, result_score, result_grade, consent_result, consent_marketing, unsubscribed_at";

export type LeadListRow = Pick<
  Lead,
  | "id"
  | "full_name"
  | "email"
  | "phone"
  | "company"
  | "project_type"
  | "budget_range"
  | "budget_amount"
  | "currency"
  | "status"
  | "is_priority"
  | "source"
  | "follow_up_at"
  | "notification_status"
  | "client_id"
  | "created_at"
  | "tool_slug"
  | "tool_name"
  | "checked_domain"
  | "result_score"
  | "result_grade"
  | "consent_result"
  | "consent_marketing"
  | "unsubscribed_at"
>;

export async function fetchLeadPage(supabase: SupabaseClient, f: LeadFilters, page: number, pageSize: number) {
  const base = applyLeadFilters(supabase.from("leads").select(LEAD_LIST_COLUMNS, { count: "exact" }), f);
  const { data, count, error } = await applyLeadSort(base, f.sort)
    .range((page - 1) * pageSize, page * pageSize - 1)
    .returns<LeadListRow[]>();
  if (error) throw new Error(`Leads could not be loaded: ${error.message}`);
  return { rows: data ?? [], total: count ?? 0 };
}

/** Head counts per status for the status tabs (other filters applied). */
export async function fetchLeadStatusCounts(supabase: SupabaseClient, f: LeadFilters): Promise<Record<LeadStatus, number>> {
  const countFor = async (status: LeadStatus): Promise<number> => {
    const query = applyLeadFilters(supabase.from("leads").select("id", { count: "exact", head: true }), f, { status: false });
    const { count, error } = await query.eq("status", status);
    if (error) throw new Error(`Lead counts could not be loaded: ${error.message}`);
    return count ?? 0;
  };
  const values = await Promise.all(LEAD_STATUSES.map(countFor));
  return Object.fromEntries(LEAD_STATUSES.map((status, i) => [status, values[i] ?? 0])) as Record<LeadStatus, number>;
}

export const BOARD_LIMIT = 500;

export async function fetchBoardLeads(supabase: SupabaseClient, f: LeadFilters) {
  const { data, count, error } = await applyLeadFilters(supabase.from("leads").select(LEAD_LIST_COLUMNS, { count: "exact" }), { ...f, status: null })
    .order("is_priority", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(BOARD_LIMIT)
    .returns<LeadListRow[]>();
  if (error) throw new Error(`Leads could not be loaded: ${error.message}`);
  return { rows: data ?? [], total: count ?? 0 };
}

/* -------------------------------------------------------------------------- */
/* Export                                                                     */
/* -------------------------------------------------------------------------- */
export const EXPORT_LIMIT = 20000;
const EXPORT_CHUNK = 1000; // PostgREST's default max-rows

export async function fetchLeadsForExport(supabase: SupabaseClient, f: LeadFilters): Promise<Lead[]> {
  const rows: Lead[] = [];
  for (let offset = 0; offset < EXPORT_LIMIT; offset += EXPORT_CHUNK) {
    const { data, error } = await applyLeadSort(applyLeadFilters(supabase.from("leads").select("*"), f), f.sort)
      .order("id", { ascending: true })
      .range(offset, offset + EXPORT_CHUNK - 1)
      .returns<Lead[]>();
    if (error) throw new Error(`Leads could not be exported: ${error.message}`);
    rows.push(...(data ?? []));
    if (!data || data.length < EXPORT_CHUNK) break;
  }
  return rows;
}

/* -------------------------------------------------------------------------- */
/* Detail                                                                     */
/* -------------------------------------------------------------------------- */
export interface AdminRef {
  user_id: string;
  email: string;
  full_name: string | null;
}

export interface LeadDetail {
  lead: Lead;
  notes: LeadNote[];
  activities: LeadActivity[];
  followUps: FollowUp[];
  client: Pick<Client, "id" | "name" | "company" | "status"> | null;
  matchingClients: Pick<Client, "id" | "name" | "company" | "email">[];
  opportunities: Pick<Opportunity, "id" | "title" | "stage" | "estimated_value" | "currency">[];
  admins: Record<string, AdminRef>;
}

export async function fetchLeadDetail(supabase: SupabaseClient, id: string): Promise<LeadDetail | null> {
  const { data: lead, error } = await supabase.from("leads").select("*").eq("id", id).maybeSingle<Lead>();
  if (error) throw new Error(`Lead could not be loaded: ${error.message}`);
  if (!lead) return null;

  const emailPattern = lead.email.replace(/[\\%_]/g, (c) => `\\${c}`);
  const [notes, activities, followUps, client, matches, opportunities] = await Promise.all([
    supabase.from("lead_notes").select("*").eq("lead_id", id).order("created_at", { ascending: false }).limit(200).returns<LeadNote[]>(),
    supabase.from("lead_activities").select("*").eq("lead_id", id).order("created_at", { ascending: false }).limit(150).returns<LeadActivity[]>(),
    supabase.from("follow_ups").select("*").eq("lead_id", id).is("completed_at", null).order("due_at", { ascending: true }).limit(50).returns<FollowUp[]>(),
    lead.client_id
      ? supabase.from("clients").select("id, name, company, status").eq("id", lead.client_id).maybeSingle<LeadDetail["client"]>()
      : Promise.resolve({ data: null, error: null }),
    lead.client_id
      ? Promise.resolve({ data: [] as LeadDetail["matchingClients"], error: null })
      : supabase.from("clients").select("id, name, company, email").ilike("email", emailPattern).limit(3).returns<LeadDetail["matchingClients"]>(),
    supabase
      .from("opportunities")
      .select("id, title, stage, estimated_value, currency")
      .eq("lead_id", id)
      .order("created_at", { ascending: false })
      .limit(10)
      .returns<LeadDetail["opportunities"]>(),
  ]);
  for (const r of [notes, activities, followUps, client, matches, opportunities]) {
    if (r.error) throw new Error(`Lead details could not be loaded: ${r.error.message}`);
  }

  const actorIds = new Set<string>();
  for (const n of notes.data ?? []) if (n.author_id) actorIds.add(n.author_id);
  for (const a of activities.data ?? []) if (a.actor_id) actorIds.add(a.actor_id);
  const admins: Record<string, AdminRef> = {};
  if (actorIds.size) {
    const { data } = await supabase.from("admin_profiles").select("user_id, email, full_name").in("user_id", Array.from(actorIds)).returns<AdminRef[]>();
    for (const a of data ?? []) admins[a.user_id] = a;
  }

  return {
    lead,
    notes: notes.data ?? [],
    activities: activities.data ?? [],
    followUps: followUps.data ?? [],
    client: client.data ?? null,
    matchingClients: matches.data ?? [],
    opportunities: opportunities.data ?? [],
    admins,
  };
}

/* -------------------------------------------------------------------------- */
/* Follow-ups                                                                 */
/* -------------------------------------------------------------------------- */
export interface LeadOption {
  id: string;
  full_name: string;
  company: string | null;
}

/** Recent leads still in the pipeline, for "link to lead" selects. */
export async function fetchOpenLeadOptions(supabase: SupabaseClient, limit = 100): Promise<LeadOption[]> {
  const { data, error } = await supabase
    .from("leads")
    .select("id, full_name, company")
    .not("status", "in", "(won,lost,archived)")
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<LeadOption[]>();
  if (error) throw new Error(`Leads could not be loaded: ${error.message}`);
  return data ?? [];
}

export type FollowUpWithLinks = FollowUp & {
  lead: { id: string; full_name: string } | null;
  client: { id: string; name: string } | null;
  opportunity: { id: string; title: string } | null;
  project: { id: string; name: string } | null;
};

const FOLLOW_UP_SELECT =
  "*, lead:leads(id, full_name), client:clients(id, name), opportunity:opportunities(id, title), project:client_projects(id, name)";

export type LeadFollowUpRow = Pick<Lead, "id" | "full_name" | "company" | "status" | "is_priority" | "follow_up_at" | "project_type">;

export const ATTENTION_LIMIT = 500;

export async function fetchOpenFollowUps(supabase: SupabaseClient) {
  const [tasks, leads] = await Promise.all([
    supabase
      .from("follow_ups")
      .select(FOLLOW_UP_SELECT, { count: "exact" })
      .is("completed_at", null)
      .order("due_at", { ascending: true })
      .limit(ATTENTION_LIMIT)
      .returns<FollowUpWithLinks[]>(),
    supabase
      .from("leads")
      .select("id, full_name, company, status, is_priority, follow_up_at, project_type", { count: "exact" })
      .not("follow_up_at", "is", null)
      .not("status", "in", "(won,lost,archived)")
      .order("follow_up_at", { ascending: true })
      .limit(ATTENTION_LIMIT)
      .returns<LeadFollowUpRow[]>(),
  ]);
  if (tasks.error) throw new Error(`Follow-ups could not be loaded: ${tasks.error.message}`);
  if (leads.error) throw new Error(`Lead follow-ups could not be loaded: ${leads.error.message}`);
  return {
    tasks: tasks.data ?? [],
    leads: leads.data ?? [],
    truncated: (tasks.count ?? 0) > ATTENTION_LIMIT || (leads.count ?? 0) > ATTENTION_LIMIT,
  };
}

export async function fetchCompletedFollowUps(supabase: SupabaseClient, limit = 50) {
  const { data, error } = await supabase
    .from("follow_ups")
    .select(FOLLOW_UP_SELECT)
    .not("completed_at", "is", null)
    .order("completed_at", { ascending: false })
    .limit(limit)
    .returns<FollowUpWithLinks[]>();
  if (error) throw new Error(`Completed follow-ups could not be loaded: ${error.message}`);
  return data ?? [];
}

export async function countOpenFollowUps(supabase: SupabaseClient): Promise<number> {
  const [tasks, leads] = await Promise.all([
    supabase.from("follow_ups").select("id", { count: "exact", head: true }).is("completed_at", null),
    supabase.from("leads").select("id", { count: "exact", head: true }).not("follow_up_at", "is", null).not("status", "in", "(won,lost,archived)"),
  ]);
  return (tasks.count ?? 0) + (leads.count ?? 0);
}
