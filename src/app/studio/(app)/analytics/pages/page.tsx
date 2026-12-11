import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import { oneOf, type StudioPageProps } from "@/lib/studio/page";
import { resolveDateRange } from "@/lib/studio/date-range";
import { formatDuration, formatNumber, formatPercent, humanize, toNumber } from "@/lib/studio/format";
import type { PageRow } from "@/lib/studio/types";
import { fetchBreakdown, fetchPages, fetchWebVitals, getAnalyticsContext, settle } from "@/lib/studio/queries/analytics";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, Card, CardBody, CardHeader, DateRangeFilter, EmptyState, FilterSelect, PageHeader, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui";
import { BarList } from "@/components/studio/charts";
import { AnalyticsTabs } from "@/components/studio/analytics/AnalyticsTabs";
import { isSitePath } from "@/components/studio/analytics/labels";
import { NO_TRAFFIC_HINT, TrackingOffNotice, Widget } from "@/components/studio/analytics/parts";
import { VITALS_FOOTNOTE, WebVitalsList } from "@/components/studio/analytics/WebVitals";

export const metadata: Metadata = { title: "Pages & engagement" };

const CONTENT_TYPES = ["home", "project", "post", "tool", "service", "page"] as const;
const CONTENT_LABELS: Record<(typeof CONTENT_TYPES)[number], string> = {
  home: "Homepage",
  project: "Portfolio projects",
  post: "Blog posts",
  tool: "Developer tools",
  service: "Services",
  page: "Other pages",
};
const PAGE_LIMIT = 100;

export default async function PagesPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const ctx = await getAnalyticsContext(supabase);
  const range = resolveDateRange(sp, "30d", ctx.tz);
  const type = oneOf(sp, "type", CONTENT_TYPES) ?? null;

  const [pages, entries, exits, vitals] = await Promise.all([
    settle("Pages", fetchPages(supabase, range.from, range.to, PAGE_LIMIT, type)),
    settle("Entry pages", fetchBreakdown(supabase, range.from, range.to, "landing_path", 10)),
    settle("Exit pages", fetchBreakdown(supabase, range.from, range.to, "exit_path", 10)),
    settle("Core Web Vitals", fetchWebVitals(supabase, range.from, range.to)),
  ]);

  return (
    <>
      <PageHeader
        title="Pages & engagement"
        description={`Views, reading time, scroll depth and real-user performance · ${range.label}`}
        actions={<DateRangeFilter defaultKey="30d" />}
      >
        <AnalyticsTabs active="pages" range={range} />
      </PageHeader>

      <TrackingOffNotice enabled={ctx.settings.enabled} />

      <div className="space-y-4">
        <Card className="min-w-0">
          <CardHeader
            title={type ? CONTENT_LABELS[type] : "All pages"}
            description={`Top ${PAGE_LIMIT} pages by views. Time and scroll are averages of the visits that reported them.`}
            actions={
              <FilterSelect
                param="type"
                label="Content type"
                allLabel="All content types"
                options={CONTENT_TYPES.map((t) => ({ value: t, label: CONTENT_LABELS[t] }))}
              />
            }
          />
          <Widget result={pages}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState
                  icon="FileText"
                  title={type ? `No ${CONTENT_LABELS[type].toLowerCase()} viewed in this period` : "No pageviews in this period"}
                  description={NO_TRAFFIC_HINT}
                />
              ) : (
                <PagesTable rows={rows} />
              )
            }
          </Widget>
        </Card>

        <div className="grid gap-4 lg:grid-cols-2">
          <Card className="min-w-0">
            <CardHeader title="Entry pages" description="Where sessions start" />
            <Widget result={entries}>
              {(rows) => (
                <CardBody>
                  <BarList
                    rows={rows.map((r) => ({
                      key: r.key,
                      label: <span className="font-mono text-[12px]">{r.key}</span>,
                      title: r.key,
                      value: r.sessions,
                      secondary: formatPercent(r.sessions ? 1 - r.engaged_sessions / r.sessions : null),
                    }))}
                    valueLabel="Entries"
                    secondaryLabel="Bounce"
                    emptyMessage="No sessions in this period yet."
                  />
                </CardBody>
              )}
            </Widget>
          </Card>

          <Card className="min-w-0">
            <CardHeader title="Exit pages" description="Last page viewed in a session" />
            <Widget result={exits}>
              {(rows) => (
                <CardBody>
                  <BarList
                    rows={rows.map((r) => ({ key: r.key, label: <span className="font-mono text-[12px]">{r.key}</span>, title: r.key, value: r.sessions }))}
                    valueLabel="Exits"
                    emptyMessage="No sessions in this period yet."
                  />
                </CardBody>
              )}
            </Widget>
          </Card>
        </div>

        <Card className="min-w-0">
          <CardHeader title="Core Web Vitals" description="Real-user performance (p75) measured in visitors' browsers" />
          <Widget result={vitals}>{(rows) => <WebVitalsList rows={rows} />}</Widget>
          <p className="border-t border-zinc-100 px-5 py-3 text-[11px] text-zinc-500">{VITALS_FOOTNOTE}</p>
        </Card>
      </div>
    </>
  );
}

