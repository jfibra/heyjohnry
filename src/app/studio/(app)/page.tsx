import type { Metadata } from "next";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireAdmin } from "@/lib/studio/auth";
import { param, type StudioPageProps } from "@/lib/studio/page";
import { localDateString, resolveDateRange } from "@/lib/studio/date-range";
import { readSetting } from "@/lib/settings/server";
import { formatCurrency, formatDate, formatDateTime, formatNumber, formatPercent, humanize, timeAgo, toNumber } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import type { ActivityLog, Lead, Numeric, WebsiteCheck } from "@/lib/studio/types";
import {
  conversionRate,
  engagementRate,
  fetchBreakdown,
  fetchLive,
  fetchPages,
  fetchSummary,
  fetchTimeseries,
  getAnalyticsContext,
  hrefWithRange,
  must,
  settle,
  timeseriesChartData,
} from "@/lib/studio/queries/analytics";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";
import { Badge, ButtonLink, Card, CardHeader, DateRangeFilter, EmptyState, Notice, PageHeader, StatCard, StatusBadge } from "@/components/studio/ui";
import { BarList, ShareBar, TrendChart } from "@/components/studio/charts";
import { METRIC_COLORS, channelSegments } from "@/components/studio/analytics/labels";
import { NO_TRAFFIC_HINT, Widget, WidgetError } from "@/components/studio/analytics/parts";
import { loadRecentShortLinks } from "@/lib/studio/queries/short-links";

export const metadata: Metadata = { title: "Dashboard" };

const DAY_MS = 86_400_000;

// ---------------------------------------------------------------------------
// Business loaders (admin session client, RLS applies)
// ---------------------------------------------------------------------------
type Money = Map<string, number>;

function addMoney(map: Money, currency: string | null | undefined, amount: Numeric | null | undefined) {
  const n = toNumber(amount);
  if (!n) return;
  const code = currency || "USD";
  map.set(code, (map.get(code) ?? 0) + n);
}

/** The preferred currency's total plus the other currencies present. */
function pickMoney(map: Money, preferred: string) {
  const currency = map.has(preferred) || map.size === 0 ? preferred : [...map.entries()].sort((a, b) => b[1] - a[1])[0]![0];
  const others = [...map.entries()].filter(([c]) => c !== currency);
  return { currency, amount: map.get(currency) ?? 0, others };
}

function otherCurrencies(others: [string, number][]) {
  return others.map(([c, v]) => formatCurrency(v, c, { compact: true })).join(" + ");
}

async function loadLeadCounts(supabase: SupabaseClient, range: { from: Date; to: Date; prevFrom: Date; prevTo: Date }) {
  const count = (from: Date, to: Date) =>
    must(supabase.from("leads").select("id", { count: "exact", head: true }).gte("created_at", from.toISOString()).lt("created_at", to.toISOString()), "lead count");
  const [current, previous] = await Promise.all([count(range.from, range.to), count(range.prevFrom, range.prevTo)]);
  return { current: current.count, previous: previous.count };
}

async function loadToolLeadCounts(supabase: SupabaseClient, range: { from: Date; to: Date; prevFrom: Date; prevTo: Date }) {
  const count = (from: Date, to: Date) =>
    must(
      supabase
        .from("leads")
        .select("id", { count: "exact", head: true })
        .or("source.like.tool:%,source.eq.audit_tool")
        .gte("created_at", from.toISOString())
        .lt("created_at", to.toISOString()),
      "tool lead count"
    );
  const [current, previous] = await Promise.all([count(range.from, range.to), count(range.prevFrom, range.prevTo)]);
  return { current: current.count, previous: previous.count };
}

async function loadPipeline(supabase: SupabaseClient) {
  const { data } = await must(
    supabase.from("opportunities").select("estimated_value, currency, probability").not("stage", "in", "(won,lost)").limit(2000),
    "open pipeline"
  );
  const total: Money = new Map();
  const weighted: Money = new Map();
  for (const row of data ?? []) {
    addMoney(total, row.currency, row.estimated_value);
    addMoney(weighted, row.currency, toNumber(row.estimated_value) * (toNumber(row.probability) / 100));
  }
  return { total, weighted, count: data?.length ?? 0 };
}

