import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { resolveDateRange } from "@/lib/studio/date-range";
import { countryName, formatDuration, formatNumber, formatPercent, formatValue } from "@/lib/studio/format";
import {
  bounceRate,
  conversionRate,
  engagementRate,
  fetchBreakdown,
  fetchPages,
  fetchSummary,
  fetchTimeseries,
  getAnalyticsContext,
  hrefWithRange,
  settle,
  timeseriesChartData,
} from "@/lib/studio/queries/analytics";
import { Card, CardBody, CardHeader, DateRangeFilter, EmptyState, PageHeader, StatCard } from "@/components/studio/ui";
import { BarList, ENTITY_COLORS, ShareBar, TrendChart } from "@/components/studio/charts";
import { AnalyticsTabs } from "@/components/studio/analytics/AnalyticsTabs";
import { CardLink } from "@/components/studio/analytics/CardLink";
import { Country, METRIC_COLORS, channelLabel, deviceSegments } from "@/components/studio/analytics/labels";
import { NO_TRAFFIC_HINT, PrivacyNote, TrackingOffNotice, Widget, WidgetError } from "@/components/studio/analytics/parts";

export const metadata: Metadata = { title: "Analytics" };

export default async function AnalyticsOverviewPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const ctx = await getAnalyticsContext(supabase);
  const range = resolveDateRange(sp, "30d", ctx.tz);

  const [summary, previous, series, channels, pages, devices, countries] = await Promise.all([
    settle("Summary", fetchSummary(supabase, range.from, range.to)),
    settle("Previous period", fetchSummary(supabase, range.prevFrom, range.prevTo)),
    settle("Traffic trend", fetchTimeseries(supabase, range)),
    settle("Channels", fetchBreakdown(supabase, range.from, range.to, "channel", 10)),
    settle("Top pages", fetchPages(supabase, range.from, range.to, 8)),
    settle("Devices", fetchBreakdown(supabase, range.from, range.to, "device", 10)),
    settle("Countries", fetchBreakdown(supabase, range.from, range.to, "country", 8)),
  ]);

  const prev = previous.ok ? previous.data : null;
  const optional = (v: number | null) => v ?? undefined;

  return (
    <>
      <PageHeader
        title="Analytics"
        description={`First-party, cookieless website analytics · ${range.label}`}
        actions={<DateRangeFilter defaultKey="30d" />}
      >
        <AnalyticsTabs active="overview" range={range} />
      </PageHeader>

      <TrackingOffNotice enabled={ctx.settings.enabled} />

      {summary.ok ? (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          <StatCard label="Visitors" icon="Users" value={formatNumber(summary.data.visitors)} current={summary.data.visitors} previous={prev?.visitors} />
          <StatCard
            label="New visitors"
            icon="Sparkles"
            value={formatNumber(summary.data.new_visitors)}
            current={summary.data.new_visitors}
            previous={prev?.new_visitors}
            hint={summary.data.visitors ? `${formatPercent(summary.data.new_visitors / summary.data.visitors)} of visitors` : undefined}
          />
          <StatCard label="Sessions" icon="Activity" value={formatNumber(summary.data.sessions)} current={summary.data.sessions} previous={prev?.sessions} />
          <StatCard label="Pageviews" icon="Eye" value={formatNumber(summary.data.pageviews)} current={summary.data.pageviews} previous={prev?.pageviews} />
          <StatCard
            label="Pages / session"
            icon="Layers"
            value={formatValue(summary.data.pages_per_session, "decimal")}
            current={summary.data.pages_per_session}
            previous={prev?.pages_per_session}
          />
          <StatCard
            label="Avg. engaged time"
            icon="Clock"
            value={formatDuration(summary.data.avg_engaged_seconds)}
            current={summary.data.avg_engaged_seconds}
            previous={prev?.avg_engaged_seconds}
            hint="Visible time per session"
          />
          <StatCard
            label="Engagement rate"
            icon="Zap"
            value={formatPercent(engagementRate(summary.data))}
            current={optional(engagementRate(summary.data))}
            previous={prev ? optional(engagementRate(prev)) : undefined}
            hint="10s+, 2+ pages or a conversion"
          />
          <StatCard
            label="Bounce rate"
            icon="ArrowDownRight"
            value={formatPercent(bounceRate(summary.data))}
            current={optional(bounceRate(summary.data))}
            previous={prev ? optional(bounceRate(prev)) : undefined}
            invert
            hint="Sessions that were not engaged"
          />
          <StatCard
            label="Conversions"
            icon="Target"
            value={formatNumber(summary.data.converted_sessions)}
            current={summary.data.converted_sessions}
            previous={prev?.converted_sessions}
            hint={`${formatPercent(conversionRate(summary.data))} conversion rate`}
            href={hrefWithRange("/studio/analytics/events", range)}
          />
        </div>
      ) : (
        <Card className="mb-6">
          <WidgetError message={summary.error} />
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader title="Traffic over time" description={`Visitors, sessions and pageviews by ${range.bucket}`} />
          <Widget result={series}>
            {(points) => (
              <CardBody>
                <TrendChart
                  data={timeseriesChartData(points, range.bucket, ["sessions", "pageviews", "visitors"] as const)}
                  series={[
                    { key: "sessions", label: "Sessions", color: METRIC_COLORS.sessions },
                    { key: "pageviews", label: "Pageviews", color: METRIC_COLORS.pageviews },
                    { key: "visitors", label: "Visitors", color: METRIC_COLORS.visitors },
                  ]}
                  ariaLabel={`Visitors, sessions and pageviews per ${range.bucket}, ${range.label}`}
                  emptyMessage={`No visits recorded in this period. ${NO_TRAFFIC_HINT}`}
                  height={260}
                />
              </CardBody>
            )}
          </Widget>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Channels" description="Sessions by acquisition channel" actions={<CardLink href={hrefWithRange("/studio/analytics/sources", range)}>Sources</CardLink>} />
          <Widget result={channels}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState icon="Share2" title="No sessions yet" description={NO_TRAFFIC_HINT} className="py-10" />
              ) : (
                <CardBody>
                  <BarList
                    rows={rows.map((r) => ({
                      key: r.key,
                      label: channelLabel(r.key),
                      value: r.sessions,
                      secondary: formatPercent(r.sessions ? r.engaged_sessions / r.sessions : null),
                    }))}
                    valueLabel="Sessions"
                    secondaryLabel="Engaged"
                  />
                </CardBody>
              )
            }
          </Widget>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Top pages" description="Most viewed pages" actions={<CardLink href={hrefWithRange("/studio/analytics/pages", range)}>All pages</CardLink>} />
          <Widget result={pages}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState icon="FileText" title="No pageviews yet" description={NO_TRAFFIC_HINT} className="py-10" />
              ) : (
                <CardBody>
                  <BarList
                    rows={rows.map((p) => ({
                      key: p.path,
                      label: <span className="font-mono text-[12px]">{p.path}</span>,
                      title: p.title ? `${p.title} (${p.path})` : p.path,
                      value: p.pageviews,
                      secondary: formatNumber(p.visitors),
                    }))}
                    valueLabel="Views"
                    secondaryLabel="Visitors"
                  />
                </CardBody>
              )
            }
          </Widget>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Audience" description="Device mix and new vs returning visitors" actions={<CardLink href={hrefWithRange("/studio/analytics/devices", range)}>Devices</CardLink>} />
          <CardBody className="space-y-6">
            <div>
              <h3 className="mb-2 text-xs font-medium text-zinc-600">Devices (sessions)</h3>
              {devices.ok ? <ShareBar segments={deviceSegments(devices.data)} /> : <WidgetError message={devices.error} className="m-0" />}
            </div>
            <div>
              <h3 className="mb-2 text-xs font-medium text-zinc-600">New vs returning (visitors)</h3>
              {summary.ok ? (
                <ShareBar
                  segments={[
                    { key: "new", label: "New", value: summary.data.new_visitors, color: ENTITY_COLORS.new! },
                    {
                      key: "returning",
                      label: "Returning",
                      value: Math.max(summary.data.visitors - summary.data.new_visitors, 0),
                      color: ENTITY_COLORS.returning!,
                    },
                  ]}
                />
              ) : (
                <WidgetError message={summary.error} className="m-0" />
              )}
            </div>
          </CardBody>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Top countries" description="Sessions by visitor country" actions={<CardLink href={hrefWithRange("/studio/analytics/geo", range)}>Geography</CardLink>} />
          <Widget result={countries}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState icon="Globe2" title="No location data yet" description={NO_TRAFFIC_HINT} className="py-10" />
              ) : (
                <CardBody>
                  <BarList
                    rows={rows.map((r) => ({ key: r.key, label: <Country code={r.key} />, title: countryName(r.key), value: r.sessions, secondary: formatNumber(r.visitors) }))}
                    valueLabel="Sessions"
                    secondaryLabel="Visitors"
                  />
                </CardBody>
              )
            }
          </Widget>
        </Card>
      </div>

      <div className="mt-6">
        <PrivacyNote>
          Visitors are counted with random, first-party IDs — no cookies, fingerprinting or IP addresses are stored. Location is country / region level
          from the hosting edge.
        </PrivacyNote>
      </div>
    </>
  );
}