function PagesTable({ rows }: { rows: PageRow[] }) {
  return (
    <Table>
      <caption className="sr-only">Pages by views</caption>
      <THead>
        <tr>
          <TH>Page</TH>
          <TH align="right">Views</TH>
          <TH align="right" className="hidden sm:table-cell">
            Visitors
          </TH>
          <TH align="right" className="hidden md:table-cell" title="Average visible time on the page">
            Avg. time
          </TH>
          <TH align="right" className="hidden md:table-cell" title="Average maximum scroll depth">
            Scroll
          </TH>
          <TH align="right" className="hidden lg:table-cell" title="Sessions that started on this page">
            Entries
          </TH>
          <TH align="right" className="hidden lg:table-cell" title="Sessions that ended on this page">
            Exits
          </TH>
        </tr>
      </THead>
      <TBody>
        {rows.map((p) => (
          <TR key={p.path}>
            <TD className="max-w-[320px] py-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-zinc-900" title={p.title ?? p.path}>
                    {p.title || p.path}
                  </p>
                  <p className="flex min-w-0 items-center gap-1.5">
                    <span className="truncate font-mono text-[11px] text-zinc-500" title={p.path}>
                      {p.path}
                    </span>
                    {p.content_type && <Badge className="hidden sm:inline-flex">{humanize(p.content_type)}</Badge>}
                  </p>
                </div>
                {isSitePath(p.path) && (
                  <a href={p.path} target="_blank" rel="noopener noreferrer" className="ml-auto shrink-0 text-zinc-400 hover:text-zinc-700" title="Open on the website">
                    <StudioIcon name="ExternalLink" className="h-3.5 w-3.5" />
                    <span className="sr-only">Open {p.path} on the website</span>
                  </a>
                )}
              </div>
            </TD>
            <TD align="right" className="py-2.5 font-medium text-zinc-900">
              {formatNumber(p.pageviews)}
            </TD>
            <TD align="right" className="hidden py-2.5 sm:table-cell">
              {formatNumber(p.visitors)}
            </TD>
            <TD align="right" className="hidden py-2.5 md:table-cell">
              {p.avg_seconds === null ? "—" : formatDuration(toNumber(p.avg_seconds))}
            </TD>
            <TD align="right" className="hidden py-2.5 md:table-cell">
              {p.avg_scroll === null ? "—" : `${Math.round(toNumber(p.avg_scroll))}%`}
            </TD>
            <TD align="right" className="hidden py-2.5 lg:table-cell">
              {formatNumber(p.entrances)}
            </TD>
            <TD align="right" className="hidden py-2.5 lg:table-cell">
              {formatNumber(p.exits)}
            </TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
