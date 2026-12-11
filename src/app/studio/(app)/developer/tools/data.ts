import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DateRange } from "@/lib/studio/date-range";
import { humanize, toNumber } from "@/lib/studio/format";
import { bucketKey, bucketKeys, bucketLabel, fetchAllRows } from "@/lib/studio/queries/system";
import type { DeveloperTool, ToolPerformanceRow } from "@/lib/studio/types";

/**
 * Tool Performance data. Views, launches and engagement come from the
 * admin-checked studio_tools_performance() RPC; tool actions (button verbs
 * such as "copy" or "download") are counted from analytics_events, which
 * admins may read under RLS. Tool inputs are never collected.
 */

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface ToolRow extends ToolPerformanceRow {
  name: string;
  category: string | null;
  status: DeveloperTool["status"] | "unlisted";
  actions: number;
}

type ActionEvent = { label: string | null; path: string | null; props: Record<string, unknown> | null };

function slugFromEvent(e: ActionEvent): string | null {
  const fromProps = typeof e.props?.tool === "string" ? e.props.tool : null;
  const fromPath = e.path?.startsWith("/tools/") ? e.path.split("/")[2] : null;
  const slug = fromProps || fromPath || null;
  return slug && SLUG.test(slug) ? slug : null;
}

async function toolPerformance(supabase: SupabaseClient, from: Date, to: Date): Promise<ToolPerformanceRow[]> {
  const { data, error } = await supabase.rpc("studio_tools_performance", { p_from: from.toISOString(), p_to: to.toISOString() });
  if (error) throw new Error(`studio_tools_performance: ${error.message}`);
  return ((data ?? []) as ToolPerformanceRow[]).map((r) => ({
    ...r,
    views: toNumber(r.views),
    viewers: toNumber(r.viewers),
    launches: toNumber(r.launches),
    launch_sessions: toNumber(r.launch_sessions),
    launch_visitors: toNumber(r.launch_visitors),
    returning_users: toNumber(r.returning_users),
    cta_clicks: toNumber(r.cta_clicks),
    avg_seconds: r.avg_seconds === null ? null : toNumber(r.avg_seconds),
    launch_rate: r.launch_rate === null ? null : toNumber(r.launch_rate),
  }));
}

async function toolActions(supabase: SupabaseClient, range: DateRange) {
  return fetchAllRows<ActionEvent>(
    (from, to) =>
      supabase
        .from("analytics_events")
        .select("label, path, props")
        .eq("name", "tool_action")
        .gte("occurred_at", range.from.toISOString())
        .lt("occurred_at", range.to.toISOString())
        .order("occurred_at", { ascending: true })
        .range(from, to),
    { context: "tool actions" }
  );
}

export async function loadToolsOverview(supabase: SupabaseClient, range: DateRange) {
  const [toolsRes, current, previous, actions] = await Promise.all([
    supabase.from("developer_tools").select("*").order("display_order").returns<DeveloperTool[]>(),
    toolPerformance(supabase, range.from, range.to),
    toolPerformance(supabase, range.prevFrom, range.prevTo),
    toolActions(supabase, range),
  ]);
  if (toolsRes.error) throw new Error(`Developer tools could not be loaded: ${toolsRes.error.message}`);
  const tools = toolsRes.data ?? [];

  const actionCounts = new Map<string, number>();
  for (const e of actions.rows) {
    const slug = slugFromEvent(e);
    if (slug) actionCounts.set(slug, (actionCounts.get(slug) ?? 0) + 1);
  }

  const perf = new Map(current.map((r) => [r.slug, r]));
  const slugs = new Set<string>([
    ...tools.filter((t) => t.status === "published").map((t) => t.slug),
    ...current.map((r) => r.slug),
    ...actionCounts.keys(),
  ]);
  const meta = new Map(tools.map((t) => [t.slug, t]));

  const rows: ToolRow[] = [...slugs].map((slug) => {
    const p = perf.get(slug);
    const t = meta.get(slug);
    return {
      slug,
      views: p?.views ?? 0,
      viewers: p?.viewers ?? 0,
      avg_seconds: p?.avg_seconds ?? null,
      launches: p?.launches ?? 0,
      launch_sessions: p?.launch_sessions ?? 0,
      launch_visitors: p?.launch_visitors ?? 0,
      launch_rate: p?.launch_rate ?? null,
      returning_users: p?.returning_users ?? 0,
      cta_clicks: p?.cta_clicks ?? 0,
      top_channel: p?.top_channel ?? null,
      name: t?.name ?? humanize(slug.replace(/-/g, " ")),
      category: t?.category ?? null,
      status: t?.status ?? "unlisted",
      actions: actionCounts.get(slug) ?? 0,
    };
  });
  rows.sort((a, b) => b.views - a.views || b.launches - a.launches || b.actions - a.actions || a.name.localeCompare(b.name));

  const sum = (list: ToolPerformanceRow[], key: "views" | "launches") => list.reduce((n, r) => n + r[key], 0);
  return {
    rows,
    tools,
    totals: {
      views: sum(current, "views"),
      launches: sum(current, "launches"),
      actions: [...actionCounts.values()].reduce((n, v) => n + v, 0),
      prevViews: sum(previous, "views"),
      prevLaunches: sum(previous, "launches"),
    },
    actionsTruncated: actions.truncated,
  };
}