async function loadRevenue(supabase: SupabaseClient, range: { from: Date; to: Date; prevFrom: Date; prevTo: Date }) {
  const paid = async (from: Date, to: Date) => {
    const { data } = await must(
      supabase.from("project_payments").select("amount, currency").eq("status", "paid").gte("paid_at", from.toISOString()).lt("paid_at", to.toISOString()).limit(5000),
      "revenue collected"
    );
    const money: Money = new Map();
    for (const row of data ?? []) addMoney(money, row.currency, row.amount);
    return money;
  };
  const [current, previous] = await Promise.all([paid(range.from, range.to), paid(range.prevFrom, range.prevTo)]);
  return { current, previous };
}

async function loadOutstanding(supabase: SupabaseClient) {
  const { data } = await must(
    supabase.from("client_project_financials").select("currency, outstanding, overdue_total, status").neq("status", "cancelled").limit(2000),
    "outstanding balance"
  );
  const outstanding: Money = new Map();
  const overdue: Money = new Map();
  let projects = 0;
  for (const row of data ?? []) {
    if (toNumber(row.outstanding) > 0) projects += 1;
    addMoney(outstanding, row.currency, row.outstanding);
    addMoney(overdue, row.currency, row.overdue_total);
  }
  return { outstanding, overdue, projects };
}

type RecentLead = Pick<Lead, "id" | "full_name" | "company" | "project_type" | "status" | "is_priority" | "created_at">;

async function loadRecentLeads(supabase: SupabaseClient) {
  const { data } = await must(
    supabase.from("leads").select("id, full_name, company, project_type, status, is_priority, created_at").order("created_at", { ascending: false }).limit(5).returns<RecentLead[]>(),
    "recent leads"
  );
  return data ?? [];
}

interface AgendaItem {
  key: string;
  kind: "follow_up" | "lead" | "deadline";
  title: string;
  /** ISO timestamp, or YYYY-MM-DD for date-only deadlines */
  due: string;
  dateOnly: boolean;
  overdue: boolean;
  href: string;
  high?: boolean;
}

function upcomingWindow(days: number) {
  const now = new Date();
  return { now, until: new Date(now.getTime() + days * DAY_MS) };
}

async function loadAgenda(supabase: SupabaseClient, tz: string): Promise<AgendaItem[]> {
  const { now, until } = upcomingWindow(7);
  const today = localDateString(now, tz);
  const [followUps, leadFollowUps, deadlines] = await Promise.all([
    must(
      supabase
        .from("follow_ups")
        .select("id, title, due_at, priority")
        .is("completed_at", null)
        .lte("due_at", until.toISOString())
        .order("due_at", { ascending: true })
        .limit(10)
        .returns<{ id: string; title: string; due_at: string; priority: string }[]>(),
      "follow-ups"
    ),
    must(
      supabase
        .from("leads")
        .select("id, full_name, follow_up_at")
        .not("follow_up_at", "is", null)
        .lte("follow_up_at", until.toISOString())
        .not("status", "in", "(won,lost,archived)")
        .order("follow_up_at", { ascending: true })
        .limit(10)
        .returns<{ id: string; full_name: string; follow_up_at: string }[]>(),
      "lead follow-ups"
    ),
    must(
      supabase
        .from("client_projects")
        .select("id, name, deadline")
        .not("deadline", "is", null)
        .lte("deadline", localDateString(until, tz))
        .not("status", "in", "(completed,cancelled)")
        .order("deadline", { ascending: true })
        .limit(10)
        .returns<{ id: string; name: string; deadline: string }[]>(),
      "project deadlines"
    ),
  ]);

  const items: AgendaItem[] = [
    ...(followUps.data ?? []).map((f) => ({
      key: `f-${f.id}`,
      kind: "follow_up" as const,
      title: f.title,
      due: f.due_at,
      dateOnly: false,
      overdue: new Date(f.due_at) < now,
      href: "/studio/business/follow-ups",
      high: f.priority === "high",
    })),
    ...(leadFollowUps.data ?? []).map((l) => ({
      key: `l-${l.id}`,
      kind: "lead" as const,
      title: `Follow up with ${l.full_name}`,
      due: l.follow_up_at,
      dateOnly: false,
      overdue: new Date(l.follow_up_at) < now,
      href: `/studio/business/leads/${l.id}`,
    })),
    ...(deadlines.data ?? []).map((p) => ({
      key: `p-${p.id}`,
      kind: "deadline" as const,
      title: p.name,
      due: p.deadline,
      dateOnly: true,
      overdue: p.deadline < today,
      href: `/studio/business/projects/${p.id}`,
    })),
  ];
  const sortKey = (item: AgendaItem) => (item.dateOnly ? new Date(`${item.due}T23:59:59Z`).getTime() : new Date(item.due).getTime());
  return items.sort((a, b) => sortKey(a) - sortKey(b)).slice(0, 8);
}

