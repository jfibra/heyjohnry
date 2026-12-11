import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { resolveDateRange } from "@/lib/studio/date-range";
import { formatDuration, formatNumber, formatTime, timeAgo } from "@/lib/studio/format";
import type { LiveReport } from "@/lib/studio/types";
import { fetchLive, getAnalyticsContext, settle } from "@/lib/studio/queries/analytics";
import { StudioIcon } from "@/components/studio/icons";
import { AutoRefresh, Badge, Card, CardBody, CardHeader, EmptyState, PageHeader, StatCard, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui";
import { BarList, TrendChart } from "@/components/studio/charts";
import { AnalyticsTabs } from "@/components/studio/analytics/AnalyticsTabs";
import { Channel, Country, Device, METRIC_COLORS, PathText } from "@/components/studio/analytics/labels";
import { PrivacyNote, TrackingOffNotice, WidgetError } from "@/components/studio/analytics/parts";

export const metadata: Metadata = { title: "Live visitors" };

const minuteFormat = (tz: string) => new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" });

function perMinuteData(report: LiveReport, tz: string) {
  const fmt = minuteFormat(tz);
  return report.last_30_minutes.map((m) => {
    const label = fmt.format(new Date(m.minute));
    return { label, tooltipLabel: label, pageviews: Number(m.pageviews) || 0 };
  });
}

export default async function LiveVisitorsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const ctx = await getAnalyticsContext(supabase);
  const range = resolveDateRange(sp, "30d", ctx.tz);
  const live = await settle("Live visitors", fetchLive(supabase, ctx.liveWindow));

  return (
    <>
      <PageHeader
        title="Live visitors"
        description={`Anonymous sessions active in the last ${ctx.liveWindow} minute${ctx.liveWindow === 1 ? "" : "s"}. Refreshes every 15 seconds.`}
        actions={<AutoRefresh seconds={15} />}
      >
        <AnalyticsTabs active="live" range={range} />
      </PageHeader>

      <TrackingOffNotice enabled={ctx.settings.enabled} />

      {!live.ok ? (
        <Card>
          <WidgetError message={live.error} />
        </Card>
      ) : (
        <LiveBody report={live.data} tz={ctx.tz} />
      )}

      <div className="mt-6">
        <PrivacyNote>
          Live data is anonymous: each visitor is a random ID created in their browser. No names, IP addresses or precise locations are collected.
          Change the activity window in Settings → Analytics.
        </PrivacyNote>
      </div>
    </>
  );
}

