import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { requireAdmin } from "@/lib/studio/auth";
import { param, type StudioPageProps } from "@/lib/studio/page";
import { resolveDateRange } from "@/lib/studio/date-range";
import { CONVERSION_EVENTS, eventLabel, formatDateTime, formatNumber, formatPercent, humanize, safeRatio, timeAgo } from "@/lib/studio/format";
import type { EventRow } from "@/lib/studio/types";
import {
  fetchEventDetail,
  fetchEvents,
  fetchSummary,
  fetchTimeseries,
  getAnalyticsContext,
  hrefWithRange,
  settle,
  timeseriesChartData,
  type EventDetail,
  type Loaded,
} from "@/lib/studio/queries/analytics";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, ButtonLink, Card, CardBody, CardHeader, DateRangeFilter, EmptyState, Notice, PageHeader, StatCard, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui";
import { BarList, TrendChart } from "@/components/studio/charts";
import { AnalyticsTabs } from "@/components/studio/analytics/AnalyticsTabs";
import { eventIcon } from "@/components/studio/analytics/events";
import { NO_TRAFFIC_HINT, TrackingOffNotice, Widget, WidgetError } from "@/components/studio/analytics/parts";

export const metadata: Metadata = { title: "Events & conversions" };

/** Same pattern the database enforces for analytics_events.name. */
const eventName = z.string().regex(/^[a-z][a-z0-9_]{1,47}$/);

const CONVERSION_HINTS: Record<(typeof CONVERSION_EVENTS)[number], string> = {
  contact_submit: "Contact form submitted",
  email_click: "mailto: link clicked",
  phone_click: "tel: link clicked",
  hire_me_click: "Hire / contact CTA clicked",
  book_call: "Book a free 30-min call clicked",
};

export default async function EventsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const ctx = await getAnalyticsContext(supabase);
  const range = resolveDateRange(sp, "30d", ctx.tz);
  const requested = param(sp, "event");
  const parsed = requested ? eventName.safeParse(requested) : null;
  const selected = parsed?.success ? parsed.data : null;

  const [events, summary, series, detail] = await Promise.all([
    settle("Events", fetchEvents(supabase, range.from, range.to, 200)),
    settle("Summary", fetchSummary(supabase, range.from, range.to)),
    settle("Conversion trend", fetchTimeseries(supabase, range)),
    selected ? settle("Event detail", fetchEventDetail(supabase, range.from, range.to, selected, 20)) : Promise.resolve(null),
  ]);

  const sessions = summary.ok ? summary.data.sessions : 0;
  const byName = new Map((events.ok ? events.data : []).map((e) => [e.name, e]));

  return (
    <>
      <PageHeader
        title="Events & conversions"
        description={`Clicks, form starts, tool usage and conversions · ${range.label}`}
        actions={<DateRangeFilter defaultKey="30d" />}
      >
        <AnalyticsTabs active="events" range={range} />
      </PageHeader>

      <TrackingOffNotice enabled={ctx.settings.enabled} />

      {requested && !selected && (
        <Notice tone="warning" className="mb-4">
          “{requested.slice(0, 60)}” is not a valid event name.
        </Notice>
      )}

      {/* Conversions */}
      <section aria-labelledby="conversions-heading" className="mb-6">
        <h2 id="conversions-heading" className="mb-2 studio-eyebrow">
          Conversions
        </h2>
        {events.ok ? (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-5">
            <StatCard
              label="Converting sessions"
              icon="Target"
              value={summary.ok ? formatNumber(summary.data.converted_sessions) : "—"}
              hint={summary.ok ? `${formatPercent(safeRatio(summary.data.converted_sessions, sessions))} of ${formatNumber(sessions)} sessions` : "Summary unavailable"}
              className="col-span-2 lg:col-span-1"
            />
            {CONVERSION_EVENTS.map((name) => {
              const row = byName.get(name);
              return (
                <StatCard
                  key={name}
                  label={eventLabel(name)}
                  icon={eventIcon(name)}
                  value={formatNumber(row?.count ?? 0)}
                  hint={row ? `${formatPercent(safeRatio(row.sessions, sessions))} of sessions` : CONVERSION_HINTS[name]}
                  href={hrefWithRange("/studio/analytics/events", range, { event: name })}
                />
              );
            })}
          </div>
        ) : (
          <Card>
            <WidgetError message={events.error} />
          </Card>
        )}
      </section>

      {selected && detail && <EventDetailPanel name={selected} row={byName.get(selected) ?? null} detail={detail} closeHref={hrefWithRange("/studio/analytics/events", range)} />}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Card className="min-w-0">
          <CardHeader title="All events" description="Select an event to see its labels and pages" />
          <Widget result={events}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState
                  icon="MousePointerClick"
                  title="No events in this period"
                  description="Clicks on contact links and CTAs, form starts, tool launches, downloads and Core Web Vitals are recorded automatically as people use the website."
                />
              ) : (
                <EventsTable rows={rows} sessions={sessions} selected={selected} hrefFor={(name) => hrefWithRange("/studio/analytics/events", range, { event: name })} tz={ctx.tz} />
              )
            }
          </Widget>
        </Card>

        <Card className="min-w-0 h-fit">
          <CardHeader title="Converting sessions over time" description={`Sessions with at least one conversion, by ${range.bucket}`} />
          <Widget result={series}>
            {(points) => (
              <CardBody>
                <TrendChart
                  data={timeseriesChartData(points, range.bucket, ["conversions"] as const)}
                  series={[{ key: "conversions", label: "Converting sessions" }]}
                  kind="bar"
                  height={220}
                  ariaLabel={`Converting sessions per ${range.bucket}, ${range.label}`}
                  emptyMessage="No conversions in this period yet."
                />
              </CardBody>
            )}
          </Widget>
        </Card>
      </div>
    </>
  );
}