const CHECK_TYPES = [
  { type: "uptime", label: "Uptime" },
  { type: "database", label: "Database" },
  { type: "api", label: "API" },
  { type: "links", label: "Links" },
] as const;

type CheckRow = Pick<WebsiteCheck, "check_type" | "status" | "response_ms" | "checked_at">;

async function loadHealth(supabase: SupabaseClient) {
  const [checks, errors, brokenLinks] = await Promise.all([
    Promise.all(
      CHECK_TYPES.map(({ type }) =>
        must(
          supabase.from("website_checks").select("check_type, status, response_ms, checked_at").eq("check_type", type).order("checked_at", { ascending: false }).limit(1).returns<CheckRow[]>(),
          `latest ${type} check`
        ).then((r) => r.data?.[0] ?? null)
      )
    ),
    must(supabase.from("application_errors").select("id", { count: "exact", head: true }).is("resolved_at", null), "open errors"),
    must(supabase.from("broken_links").select("id", { count: "exact", head: true }).is("resolved_at", null).is("ignored_at", null), "broken links"),
  ]);
  return { checks, openErrors: errors.count, brokenLinks: brokenLinks.count };
}

type ActivityRow = Pick<ActivityLog, "id" | "actor_email" | "action" | "entity_type" | "summary" | "created_at">;