function LiveBody({ report, tz }: { report: LiveReport; tz: string }) {
  const generated = new Date(report.generated_at).getTime();
  const pageviews30 = report.last_30_minutes.reduce((sum, m) => sum + (Number(m.pageviews) || 0), 0);
  const conversions = report.sessions.filter((s) => s.has_conversion).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Active visitors"
          icon="Radio"
          value={
            <span className="inline-flex items-center gap-2">
              {report.active_visitors > 0 && <span aria-hidden className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#0aac23]" />}
              {formatNumber(report.active_visitors)}
            </span>
          }
          hint={`Last ${report.window_minutes} min`}
        />
        <StatCard label="Active sessions" icon="Activity" value={formatNumber(report.active_sessions)} hint="Tabs still open" />
        <StatCard label="Pageviews" icon="Eye" value={formatNumber(pageviews30)} hint="Last 30 minutes" />
        <StatCard label="Converted sessions" icon="Target" value={formatNumber(conversions)} hint="Among active sessions" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="min-w-0">
          <CardHeader title="Pageviews per minute" description="Last 30 minutes" />
          <CardBody>
            <TrendChart
              data={perMinuteData(report, tz)}
              series={[{ key: "pageviews", label: "Pageviews", color: METRIC_COLORS.pageviews }]}
              kind="bar"
              height={200}
              ariaLabel="Pageviews per minute over the last 30 minutes"
              emptyMessage="No pageviews in the last 30 minutes."
            />
          </CardBody>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Pages being viewed" description="Current page of active sessions" />
          {report.pages.length === 0 ? (
            <EmptyState icon="FileText" title="Nobody is browsing right now" description="Pages appear here while visitors are on the website." className="py-10" />
          ) : (
            <CardBody>
              <BarList
                rows={report.pages.map((p) => ({
                  key: p.path ?? "(unknown)",
                  label: <span className="font-mono text-[12px]">{p.path ?? "(unknown)"}</span>,
                  title: p.title ? `${p.title} (${p.path})` : (p.path ?? "Unknown page"),
                  value: Number(p.sessions) || 0,
                }))}
                valueLabel="Sessions"
              />
            </CardBody>
          )}
        </Card>
      </div>

      <Card className="min-w-0">
        <CardHeader
          title="Active sessions"
          description={report.sessions.length >= 100 ? "Showing the 100 most recently active sessions" : "Most recently active first"}
        />
        {report.sessions.length === 0 ? (
          <EmptyState
            icon="Radio"
            title="No one is on the website right now"
            description={`Sessions with activity in the last ${report.window_minutes} minutes appear here automatically. Keep this page open — it refreshes every 15 seconds.`}
          />
        ) : (
          <Table>
            <caption className="sr-only">Active anonymous sessions</caption>
            <THead>
              <tr>
                <TH>Current page</TH>
                <TH className="hidden lg:table-cell">Landing page</TH>
                <TH>Source</TH>
                <TH className="hidden md:table-cell">Location</TH>
                <TH className="hidden xl:table-cell">Device</TH>
                <TH align="right">Pages</TH>
                <TH align="right" className="hidden sm:table-cell">
                  Time on site
                </TH>
                <TH align="right">Started</TH>
                <TH>
                  <span className="sr-only">Journey</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {report.sessions.map((s) => {
                const seconds = (new Date(s.last_activity_at).getTime() - new Date(s.started_at).getTime()) / 1000;
                return (
                  <TR key={s.id}>
                    <TD className="max-w-[240px] py-2.5">
                      <PathText path={s.current_path} className="text-zinc-900" />
                      <span className="mt-0.5 flex flex-wrap items-center gap-1">
                        {s.is_returning ? <Badge tone="violet">Returning</Badge> : <Badge tone="blue">New</Badge>}
                        {s.has_conversion && (
                          <Badge tone="green">
                            <StudioIcon name="Target" className="h-3 w-3" /> Converted
                          </Badge>
                        )}
                      </span>
                    </TD>
                    <TD className="hidden max-w-[200px] py-2.5 lg:table-cell">
                      <PathText path={s.landing_path} />
                    </TD>
                    <TD className="max-w-[180px] py-2.5 text-[13px]">
                      <Channel channel={s.channel} referrer={s.referrer_domain} />
                    </TD>
                    <TD className="hidden max-w-[180px] py-2.5 text-[13px] md:table-cell">
                      <Country code={s.country} region={s.region} />
                    </TD>
                    <TD className="hidden max-w-[200px] py-2.5 text-[13px] xl:table-cell">
                      <Device type={s.device_type} browser={s.browser} os={s.os} />
                    </TD>
                    <TD align="right" className="py-2.5">
                      {formatNumber(s.pageview_count)}
                    </TD>
                    <TD align="right" className="hidden py-2.5 sm:table-cell">
                      {formatDuration(seconds)}
                    </TD>
                    <TD align="right" className="whitespace-nowrap py-2.5 text-xs text-zinc-500">
                      <time dateTime={s.started_at} title={formatTime(s.started_at, tz)}>
                        {timeAgo(s.started_at, generated)}
                      </time>
                    </TD>
                    <TD className="py-2.5 text-right">
                      <Link href={`/studio/analytics/sessions/${s.id}`} className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600 hover:text-zinc-900">
                        Journey <StudioIcon name="ArrowRight" className="h-3 w-3" />
                      </Link>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