export async function loadToolDetail(supabase: SupabaseClient, slug: string, range: DateRange) {
  const [toolRes, current, previous, views, launches, actions] = await Promise.all([
    supabase.from("developer_tools").select("*").eq("slug", slug).maybeSingle<DeveloperTool>(),
    toolPerformance(supabase, range.from, range.to),
    toolPerformance(supabase, range.prevFrom, range.prevTo),
    fetchAllRows<{ viewed_at: string }>(
      (from, to) =>
        supabase
          .from("analytics_pageviews")
          .select("viewed_at")
          .eq("content_type", "tool")
          .eq("content_slug", slug)
          .gte("viewed_at", range.from.toISOString())
          .lt("viewed_at", range.to.toISOString())
          .order("viewed_at", { ascending: true })
          .range(from, to),
      { context: "tool views" }
    ),
    fetchAllRows<{ occurred_at: string }>(
      (from, to) =>
        supabase
          .from("analytics_events")
          .select("occurred_at")
          .eq("name", "tool_launch")
          .eq("label", slug)
          .gte("occurred_at", range.from.toISOString())
          .lt("occurred_at", range.to.toISOString())
          .order("occurred_at", { ascending: true })
          .range(from, to),
      { context: "tool launches" }
    ),
    fetchAllRows<{ occurred_at: string; label: string | null }>(
      (from, to) =>
        supabase
          .from("analytics_events")
          .select("occurred_at, label")
          .eq("name", "tool_action")
          .or(`path.eq./tools/${slug},props->>tool.eq.${slug}`)
          .gte("occurred_at", range.from.toISOString())
          .lt("occurred_at", range.to.toISOString())
          .order("occurred_at", { ascending: true })
          .range(from, to),
      { context: "tool actions" }
    ),
  ]);
  if (toolRes.error) throw new Error(`Tool could not be loaded: ${toolRes.error.message}`);

  const keys = bucketKeys(range.from, range.to, range.bucket, range.tz);
  const counts = new Map<string, { views: number; launches: number; actions: number }>(keys.map((k) => [k, { views: 0, launches: 0, actions: 0 }]));
  const bump = (at: string, field: "views" | "launches" | "actions") => {
    const cell = counts.get(bucketKey(at, range.bucket, range.tz));
    if (cell) cell[field] += 1;
  };
  views.rows.forEach((r) => bump(r.viewed_at, "views"));
  launches.rows.forEach((r) => bump(r.occurred_at, "launches"));
  actions.rows.forEach((r) => bump(r.occurred_at, "actions"));

  const verbs = new Map<string, number>();
  for (const a of actions.rows) {
    const label = (a.label || "button").slice(0, 60);
    verbs.set(label, (verbs.get(label) ?? 0) + 1);
  }

  return {
    tool: toolRes.data,
    current: current.find((r) => r.slug === slug) ?? null,
    previous: previous.find((r) => r.slug === slug) ?? null,
    series: keys.map((k) => ({ ...bucketLabel(k, range.bucket), ...counts.get(k)! })),
    verbs: [...verbs.entries()].sort((a, b) => b[1] - a[1]),
    totalActions: actions.rows.length,
    truncated: views.truncated || launches.truncated || actions.truncated,
  };
}