async function loadActivity(supabase: SupabaseClient) {
  const { data } = await must(
    supabase
      .from("admin_activity_logs")
      .select("id, actor_email, action, entity_type, summary, created_at")
      // The Claude connector's read-only calls (mcp.read.*) stay in Developer -> Activity only.
      .not("action", "like", "mcp.read.%")
      .order("created_at", { ascending: false })
      .limit(8)
      .returns<ActivityRow[]>(),
    "recent activity"
  );
  return data ?? [];
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default async function DashboardPage({ searchParams }: StudioPageProps) {
  const session = await requireAdmin();
  const { supabase, profile } = session;
  const sp = await searchParams;
  const ctx = await getAnalyticsContext(supabase);
  const range = resolveDateRange(sp, "30d", ctx.tz);

  const [business, summary, previous, series, pages, channels, live, leads, toolLeads, pipeline, revenue, outstanding, recentLeads, recentLinks, agenda, health, activity] =
    await Promise.all([
      readSetting("business", supabase),
      settle("Website summary", fetchSummary(supabase, range.from, range.to)),
      settle("Previous period", fetchSummary(supabase, range.prevFrom, range.prevTo)),
      settle("Traffic trend", fetchTimeseries(supabase, range)),
      settle("Top pages", fetchPages(supabase, range.from, range.to, 6)),
      settle("Traffic sources", fetchBreakdown(supabase, range.from, range.to, "channel", 10)),
      settle("Live visitors", fetchLive(supabase, ctx.liveWindow)),
      settle("New leads", loadLeadCounts(supabase, range)),
      settle("Tool leads this period", loadToolLeadCounts(supabase, range)),
      settle("Open pipeline", loadPipeline(supabase)),
      settle("Revenue collected", loadRevenue(supabase, range)),
      settle("Outstanding balance", loadOutstanding(supabase)),
      settle("Recent leads", loadRecentLeads(supabase)),
      settle("Recent short links", loadRecentShortLinks(5)),
      settle("Upcoming items", loadAgenda(supabase, ctx.tz)),
      settle("Website health", loadHealth(supabase)),
      settle("Recent activity", loadActivity(supabase)),
    ]);

  const currency = business.default_currency || "USD";
  const firstName = profile.full_name?.split(/\s+/)[0];
  const prev = previous.ok ? previous.data : null;

  return (
    <>
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Dashboard"}
        description={`Website traffic, leads, revenue and site health · ${range.label}`}
        actions={<DateRangeFilter defaultKey="30d" />}
      />

      {(param(sp, "password") === "updated" || param(sp, "denied") === "owner") && (
        <div className="mb-6 space-y-3">
          {param(sp, "password") === "updated" && (
            <Notice tone="success" title="Password updated">
              Your new password is active. Use it the next time you sign in.
            </Notice>
          )}
          {param(sp, "denied") === "owner" && (
            <Notice tone="warning" title="Owner access required">
              Only the Studio owner can open administrator management.
            </Notice>
          )}
        </div>
      )}

      {/* Website KPIs */}
      <section aria-labelledby="kpi-website" className="mb-6">
        <h2 id="kpi-website" className="mb-2 studio-eyebrow">
          Website
        </h2>
        {summary.ok ? (
          <div className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
            <StatCard label="Visitors" icon="Users" value={formatNumber(summary.data.visitors)} current={summary.data.visitors} previous={prev?.visitors} href={hrefWithRange("/studio/analytics", range)} />
            <StatCard label="Sessions" icon="Activity" value={formatNumber(summary.data.sessions)} current={summary.data.sessions} previous={prev?.sessions} />
            <StatCard label="Pageviews" icon="Eye" value={formatNumber(summary.data.pageviews)} current={summary.data.pageviews} previous={prev?.pageviews} />
            <StatCard
              label="Engagement rate"
              icon="Zap"
              value={formatPercent(engagementRate(summary.data))}
              current={engagementRate(summary.data) ?? undefined}
              previous={prev ? (engagementRate(prev) ?? undefined) : undefined}
            />
            <StatCard
              label="Conversions"
              icon="Target"
              value={formatNumber(summary.data.converted_sessions)}
              current={summary.data.converted_sessions}
              previous={prev?.converted_sessions}
              hint={`${formatPercent(conversionRate(summary.data))} of sessions`}
              href={hrefWithRange("/studio/analytics/events", range)}
            />
            {live.ok ? (
              <StatCard
                label="Live visitors"
                icon="Radio"
                value={formatNumber(live.data.active_visitors)}
                hint={`Active in the last ${live.data.window_minutes} min`}
                href="/studio/analytics/live"
              />
            ) : (
              <StatCard label="Live visitors" icon="Radio" value="—" hint="Unavailable right now" href="/studio/analytics/live" />
            )}
          </div>
        ) : (
          <Card>
            <WidgetError message={summary.error} />
          </Card>
        )}
      </section>

      {/* Business KPIs */}
      <section aria-labelledby="kpi-business" className="mb-6">
        <h2 id="kpi-business" className="mb-2 studio-eyebrow">
          Business
        </h2>
        <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 xl:grid-cols-5">
          {leads.ok ? (
            <StatCard
              label="New leads"
              icon="Inbox"
              value={formatNumber(leads.data.current)}
              current={leads.data.current}
              previous={leads.data.previous}
              hint="Inquiries received"
              href="/studio/business/leads"
            />
          ) : (
            <KpiError label="New leads" message={leads.error} />
          )}
          {toolLeads.ok ? (
            <StatCard
              label="Tool leads this period"
              icon="Wrench"
              value={formatNumber(toolLeads.data.current)}
              current={toolLeads.data.current}
              previous={toolLeads.data.previous}
              hint="From email-gated tools"
              href="/studio/business/leads?source=tool"
            />
          ) : (
            <KpiError label="Tool leads this period" message={toolLeads.error} />
          )}
          {pipeline.ok ? <PipelineKpi data={pipeline.data} currency={currency} /> : <KpiError label="Open pipeline" message={pipeline.error} />}
          {revenue.ok ? <RevenueKpi data={revenue.data} currency={currency} /> : <KpiError label="Revenue collected" message={revenue.error} />}
          {outstanding.ok ? <OutstandingKpi data={outstanding.data} currency={currency} /> : <KpiError label="Outstanding balance" message={outstanding.error} />}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {/* Traffic trend */}
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader
            title="Traffic"
            description={`Sessions and pageviews by ${range.bucket} · ${range.label}`}
            actions={
              <ButtonLink href={hrefWithRange("/studio/analytics", range)} variant="ghost" size="sm">
                Analytics <StudioIcon name="ArrowRight" className="h-3.5 w-3.5" />
              </ButtonLink>
            }
          />
          <Widget result={series}>
            {(points) => (
              <div className="px-5 py-4">
                <TrendChart
                  data={timeseriesChartData(points, range.bucket, ["sessions", "pageviews"] as const)}
                  series={[
                    { key: "sessions", label: "Sessions", color: METRIC_COLORS.sessions },
                    { key: "pageviews", label: "Pageviews", color: METRIC_COLORS.pageviews },
                  ]}
                  ariaLabel={`Sessions and pageviews per ${range.bucket}, ${range.label}`}
                  emptyMessage={`No visits recorded in this period. ${NO_TRAFFIC_HINT}`}
                  height={240}
                />
              </div>
            )}
          </Widget>
        </Card>

        {/* Traffic sources */}
        <Card className="min-w-0">
          <CardHeader
            title="Traffic sources"
            description="Sessions by channel"
            actions={
              <Link href={hrefWithRange("/studio/analytics/sources", range)} className="text-xs font-medium text-zinc-500 hover:text-zinc-900">
                Details
              </Link>
            }
          />
          <Widget result={channels}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState icon="Share2" title="No sessions yet" description={NO_TRAFFIC_HINT} className="py-10" />
              ) : (
                <div className="px-5 py-4">
                  <ShareBar segments={channelSegments(rows)} className="sm:[&_ul]:grid-cols-1" />
                </div>
              )
            }
          </Widget>
        </Card>

        {/* Top pages */}
        <Card className="min-w-0">
          <CardHeader
            title="Top pages"
            description="Most viewed in this period"
            actions={
              <Link href={hrefWithRange("/studio/analytics/pages", range)} className="text-xs font-medium text-zinc-500 hover:text-zinc-900">
                All pages
              </Link>
            }
          />
          <Widget result={pages}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState icon="FileText" title="No pageviews yet" description={NO_TRAFFIC_HINT} className="py-10" />
              ) : (
                <div className="px-5 py-4">
                  <BarList
                    rows={rows.map((p) => ({ key: p.path, label: <span className="font-mono text-[12px]">{p.path}</span>, title: p.title ? `${p.title} (${p.path})` : p.path, value: p.pageviews, secondary: formatNumber(p.visitors) }))}
                    valueLabel="Views"
                    secondaryLabel="Visitors"
                  />
                </div>
              )
            }
          </Widget>
        </Card>

        {/* Recent leads */}
        <Card className="min-w-0">
          <CardHeader
            title="Recent leads"
            description="Latest inquiries"
            actions={
              <Link href="/studio/business/leads" className="text-xs font-medium text-zinc-500 hover:text-zinc-900">
                All leads
              </Link>
            }
          />
          <Widget result={recentLeads}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState
                  icon="Inbox"
                  title="No inquiries yet"
                  description="Leads appear here when someone submits the contact form on the website, or when you add one in Leads & Inquiries."
                  className="py-10"
                />
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {rows.map((lead) => (
                    <li key={lead.id}>
                      <Link href={`/studio/business/leads/${lead.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-zinc-50">
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 truncate text-sm font-medium text-zinc-900">
                            {lead.is_priority && (
                              <>
                                <StudioIcon name="Star" className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-500" />
                                <span className="sr-only">Priority:</span>
                              </>
                            )}
                            <span className="truncate">{lead.full_name}</span>
                          </p>
                          <p className="truncate text-xs text-zinc-500">{[lead.project_type, lead.company].filter(Boolean).join(" · ") || "Project inquiry"}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <StatusBadge status={lead.status} />
                          <time dateTime={lead.created_at} title={formatDateTime(lead.created_at, ctx.tz)} className="text-[11px] text-zinc-500">
                            {timeAgo(lead.created_at)}
                          </time>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )
            }
          </Widget>
        </Card>

        {/* Upcoming */}
        <Card className="min-w-0">
          <CardHeader title="Coming up" description="Follow-ups and project deadlines in the next 7 days" />
          <Widget result={agenda}>
            {(items) =>
              items.length === 0 ? (
                <EmptyState
                  icon="CalendarClock"
                  title="Nothing due this week"
                  description="Follow-ups, lead reminders and project deadlines due within 7 days (or overdue) appear here."
                  className="py-10"
                />
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {items.map((item) => (
                    <AgendaRow key={item.key} item={item} tz={ctx.tz} />
                  ))}
                </ul>
              )
            }
          </Widget>
        </Card>

        {/* Recent short links */}
        <Card className="min-w-0">
          <CardHeader
            title="Recent short links"
            description="Latest short links & tracked QR codes"
            actions={
              <Link href="/studio/website/links" className="text-xs font-medium text-zinc-500 hover:text-zinc-900">
                Manage all
              </Link>
            }
          />
          <Widget result={recentLinks}>
            {(links) =>
              links.length === 0 ? (
                <EmptyState
                  icon="Link2"
                  title="No short links yet"
                  description="Short links and tracked QR codes created from your tools appear here."
                  className="py-10"
                />
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {links.map((link) => (
                    <li key={link.id}>
                      <Link href={`/studio/website/links?q=${encodeURIComponent(link.slug)}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-zinc-50">
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-mono text-xs font-semibold text-zinc-900">/s/{link.slug}</p>
                          <p className="truncate text-[11px] text-zinc-500">
                            {link.domain}
                            {link.creator_email ? ` · ${link.creator_email}` : ""}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <span className="text-xs font-semibold tabular-nums text-zinc-800">
                            {formatNumber(link.click_count)} click{link.click_count === 1 ? "" : "s"}
                          </span>
                          <span className="text-[11px] text-zinc-500">
                            {link.source.toUpperCase()} · {timeAgo(link.created_at)}
                          </span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )
            }
          </Widget>
        </Card>

        {/* Website health */}
        <Card className="min-w-0">
          <CardHeader
            title="Website health"
            description="Latest monitoring checks"
            actions={
              <Link href="/studio/developer/health" className="text-xs font-medium text-zinc-500 hover:text-zinc-900">
                Details
              </Link>
            }
          />
          <Widget result={health}>{(data) => <HealthList data={data} />}</Widget>
        </Card>

        {/* Recent activity */}
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader
            title="Recent activity"
            description="Changes made in the Studio"
            actions={
              <Link href="/studio/developer/activity" className="text-xs font-medium text-zinc-500 hover:text-zinc-900">
                Activity log
              </Link>
            }
          />
          <Widget result={activity}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState icon="History" title="No activity yet" description="Edits, status changes and sign-ins made in the Studio are logged here." className="py-10" />
              ) : (
                <ul className="divide-y divide-zinc-100">
                  {rows.map((row) => (
                    <li key={row.id} className="flex items-start gap-3 px-5 py-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-500">
                        <StudioIcon name="History" className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] text-zinc-800">{row.summary || humanize(row.action.replace(/\./g, " "))}</p>
                        <p className="truncate text-[11px] text-zinc-500">
                          {row.actor_email ?? "System"} · <span className="font-mono">{row.action}</span>
                        </p>
                      </div>
                      <time dateTime={row.created_at} title={formatDateTime(row.created_at, ctx.tz)} className="shrink-0 text-[11px] text-zinc-500">
                        {timeAgo(row.created_at)}
                      </time>
                    </li>
                  ))}
                </ul>
              )
            }
          </Widget>
        </Card>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// Widgets
