import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { resolveDateRange } from "@/lib/studio/date-range";
import { formatDateTime, formatPercent, formatValue, timeAgo } from "@/lib/studio/format";
import { readSetting } from "@/lib/settings/server";
import { bucketKey, bucketKeys, bucketLabel, envStatus, fetchAllRows, latestChecks, lastScheduledCheck, uptimeWindows } from "@/lib/studio/queries/system";
import type { BrokenLink, WebsiteCheck } from "@/lib/studio/types";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";
import { Card, CardBody, CardHeader, EmptyState, Notice, PageHeader, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { DateRangeFilter } from "@/components/studio/ui/filters";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import { TrendChart, type ChartDatum } from "@/components/studio/charts";
import { CheckStatusPill, StatusPill } from "@/components/studio/system/StatusPill";
import { runHealthChecksNow } from "./actions";

export const metadata: Metadata = { title: "Website Health" };

const PAGE_SIZE = 20;

const CHECKS: { type: WebsiteCheck["check_type"]; label: string; icon: StudioIconName; description: string }[] = [
  { type: "uptime", label: "Website uptime", icon: "Globe", description: "GET request to the monitoring target" },
  { type: "database", label: "Database", icon: "Database", description: "Round trip to Supabase Postgres" },
  { type: "api", label: "Auth API", icon: "Server", description: "Supabase Auth health endpoint" },
  { type: "links", label: "Links", icon: "Link2", description: "Nightly sitemap crawl" },
];

const TYPE_LABEL: Record<string, string> = { uptime: "Uptime", database: "Database", api: "Auth API", links: "Links" };

function reason(check: WebsiteCheck): string | null {
  const d = check.details ?? {};
  if (check.check_type === "links") {
    const broken = Number(d.broken ?? 0);
    const pages = Number(d.pages_crawled ?? 0);
    return `${pages} pages · ${Number(d.links_checked ?? 0)} links · ${broken} broken${d.partial ? " · partial" : ""}`;
  }
  return typeof d.reason === "string" ? d.reason : null;
}

export default async function HealthPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const range = resolveDateRange(sp, "7d");
  const page = pageFromParams(sp);
  const env = envStatus();

  const [settings, latest, lastCron, windows, rangeRows, recent, openLinks] = await Promise.all([
    readSetting("monitoring", supabase),
    latestChecks(supabase),
    lastScheduledCheck(supabase),
    uptimeWindows(supabase),
    fetchAllRows<{ check_type: WebsiteCheck["check_type"]; response_ms: number | null; checked_at: string }>(
      (from, to) =>
        supabase
          .from("website_checks")
          .select("check_type, response_ms, checked_at")
          .in("check_type", ["uptime", "database", "api"])
          .gte("checked_at", range.from.toISOString())
          .lt("checked_at", range.to.toISOString())
          .order("checked_at", { ascending: true })
          .range(from, to),
      { context: "response times" }
    ),
    supabase
      .from("website_checks")
      .select("*", { count: "exact" })
      .order("checked_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)
      .returns<WebsiteCheck[]>(),
    supabase
      .from("broken_links")
      .select("*", { count: "exact" })
      .is("resolved_at", null)
      .is("ignored_at", null)
      .order("last_checked_at", { ascending: false })
      .limit(10)
      .returns<BrokenLink[]>(),
  ]);
  if (recent.error) throw new Error(`Checks could not be loaded: ${recent.error.message}`);

  // Response-time series (average per bucket, ms)
  const keys = bucketKeys(range.from, range.to, range.bucket, range.tz);
  const sums = new Map<string, Record<string, { sum: number; n: number }>>();
  for (const row of rangeRows.rows) {
    if (row.response_ms === null) continue;
    const key = bucketKey(row.checked_at, range.bucket, range.tz);
    const entry = sums.get(key) ?? {};
    const cell = (entry[row.check_type] ??= { sum: 0, n: 0 });
    cell.sum += row.response_ms;
    cell.n += 1;
    sums.set(key, entry);
  }
  const chart: ChartDatum[] = keys.map((key) => {
    const entry = sums.get(key) ?? {};
    const avg = (type: string) => (entry[type]?.n ? Math.round(entry[type]!.sum / entry[type]!.n) : null);
    return { ...bucketLabel(key, range.bucket), uptime: avg("uptime"), database: avg("database"), api: avg("api") };
  });

  const checks = recent.data ?? [];
  const brokenLinks = openLinks.data ?? [];

  return (
    <>
      <PageHeader
        title="Website Health"
        description="Uptime, response times and dependency checks for the public website."
        breadcrumbs={[{ label: "Developer" }, { label: "Website Health" }]}
        actions={
          <ActionButton action={runHealthChecksNow} variant="primary" size="sm">
            <StudioIcon name="RefreshCw" className="h-4 w-4" /> Run checks now
          </ActionButton>
        }
      />

      <div className="space-y-6">
        {!settings.uptime_enabled && (
          <Notice tone="warning" title="Uptime monitoring is turned off">
            Scheduled checks are skipped. Turn it on in <Link href="/studio/settings/monitoring" className="underline">Settings → Monitoring</Link>. You can still run checks manually.
          </Notice>
        )}
        {!env.cronSecretConfigured && (
          <Notice tone="info" title="Scheduled checks are not configured">
            Set the <code>CRON_SECRET</code> environment variable so the scheduler can call <code>/api/cron/health</code> and <code>/api/cron/daily</code>.
          </Notice>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {CHECKS.map((c) => {
            const check = latest[c.type];
            return (
              <Card key={c.type} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <StudioIcon name={c.icon} className="h-4 w-4 shrink-0 text-zinc-400" />
                    <p className="truncate text-sm font-medium text-zinc-900">{c.label}</p>
                  </div>
                  <CheckStatusPill status={check?.status} />
                </div>
                <p className="mt-3 font-[family-name:var(--font-outfit)] text-2xl font-semibold tabular-nums text-zinc-900">
                  {check ? (c.type === "links" ? `${Number(check.details?.broken ?? 0)} broken` : formatValue(check.response_ms, "ms")) : "—"}
                </p>
                <p className="mt-1 truncate text-[11px] text-zinc-500" title={check ? formatDateTime(check.checked_at) : undefined}>
                  {check ? `${check.target} · ${timeAgo(check.checked_at)}` : c.description}
                </p>
              </Card>
            );
          })}
        </div>

        <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
          <Card>
            <CardHeader
              title="Response time"
              description={`Average per ${range.bucket} · ${range.label}`}
              actions={<DateRangeFilter defaultKey="7d" />}
            />
            <CardBody>
              <TrendChart
                data={chart}
                series={[
                  { key: "uptime", label: "Website" },
                  { key: "database", label: "Database" },
                  { key: "api", label: "Auth API" },
                ]}
                format="ms"
                ariaLabel={`Average response time per ${range.bucket}, ${range.label}`}
                emptyMessage="No checks recorded in this period. Run checks now or configure the scheduler."
              />
              {rangeRows.truncated && <p className="mt-2 text-[11px] text-zinc-500">Showing the first 20,000 checks of this period.</p>}
            </CardBody>
          </Card>

          <Card className="h-fit">
            <CardHeader title="Uptime" description="Share of checks that responded (degraded counts as up)." />
            <ul className="divide-y divide-zinc-100">
              {windows.map((w) => (
                <li key={w.label} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-sm text-zinc-800">{w.label}</p>
                    <p className="text-[11px] tabular-nums text-zinc-500">
                      {w.total ? `${w.total} checks · ${w.degraded} degraded · ${w.down} down` : "No checks yet"}
                    </p>
                  </div>
                  <p className="font-[family-name:var(--font-outfit)] text-xl font-semibold tabular-nums text-zinc-900">{formatPercent(w.ratio, 2)}</p>
                </li>
              ))}
            </ul>
            <div className="border-t border-zinc-100 px-5 py-3 text-[11px] text-zinc-500">
              Target <span className="font-medium text-zinc-700">{settings.target_url || "not set"}</span> · slow over{" "}
              <span className="tabular-nums">{settings.slow_response_ms} ms</span>
              <br />
              Last scheduled check: {lastCron ? `${timeAgo(lastCron)} (${formatDateTime(lastCron)})` : "none yet"}
            </div>
          </Card>
        </div>

        <Card>
          <CardHeader title="Recent checks" description="Manual runs and scheduled checks, newest first." />
          {checks.length === 0 ? (
            <EmptyState
              icon="HeartPulse"
              title="No checks recorded yet"
              description="Use “Run checks now”, or let the scheduler call /api/cron/health. The nightly job adds a broken-link scan."
            />
          ) : (
            <Table>
              <THead>
                <tr>
                  <TH>Checked</TH>
                  <TH>Type</TH>
                  <TH>Status</TH>
                  <TH className="hidden md:table-cell">Target</TH>
                  <TH align="right">HTTP</TH>
                  <TH align="right">Time</TH>
                  <TH className="hidden lg:table-cell">Detail</TH>
                  <TH className="hidden sm:table-cell">Trigger</TH>
                </tr>
              </THead>
              <TBody>
                {checks.map((c) => (
                  <TR key={c.id}>
                    <TD className="whitespace-nowrap text-xs text-zinc-600" title={formatDateTime(c.checked_at)}>
                      {formatDateTime(c.checked_at)}
                    </TD>
                    <TD>{TYPE_LABEL[c.check_type] ?? c.check_type}</TD>
                    <TD>
                      <CheckStatusPill status={c.status} />
                    </TD>
                    <TD className="hidden max-w-[220px] truncate text-xs text-zinc-500 md:table-cell">{c.target}</TD>
                    <TD align="right">{c.http_status ?? "—"}</TD>
                    <TD align="right">{formatValue(c.response_ms, "ms")}</TD>
                    <TD className="hidden max-w-[260px] truncate text-xs text-zinc-500 lg:table-cell">{reason(c) ?? "—"}</TD>
                    <TD className="hidden text-xs capitalize text-zinc-500 sm:table-cell">{String(c.details?.trigger ?? "—")}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
          <Pagination page={page} pageSize={PAGE_SIZE} total={recent.count ?? 0} basePath="/studio/developer/health" searchParams={sp} />
        </Card>

        <Card>
          <CardHeader
            title="Broken links"
            description="Open problems found by the nightly crawl. Links that work again are resolved automatically."
            actions={<StatusPill tone={openLinks.count ? "warn" : "ok"} label={`${openLinks.count ?? 0} open`} />}
          />
          {brokenLinks.length === 0 ? (
            <EmptyState
              icon="Link2"
              title={latest.links ? "No broken links" : "No link scan yet"}
              description={
                latest.links
                  ? "The last crawl found no broken links on the pages listed in the sitemap."
                  : "The nightly job (/api/cron/daily) crawls up to 50 sitemap pages and checks every link on them."
              }
            />
          ) : (
            <Table>
              <THead>
                <tr>
                  <TH>Link</TH>
                  <TH className="hidden sm:table-cell">Found on</TH>
                  <TH>Problem</TH>
                  <TH className="hidden md:table-cell">First seen</TH>
                </tr>
              </THead>
              <TBody>
                {brokenLinks.map((l) => (
                  <TR key={l.id}>
                    <TD className="max-w-[320px]">
                      <span className="block truncate text-zinc-900" title={l.url}>
                        {l.url}
                      </span>
                      <span className="text-[11px] text-zinc-500">{l.is_internal ? "Internal" : "External"}</span>
                    </TD>
                    <TD className="hidden max-w-[200px] truncate text-xs text-zinc-600 sm:table-cell">{l.source_path}</TD>
                    <TD className="text-xs">
                      <StatusPill tone="error" label={l.status_code ? `HTTP ${l.status_code}` : (l.error ?? "No response")} />
                    </TD>
                    <TD className="hidden whitespace-nowrap text-xs text-zinc-500 md:table-cell">{formatDateTime(l.first_seen_at)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          )}
          {(openLinks.count ?? 0) > brokenLinks.length && (
            <p className="border-t border-zinc-100 px-5 py-3 text-xs text-zinc-500">
              Showing the 10 most recently checked of {openLinks.count} open broken links.
            </p>
          )}
        </Card>

        <p className="text-xs text-zinc-500">
          Website checks use a 10-second timeout: no response or HTTP 5xx is <strong>Down</strong>; HTTP 4xx or a response slower than the threshold is{" "}
          <strong>Degraded</strong>. Check history is kept for 90 days. <Link href="/studio/settings/monitoring" className="underline hover:text-zinc-900">Monitoring settings</Link>
        </p>
      </div>
    </>
  );
}
