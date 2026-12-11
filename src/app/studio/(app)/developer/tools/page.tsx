import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { param, type StudioPageProps } from "@/lib/studio/page";
import { rangeQuery, resolveDateRange, type DateRange } from "@/lib/studio/date-range";
import { CHANNEL_LABELS, formatDuration, formatNumber, formatPercent, humanize } from "@/lib/studio/format";
import type { AdminSession } from "@/lib/studio/auth";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, ButtonLink, Card, CardBody, CardHeader, EmptyState, Notice, PageHeader, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { DateRangeFilter } from "@/components/studio/ui/filters";
import { StatCard } from "@/components/studio/ui/stat";
import { BarList, TrendChart } from "@/components/studio/charts";
import { SLUG, loadToolDetail, loadToolsOverview } from "./data";

export const metadata: Metadata = { title: "Tool Performance" };

const PRIVACY_NOTE =
  "Only page views, launches (first interaction) and button verbs such as “copy” or “download” are recorded — never what visitors type, paste or upload.";

export default async function ToolPerformancePage({ searchParams }: StudioPageProps) {
  const session = await requireAdmin();
  const sp = await searchParams;
  const range = resolveDateRange(sp, "30d");
  const tool = param(sp, "tool");
  if (tool && SLUG.test(tool)) return <ToolDetail session={session} slug={tool} range={range} />;
  return <ToolsOverview session={session} range={range} />;
}

async function ToolsOverview({ session, range }: { session: AdminSession; range: DateRange }) {
  const { rows, totals, actionsTruncated } = await loadToolsOverview(session.supabase, range);
  const rq = rangeQuery(range);
  const hasData = totals.views + totals.launches + totals.actions > 0;
  const top = [...rows].sort((a, b) => b.launches - a.launches)[0];

  return (
    <>
      <PageHeader
        title="Tool Performance"
        description="How visitors use the free developer tools: views, launches, actions and engagement."
        breadcrumbs={[{ label: "Developer" }, { label: "Tool Performance" }]}
      >
        <DateRangeFilter defaultKey="30d" />
      </PageHeader>

      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Tool page views" value={formatNumber(totals.views)} current={totals.views} previous={totals.prevViews} icon="Eye" />
          <StatCard label="Tool launches" value={formatNumber(totals.launches)} current={totals.launches} previous={totals.prevLaunches} icon="Zap" hint="first interaction per visit" />
          <StatCard label="Tool actions" value={formatNumber(totals.actions)} icon="MousePointerClick" hint="button clicks inside tools" />
          <StatCard
            label="Most launched"
            value={top && top.launches > 0 ? <span className="text-lg">{top.name}</span> : "—"}
            icon="Award"
            hint={top && top.launches > 0 ? `${formatNumber(top.launches)} launches` : "no launches yet"}
            href={top && top.launches > 0 ? `/studio/developer/tools?tool=${top.slug}&${rq}` : undefined}
          />
        </div>

        {!hasData ? (
          <Card>
            <EmptyState
              icon="Gauge"
              title="No tool usage in this period"
              description={`Data arrives as visitors open and use the tools on /tools (first-party analytics, after consent where required). ${PRIVACY_NOTE}`}
            />
          </Card>
        ) : (
          <>
            <Card>
              <CardHeader title="Ranking" description={`Views per tool · ${range.label}. Select a tool for its trend and actions.`} />
              <CardBody>
                <BarList
                  rows={rows
                    .filter((r) => r.views > 0 || r.launches > 0)
                    .map((r) => ({
                      key: r.slug,
                      label: r.name,
                      title: r.name,
                      value: r.views,
                      secondary: formatNumber(r.launches),
                      href: `/studio/developer/tools?tool=${r.slug}&${rq}`,
                    }))}
                  valueLabel="Views"
                  secondaryLabel="Launches"
                />
              </CardBody>
            </Card>

            <Card>
              <CardHeader title="All tools" description="Launch rate = sessions that interacted with the tool ÷ sessions that viewed it." />
              <Table>
                <THead>
                  <tr>
                    <TH>Tool</TH>
                    <TH align="right">Views</TH>
                    <TH align="right" className="hidden sm:table-cell">Visitors</TH>
                    <TH align="right">Launches</TH>
                    <TH align="right" className="hidden md:table-cell">Launch rate</TH>
                    <TH align="right" className="hidden md:table-cell">Actions</TH>
                    <TH align="right" className="hidden lg:table-cell">Avg time</TH>
                    <TH align="right" className="hidden xl:table-cell">Returning</TH>
                    <TH className="hidden xl:table-cell">Top channel</TH>
                  </tr>
                </THead>
                <TBody>
                  {rows.map((r) => (
                    <TR key={r.slug}>
                      <TD className="max-w-[260px]">
                        <Link href={`/studio/developer/tools?tool=${r.slug}&${rq}`} className="block truncate font-medium text-zinc-900 hover:text-[#e40a2d]">
                          {r.name}
                        </Link>
                        <span className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                          /tools/{r.slug}
                          {r.status !== "published" && <Badge tone="neutral">{r.status === "draft" ? "Draft" : "Not in CMS"}</Badge>}
                        </span>
                      </TD>
                      <TD align="right">{formatNumber(r.views)}</TD>
                      <TD align="right" className="hidden sm:table-cell">{formatNumber(r.viewers)}</TD>
                      <TD align="right">{formatNumber(r.launches)}</TD>
                      <TD align="right" className="hidden md:table-cell">{formatPercent(r.launch_rate)}</TD>
                      <TD align="right" className="hidden md:table-cell">{formatNumber(r.actions)}</TD>
                      <TD align="right" className="hidden lg:table-cell">{r.avg_seconds === null ? "—" : formatDuration(r.avg_seconds)}</TD>
                      <TD align="right" className="hidden xl:table-cell">{formatNumber(r.returning_users)}</TD>
                      <TD className="hidden text-xs text-zinc-600 xl:table-cell">{r.top_channel ? (CHANNEL_LABELS[r.top_channel] ?? humanize(r.top_channel)) : "—"}</TD>
                    </TR>
                  ))}
                </TBody>
              </Table>
            </Card>
          </>
        )}

        {actionsTruncated && <Notice tone="info">Tool actions are counted from the first 20,000 events of this period.</Notice>}
        <p className="flex items-start gap-2 text-xs text-zinc-500">
          <StudioIcon name="ShieldCheck" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          {PRIVACY_NOTE}
        </p>
      </div>
    </>
  );
}