// ---------------------------------------------------------------------------
function KpiError({ label, message }: { label: string; message: string }) {
  return (
    <div className="rounded-xl border border-red-200 bg-white p-4" role="alert">
      <p className="text-xs font-medium text-zinc-500">{label}</p>
      <p className="mt-2 flex items-start gap-1.5 text-xs text-red-700">
        <StudioIcon name="AlertTriangle" className="mt-px h-3.5 w-3.5 shrink-0" />
        {message}
      </p>
    </div>
  );
}

function PipelineKpi({ data, currency }: { data: Awaited<ReturnType<typeof loadPipeline>>; currency: string }) {
  const total = pickMoney(data.total, currency);
  const weighted = pickMoney(data.weighted, total.currency);
  return (
    <StatCard
      label="Open pipeline"
      icon="Target"
      value={formatCurrency(total.amount, total.currency, { compact: true })}
      hint={
        data.count === 0
          ? "No open opportunities"
          : `${formatCurrency(weighted.amount, weighted.currency, { compact: true })} weighted · ${data.count} open${total.others.length ? ` · + ${otherCurrencies(total.others)}` : ""}`
      }
      href="/studio/business/opportunities"
    />
  );
}

function RevenueKpi({ data, currency }: { data: Awaited<ReturnType<typeof loadRevenue>>; currency: string }) {
  const current = pickMoney(data.current, currency);
  return (
    <StatCard
      label="Revenue collected"
      icon="Wallet"
      value={formatCurrency(current.amount, current.currency, { compact: true })}
      current={current.amount}
      previous={data.previous.get(current.currency) ?? 0}
      hint={current.others.length ? `+ ${otherCurrencies(current.others)}` : "Payments received"}
      href="/studio/business/projects"
    />
  );
}