function EventsTable({
  rows,
  sessions,
  selected,
  hrefFor,
  tz,
}: {
  rows: EventRow[];
  sessions: number;
  selected: string | null;
  hrefFor: (name: string) => string;
  tz: string;
}) {
  const conversions = new Set<string>(CONVERSION_EVENTS);
  return (
    <Table>
      <caption className="sr-only">Events by count</caption>
      <THead>
        <tr>
          <TH>Event</TH>
          <TH align="right">Count</TH>
          <TH align="right" className="hidden sm:table-cell">
            Sessions
          </TH>
          <TH align="right" className="hidden md:table-cell">
            Visitors
          </TH>
          <TH align="right" className="hidden lg:table-cell" title="Share of all sessions in the period">
            % sessions
          </TH>
          <TH align="right" className="hidden md:table-cell">
            Last seen
          </TH>
        </tr>
      </THead>
      <TBody>
        {rows.map((e) => (
          <TR key={e.name} className={e.name === selected ? "bg-zinc-50" : undefined}>
            <TD className="py-2.5">
              <Link href={hrefFor(e.name)} scroll={false} className="group flex min-w-0 items-center gap-2" aria-current={e.name === selected ? "true" : undefined}>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-600">
                  <StudioIcon name={eventIcon(e.name)} className="h-3.5 w-3.5" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-zinc-900 group-hover:underline">{eventLabel(e.name)}</span>
                  <span className="block truncate font-mono text-[11px] text-zinc-500">
                    {e.name}
                    {e.category ? ` · ${humanize(e.category)}` : ""}
                  </span>
                </span>
                {conversions.has(e.name) && (
                  <Badge tone="green" className="ml-1 hidden sm:inline-flex">
                    <StudioIcon name="Target" className="h-3 w-3" /> Conversion
                  </Badge>
                )}
              </Link>
            </TD>
            <TD align="right" className="py-2.5 font-medium text-zinc-900">
              {formatNumber(e.count)}
            </TD>
            <TD align="right" className="hidden py-2.5 sm:table-cell">
              {formatNumber(e.sessions)}
            </TD>
            <TD align="right" className="hidden py-2.5 md:table-cell">
              {formatNumber(e.visitors)}
            </TD>
            <TD align="right" className="hidden py-2.5 lg:table-cell">
              {formatPercent(safeRatio(e.sessions, sessions))}
            </TD>
            <TD align="right" className="hidden whitespace-nowrap py-2.5 text-xs text-zinc-500 md:table-cell">
              <time dateTime={e.last_at} title={formatDateTime(e.last_at, tz)}>
                {timeAgo(e.last_at)}
              </time>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}

function EventDetailPanel({
  name,
  row,
  detail,
  closeHref,
}: {
  name: string;
  row: EventRow | null;
  detail: Loaded<EventDetail>;
  closeHref: string;
}) {
  return (
    <Card className="mb-6 min-w-0">
      <CardHeader
        title={
          <span className="inline-flex items-center gap-2">
            <StudioIcon name={eventIcon(name)} className="h-4 w-4 text-zinc-500" />
            {eventLabel(name)}
            <span className="font-mono text-xs font-normal text-zinc-500">{name}</span>
          </span>
        }
        description={row ? `${formatNumber(row.count)} times · ${formatNumber(row.sessions)} sessions · ${formatNumber(row.visitors)} visitors` : "Not recorded in this period"}
        actions={
          <ButtonLink href={closeHref} variant="ghost" size="sm" scroll={false}>
            <StudioIcon name="X" className="h-3.5 w-3.5" /> Close
          </ButtonLink>
        }
      />
      <Widget result={detail}>
        {(data) =>
          data.by_label.length === 0 && data.by_path.length === 0 ? (
            <EmptyState icon="MousePointerClick" title="No occurrences in this period" description={`Try a longer date range. ${NO_TRAFFIC_HINT}`} className="py-8" />
          ) : (
            <div className="grid gap-x-8 gap-y-6 px-5 py-4 lg:grid-cols-2">
              <div className="min-w-0">
                <h3 className="mb-2 text-xs font-medium text-zinc-600">{name === "web_vital" ? "By metric" : "By label"}</h3>
                <BarList
                  rows={data.by_label.map((r) => ({ key: r.key, label: r.key, value: Number(r.count) || 0, secondary: formatNumber(r.visitors) }))}
                  valueLabel="Count"
                  secondaryLabel="Visitors"
                />
              </div>
              <div className="min-w-0">
                <h3 className="mb-2 text-xs font-medium text-zinc-600">By page</h3>
                <BarList
                  rows={data.by_path.map((r) => ({ key: r.key, label: <span className="font-mono text-[12px]">{r.key}</span>, title: r.key, value: Number(r.count) || 0, secondary: formatNumber(r.visitors) }))}
                  valueLabel="Count"
                  secondaryLabel="Visitors"
                />
              </div>
            </div>
          )
        }
      </Widget>
    </Card>
  );
}
