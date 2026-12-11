import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { param, type StudioPageProps } from "@/lib/studio/page";
import { resolveDateRange } from "@/lib/studio/date-range";
import { formatDateTime, formatDuration, formatNumber, formatTime } from "@/lib/studio/format";
import type { SessionRow } from "@/lib/studio/types";
import { fetchSessions, getAnalyticsContext, hrefWithRange, settle } from "@/lib/studio/queries/analytics";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, Card, CardHeader, DateRangeFilter, EmptyState, PageHeader, Pagination, Table, TBody, TD, TH, THead, TR, pageFromParams } from "@/components/studio/ui";
import { AnalyticsTabs } from "@/components/studio/analytics/AnalyticsTabs";
import { Channel, Country, Device, PathText } from "@/components/studio/analytics/labels";
import { NO_TRAFFIC_HINT, PrivacyNote, SegmentLinks, TrackingOffNotice, WidgetError } from "@/components/studio/analytics/parts";

export const metadata: Metadata = { title: "Visitor journeys" };

const PAGE_SIZE = 25;

export default async function SessionsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const ctx = await getAnalyticsContext(supabase);
  const range = resolveDateRange(sp, "30d", ctx.tz);
  const convertedOnly = param(sp, "converted") === "1";
  const page = pageFromParams(sp);

  const result = await settle(
    "Sessions",
    fetchSessions(supabase, range.from, range.to, { limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE, convertedOnly })
  );

  return (
    <>
      <PageHeader title="Visitor journeys" description={`Individual anonymous sessions and the pages they visited · ${range.label}`} actions={<DateRangeFilter defaultKey="30d" />}>
        <AnalyticsTabs active="sessions" range={range} />
      </PageHeader>

      <TrackingOffNotice enabled={ctx.settings.enabled} />

      <Card className="min-w-0">
        <CardHeader
          title={convertedOnly ? "Converted sessions" : "All sessions"}
          description={result.ok ? `${formatNumber(result.data.total)} session${result.data.total === 1 ? "" : "s"} · newest first` : undefined}
          actions={
            <SegmentLinks
              label="Session filter"
              items={[
                { label: "All", href: hrefWithRange("/studio/analytics/sessions", range), active: !convertedOnly },
                { label: "Converted", href: hrefWithRange("/studio/analytics/sessions", range, { converted: 1 }), active: convertedOnly },
              ]}
            />
          }
        />
        {!result.ok ? (
          <WidgetError message={result.error} />
        ) : (
          <>
            {result.data.rows.length === 0 ? (
              <EmptyState
                icon="Route"
                title={page > 1 && result.data.total > 0 ? "No more sessions" : convertedOnly ? "No converted sessions in this period" : "No sessions in this period"}
                description={
                  page > 1 && result.data.total > 0
                    ? "This page is past the end of the list."
                    : convertedOnly
                      ? "A session counts as converted when the visitor submits the contact form or clicks an email, phone or Hire Me link."
                      : NO_TRAFFIC_HINT
                }
              />
            ) : (
              <SessionsTable rows={result.data.rows} tz={ctx.tz} />
            )}
            <Pagination page={page} pageSize={PAGE_SIZE} total={result.data.total} basePath="/studio/analytics/sessions" searchParams={sp} />
          </>
        )}
      </Card>

      <div className="mt-6">
        <PrivacyNote>
          Sessions are anonymous. A name is shown on a journey only when that visitor submitted the contact form themselves.
        </PrivacyNote>
      </div>
    </>
  );
}

function SessionsTable({ rows, tz }: { rows: SessionRow[]; tz: string }) {
  return (
    <Table>
      <caption className="sr-only">Sessions, newest first</caption>
      <THead>
        <tr>
          <TH>Started</TH>
          <TH>Landing page</TH>
          <TH align="right">Pages</TH>
          <TH align="right" className="hidden sm:table-cell" title="Visible time across all pages">
            Engaged
          </TH>
          <TH className="hidden md:table-cell">Source</TH>
          <TH className="hidden lg:table-cell">Location</TH>
          <TH className="hidden xl:table-cell">Device</TH>
          <TH>
            <span className="sr-only">Journey</span>
          </TH>
        </tr>
      </THead>
      <TBody>
        {rows.map((s) => (
          <TR key={s.id}>
            <TD className="whitespace-nowrap py-2.5 text-[13px]">
              <time dateTime={s.started_at} title={formatDateTime(s.started_at, tz)} className="text-zinc-900">
                {formatDateTime(s.started_at, tz).replace(/, \d{4}/, "")}
              </time>
              <span className="mt-0.5 flex flex-wrap gap-1">
                {s.is_returning ? <Badge tone="violet">Returning</Badge> : <Badge tone="blue">New</Badge>}
                {s.has_conversion && (
                  <Badge tone="green">
                    <StudioIcon name="Target" className="h-3 w-3" /> Converted
                  </Badge>
                )}
              </span>
            </TD>
            <TD className="max-w-[220px] py-2.5">
              <PathText path={s.landing_path} />
              {s.exit_path && s.exit_path !== s.landing_path && (
                <span className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] text-zinc-500">
                  <StudioIcon name="ArrowRight" className="h-3 w-3 shrink-0" />
                  <span className="truncate font-mono" title={`Exit: ${s.exit_path}`}>
                    {s.exit_path}
                  </span>
                </span>
              )}
            </TD>
            <TD align="right" className="py-2.5">
              {formatNumber(s.pageview_count)}
            </TD>
            <TD align="right" className="hidden py-2.5 sm:table-cell" title={`Last activity ${formatTime(s.last_activity_at, tz)}`}>
              {formatDuration(Number(s.engaged_ms) / 1000)}
            </TD>
            <TD className="hidden max-w-[180px] py-2.5 text-[13px] md:table-cell">
              <Channel channel={s.channel} referrer={s.referrer_domain} />
              {s.utm_campaign && <span className="block truncate text-[11px] text-zinc-500">Campaign: {s.utm_campaign}</span>}
            </TD>
            <TD className="hidden max-w-[180px] py-2.5 text-[13px] lg:table-cell">
              <Country code={s.country} region={s.region} />
            </TD>
            <TD className="hidden max-w-[200px] py-2.5 text-[13px] xl:table-cell">
              <Device type={s.device_type} browser={s.browser} os={s.os} />
            </TD>
            <TD className="py-2.5 text-right">
              <Link href={`/studio/analytics/sessions/${s.id}`} className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium text-zinc-600 hover:text-zinc-900">
                Journey <StudioIcon name="ArrowRight" className="h-3 w-3" />
              </Link>
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