function OutstandingKpi({ data, currency }: { data: Awaited<ReturnType<typeof loadOutstanding>>; currency: string }) {
  const due = pickMoney(data.outstanding, currency);
  const overdue = data.overdue.get(due.currency) ?? 0;
  const hint =
    overdue > 0
      ? `${formatCurrency(overdue, due.currency, { compact: true })} overdue`
      : data.projects > 0
        ? `Across ${data.projects} project${data.projects === 1 ? "" : "s"}`
        : "Nothing outstanding";
  return (
    <StatCard
      label="Outstanding balance"
      icon="DollarSign"
      value={formatCurrency(due.amount, due.currency, { compact: true })}
      hint={due.others.length ? `${hint} · + ${otherCurrencies(due.others)}` : hint}
      href="/studio/business/projects"
    />
  );
}

const AGENDA_KINDS: Record<AgendaItem["kind"], { icon: StudioIconName; label: string }> = {
  follow_up: { icon: "AlarmClock", label: "Follow-up" },
  lead: { icon: "Inbox", label: "Lead reminder" },
  deadline: { icon: "Briefcase", label: "Project deadline" },
};

function AgendaRow({ item, tz }: { item: AgendaItem; tz: string }) {
  const kind = AGENDA_KINDS[item.kind];
  return (
    <li>
      <Link href={item.href} className="flex items-start gap-3 px-5 py-3 hover:bg-zinc-50">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-600">
          <StudioIcon name={kind.icon} className="h-3.5 w-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-zinc-900">{item.title}</p>
          <p className="truncate text-[11px] text-zinc-500">
            {kind.label} · {item.dateOnly ? formatDate(item.due, tz) : formatDateTime(item.due, tz)}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {item.overdue && (
            <Badge tone="red">
              <StudioIcon name="AlertTriangle" className="h-3 w-3" /> Overdue
            </Badge>
          )}
          {item.high && (
            <Badge tone="amber">
              <StudioIcon name="Flag" className="h-3 w-3" /> High
            </Badge>
          )}
        </div>
      </Link>
    </li>
  );
}