async function ToolDetail({ session, slug, range }: { session: AdminSession; slug: string; range: DateRange }) {
  const detail = await loadToolDetail(session.supabase, slug, range);
  const rq = rangeQuery(range);
  const name = detail.tool?.name ?? humanize(slug.replace(/-/g, " "));
  const c = detail.current;
  const p = detail.previous;
  const known = Boolean(detail.tool || c || detail.totalActions);

  return (
    <>
      <PageHeader
        title={name}
        description={detail.tool?.description || `Usage of /tools/${slug}.`}
        breadcrumbs={[{ label: "Developer" }, { label: "Tool Performance", href: `/studio/developer/tools?${rq}` }, { label: name }]}
        actions={
          <>
            <ButtonLink href={`/studio/developer/tools?${rq}`} size="sm" variant="ghost">
              <StudioIcon name="ArrowLeft" className="h-4 w-4" /> All tools
            </ButtonLink>
            <ButtonLink href={`/tools/${slug}`} target="_blank" rel="noopener" size="sm">
              Open tool <StudioIcon name="ExternalLink" className="h-3.5 w-3.5" />
            </ButtonLink>
          </>
        }
      >
        <DateRangeFilter defaultKey="30d" />
      </PageHeader>

      {!known ? (
        <Card>
          <EmptyState icon="Wrench" title="Unknown tool" description="This tool is not in the CMS and has no recorded usage." action={<ButtonLink href={`/studio/developer/tools?${rq}`}>Back to all tools</ButtonLink>} />
        </Card>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Views" value={formatNumber(c?.views ?? 0)} current={c?.views ?? 0} previous={p?.views ?? 0} icon="Eye" hint={`${formatNumber(c?.viewers ?? 0)} visitors`} />
            <StatCard label="Launches" value={formatNumber(c?.launches ?? 0)} current={c?.launches ?? 0} previous={p?.launches ?? 0} icon="Zap" hint={`${formatNumber(c?.launch_visitors ?? 0)} visitors`} />
            <StatCard label="Launch rate" value={formatPercent(c?.launch_rate ?? null)} icon="Target" hint="sessions that interacted" />
            <StatCard label="Avg time on tool" value={c?.avg_seconds != null ? formatDuration(c.avg_seconds) : "—"} icon="Clock" hint={`${formatNumber(c?.returning_users ?? 0)} returning users`} />
          </div>

          <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
            <Card>
              <CardHeader title="Trend" description={`Per ${range.bucket} · ${range.label}`} />
              <CardBody>
                <TrendChart
                  data={detail.series}
                  series={[
                    { key: "views", label: "Views" },
                    { key: "launches", label: "Launches" },
                    { key: "actions", label: "Actions" },
                  ]}
                  ariaLabel={`Views, launches and actions for ${name} per ${range.bucket}, ${range.label}`}
                  emptyMessage="No usage of this tool in this period yet."
                />
                {detail.truncated && <p className="mt-2 text-[11px] text-zinc-500">Counted from the first 20,000 records of each kind.</p>}
              </CardBody>
            </Card>

            <Card className="h-fit">
              <CardHeader title="Actions" description="Buttons clicked inside the tool (verb only)." />
              <CardBody>
                <BarList
                  rows={detail.verbs.map(([label, count]) => ({ key: label, label: humanize(label), title: label, value: count }))}
                  valueLabel="Clicks"
                  emptyMessage="No tool actions recorded in this period."
                />
              </CardBody>
              <div className="border-t border-zinc-100 px-5 py-3 text-[11px] text-zinc-500">
                Top channel: {c?.top_channel ? (CHANNEL_LABELS[c.top_channel] ?? humanize(c.top_channel)) : "—"} · CTA clicks on this page:{" "}
                <span className="tabular-nums">{formatNumber(c?.cta_clicks ?? 0)}</span>
              </div>
            </Card>
          </div>

          <p className="flex items-start gap-2 text-xs text-zinc-500">
            <StudioIcon name="ShieldCheck" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {PRIVACY_NOTE}
          </p>
        </div>
      )}
    </>
  );
}