const CHECK_STATUS: Record<WebsiteCheck["status"], { icon: StudioIconName; label: string; tone: "green" | "amber" | "red" }> = {
  up: { icon: "CheckCircle2", label: "Up", tone: "green" },
  degraded: { icon: "AlertTriangle", label: "Degraded", tone: "amber" },
  down: { icon: "XCircle", label: "Down", tone: "red" },
};

function HealthList({ data }: { data: Awaited<ReturnType<typeof loadHealth>> }) {
  const anyCheck = data.checks.some(Boolean);
  return (
    <div>
      {!anyCheck && (
        <p className="border-b border-zinc-100 px-5 py-3 text-xs text-zinc-500">
          No checks have run yet. Results appear after the scheduled monitor runs or when you run a check from Website Health.
        </p>
      )}
      <ul className="divide-y divide-zinc-100">
        {CHECK_TYPES.map(({ type, label }, i) => {
          const check = data.checks[i];
          const status = check ? CHECK_STATUS[check.status] : null;
          return (
            <li key={type} className="flex items-center justify-between gap-3 px-5 py-2.5">
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-zinc-800">{label}</p>
                <p className="truncate text-[11px] text-zinc-500">
                  {check ? (
                    <>
                      {timeAgo(check.checked_at)}
                      {check.response_ms !== null && <span className="tabular-nums"> · {formatNumber(check.response_ms)} ms</span>}
                    </>
                  ) : (
                    "Not checked yet"
                  )}
                </p>
              </div>
              {status ? (
                <Badge tone={status.tone}>
                  <StudioIcon name={status.icon} className="h-3 w-3" /> {status.label}
                </Badge>
              ) : (
                <Badge tone="neutral">
                  <StudioIcon name="Minus" className="h-3 w-3" /> No data
                </Badge>
              )}
            </li>
          );
        })}
      </ul>
      <div className="grid grid-cols-2 border-t border-zinc-100">
        <Link href="/studio/developer/errors" className="flex items-center gap-2 px-5 py-3 hover:bg-zinc-50">
          <StudioIcon name="Bug" className={cn("h-4 w-4", data.openErrors > 0 ? "text-red-600" : "text-zinc-400")} />
          <span className="text-xs text-zinc-600">
            <span className="font-semibold tabular-nums text-zinc-900">{formatNumber(data.openErrors)}</span> open error{data.openErrors === 1 ? "" : "s"}
          </span>
        </Link>
        <Link href="/studio/developer/health" className="flex items-center gap-2 border-l border-zinc-100 px-5 py-3 hover:bg-zinc-50">
          <StudioIcon name="Link2" className={cn("h-4 w-4", data.brokenLinks > 0 ? "text-amber-600" : "text-zinc-400")} />
          <span className="text-xs text-zinc-600">
            <span className="font-semibold tabular-nums text-zinc-900">{formatNumber(data.brokenLinks)}</span> broken link{data.brokenLinks === 1 ? "" : "s"}
          </span>
        </Link>
      </div>
    </div>
  );
}
