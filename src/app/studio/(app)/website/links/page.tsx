import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { param, type StudioPageProps } from "@/lib/studio/page";
import { formatDate, formatNumber, timeAgo } from "@/lib/studio/format";
import {
  loadShortLinksOverview,
  type EnrichedShortLink,
  type ShortLinkSource,
  type ShortLinkStatus,
} from "@/lib/studio/queries/short-links";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, Card, CardBody, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/studio/ui";
import { ActionForm, SubmitButton } from "@/components/studio/ui/forms";
import { getShortLinkDomainPolicy } from "@/lib/shortlinks/domain-policy";
import {
  recheckShortLinkWebRiskAction,
  saveShortLinkDomainPolicyAction,
  toggleShortLinkAction,
} from "./actions";

export const metadata: Metadata = { title: "Short Links & QR Codes" };

const STATUS_BADGE: Record<ShortLinkStatus, { tone: "green" | "amber" | "red" | "neutral"; label: string }> = {
  active: { tone: "green", label: "Active" },
  unchecked: { tone: "amber", label: "Unchecked" },
  flagged: { tone: "red", label: "Flagged" },
  disabled: { tone: "neutral", label: "Disabled" },
};

const SOURCE_BADGE: Record<ShortLinkSource, { tone: "blue" | "amber" | "neutral"; label: string }> = {
  link: { tone: "blue", label: "Link" },
  qr: { tone: "amber", label: "QR" },
  bulk: { tone: "neutral", label: "Bulk" },
};

function LinkRow({ item }: { item: EnrichedShortLink }) {
  const status = STATUS_BADGE[item.status];
  const src = SOURCE_BADGE[item.source];
  const statsHref = item.stats_key ? `/s/${item.slug}/stats?key=${encodeURIComponent(item.stats_key)}` : null;

  return (
    <li className="px-5 py-4 space-y-3" data-testid={`studio-link-${item.slug}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/s/${item.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-sm font-semibold text-zinc-900 hover:text-blue-700"
            >
              /s/{item.slug}
            </a>
            <Badge tone={status.tone}>{status.label}</Badge>
            <Badge tone={src.tone}>{src.label}</Badge>
            {item.report_count > 0 && (
              <Badge tone="red">
                {item.report_count} report{item.report_count === 1 ? "" : "s"}
              </Badge>
            )}
          </div>
          <p className="text-xs text-zinc-600 break-all">
            <span className="font-medium text-zinc-800">{item.domain}</span> · {item.destination_url}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-zinc-500">
            <span>
              Created {formatDate(item.created_at)} ({timeAgo(item.created_at)})
            </span>
            <span>
              Creator:{" "}
              {item.creator_email ? (
                item.creator_lead_id ? (
                  <Link href={`/studio/business/leads/${item.creator_lead_id}`} className="font-medium text-blue-700 hover:underline">
                    {item.creator_email}
                  </Link>
                ) : (
                  <span className="font-medium text-zinc-700">{item.creator_email}</span>
                )
              ) : (
                "Legacy / ungated"
              )}
            </span>
            {item.last_checked_at && <span>Web Risk checked {timeAgo(item.last_checked_at)}</span>}
          </div>
          {item.deactivated_reason && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1 inline-block">
              Reason: {item.deactivated_reason}
            </p>
          )}
        </div>

        {/* Click stats */}
        <div className="flex flex-wrap gap-3 text-right shrink-0">
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5">
            <div className="text-[10px] uppercase tracking-wide text-zinc-500">Total</div>
            <div className="text-sm font-bold tabular-nums text-zinc-900">{formatNumber(item.total_clicks)}</div>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5">
            <div className="text-[10px] uppercase tracking-wide text-zinc-500">7d / 30d</div>
            <div className="text-sm font-semibold tabular-nums text-zinc-800">
              {formatNumber(item.clicks_7d)} / {formatNumber(item.clicks_30d)}
            </div>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5">
            <div className="text-[10px] uppercase tracking-wide text-zinc-500">Link / QR (30d)</div>
            <div className="text-sm font-semibold tabular-nums text-zinc-800">
              {formatNumber(item.link_clicks_30d)} / {formatNumber(item.qr_clicks_30d)}
            </div>
          </div>
        </div>
      </div>

      {/* Top countries / devices (30d) */}
      {(item.top_countries.length > 0 || item.top_devices.length > 0) && (
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-zinc-500">
          {item.top_countries.length > 0 && (
            <span>
              Top countries (30d):{" "}
              <span className="font-medium text-zinc-700">
                {item.top_countries.map((c) => `${c.label} (${c.count})`).join(", ")}
              </span>
            </span>
          )}
          {item.top_devices.length > 0 && (
            <span>
              Top devices (30d):{" "}
              <span className="font-medium text-zinc-700">
                {item.top_devices.map((d) => `${d.label} (${d.count})`).join(", ")}
              </span>
            </span>
          )}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {statsHref && (
          <a
            href={statsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <StudioIcon name="BarChart3" className="h-3.5 w-3.5" />
            Open stats
          </a>
        )}

        <ActionForm action={recheckShortLinkWebRiskAction} className="inline-flex items-center gap-2">
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="slug" value={item.slug} />
          <input type="hidden" name="destination_url" value={item.destination_url} />
          <SubmitButton variant="secondary" size="sm" pendingLabel="Checking…">
            Re-check Web Risk
          </SubmitButton>
        </ActionForm>

        <ActionForm action={toggleShortLinkAction} className="inline-flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={item.id} />
          <input type="hidden" name="slug" value={item.slug} />
          <input type="hidden" name="active" value={item.status === "disabled" ? "true" : "false"} />
          <input
            type="text"
            name="reason"
            required={item.status !== "disabled"}
            placeholder={item.status === "disabled" ? "Optional re-enable note" : "Disable reason (required)"}
            className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs text-zinc-800 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none w-48"
          />
          <SubmitButton
            variant={item.status === "disabled" ? "primary" : "danger"}
            size="sm"
            pendingLabel={item.status === "disabled" ? "Enabling…" : "Disabling…"}
          >
            {item.status === "disabled" ? "Enable" : "Disable"}
          </SubmitButton>
        </ActionForm>
      </div>
    </li>
  );
}

export default async function ShortLinksStudioPage({ searchParams }: StudioPageProps) {
  await requireAdmin();
  const sp = await searchParams;
  const filter = {
    q: param(sp, "q") ?? "",
    domain: param(sp, "domain") ?? "",
    status: param(sp, "status") ?? "all",
    source: param(sp, "source") ?? "all",
    date: param(sp, "date") ?? "all",
    sort: param(sp, "sort") ?? "date_desc",
  };

  const [{ items, summary, allDomains }, domainPolicy] = await Promise.all([
    loadShortLinksOverview(filter),
    getShortLinkDomainPolicy(),
  ]);

  return (
    <>
      <PageHeader
        title="Short Links & QR Codes"
        description="Manage every short link and tracked QR code, inspect clicks, check Web Risk status, and disable abusive links with logged reasons."
        breadcrumbs={[{ label: "Website" }, { label: "Short Links & QR Codes" }]}
      />

      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label="Links created" icon="Link2" value={formatNumber(summary.totalLinks)} hint={`${summary.activeCount} active · ${summary.uncheckedCount} unchecked`} />
        <StatCard label="Total clicks" icon="MousePointerClick" value={formatNumber(summary.totalClicks)} hint="All-time counted visits" />
        <StatCard label="Flagged" icon="AlertTriangle" value={formatNumber(summary.flaggedCount)} hint="Flagged by Google Web Risk" />
        <StatCard label="Disabled" icon="Lock" value={formatNumber(summary.disabledCount)} hint="Turned off by admin or reports" />
      </div>

      {/* Top 10 Domains & Top 10 Links */}
      <div className="grid gap-4 lg:grid-cols-2 mb-6">
        <Card>
          <CardHeader title="Top 10 destination domains" description="Ranked by total clicks" />
          <CardBody>
            {summary.topDomains.length === 0 ? (
              <p className="text-xs text-zinc-500">No short links yet.</p>
            ) : (
              <ul className="divide-y divide-zinc-100 text-xs">
                {summary.topDomains.map((d) => (
                  <li key={d.domain} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/studio/website/links?domain=${encodeURIComponent(d.domain)}`} className="truncate font-medium text-zinc-800 hover:text-blue-700">
                      {d.domain}
                    </Link>
                    <span className="shrink-0 tabular-nums text-zinc-500">
                      {d.links} link{d.links === 1 ? "" : "s"} · <strong className="text-zinc-900">{formatNumber(d.clicks)}</strong> clicks
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Top 10 links" description="Most clicked short links & tracked QR codes" />
          <CardBody>
            {summary.topLinks.length === 0 ? (
              <p className="text-xs text-zinc-500">No short links yet.</p>
            ) : (
              <ul className="divide-y divide-zinc-100 text-xs">
                {summary.topLinks.map((l) => (
                  <li key={l.slug} className="flex items-center justify-between gap-3 py-2">
                    <div className="min-w-0 truncate">
                      <span className="font-mono font-semibold text-zinc-900">/s/{l.slug}</span>{" "}
                      <span className="text-zinc-500">→ {l.domain}</span>
                    </div>
                    <span className="shrink-0 tabular-nums font-semibold text-zinc-900">
                      {formatNumber(l.clicks)} clicks
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>

      {/* Domain Blocklist & Allowlist */}
      <Card className="mb-6">
        <CardHeader
          title="Domain blocklist & allowlist"
          description="Blocked domains are refused immediately (422). Non-allowlisted domains are capped per 24 hours site-wide and auto-disabled if they exceed 10 links in 24 hours."
        />
        <CardBody>
          <ActionForm action={saveShortLinkDomainPolicyAction} className="grid gap-4 lg:grid-cols-3">
            <div>
              <label htmlFor="blocked-domains" className="block text-xs font-semibold text-zinc-800 mb-1">
                Blocked domains (one per line)
              </label>
              <textarea
                id="blocked-domains"
                name="blocked"
                rows={4}
                defaultValue={domainPolicy.blocked.join("\n")}
                placeholder="strategicroots.info"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-800 focus:border-zinc-400 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="allowed-domains" className="block text-xs font-semibold text-zinc-800 mb-1">
                Allowlisted domains (exempt from daily cap)
              </label>
              <textarea
                id="allowed-domains"
                name="allowed"
                rows={4}
                defaultValue={domainPolicy.allowed.join("\n")}
                placeholder="heyjohnry.com"
                className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 font-mono text-xs text-zinc-800 focus:border-zinc-400 focus:outline-none"
              />
            </div>
            <div className="flex flex-col justify-between gap-3">
              <div>
                <label htmlFor="daily-cap" className="block text-xs font-semibold text-zinc-800 mb-1">
                  Default per-domain limit (per 24h)
                </label>
                <input
                  id="daily-cap"
                  name="daily_cap"
                  type="number"
                  min={1}
                  max={500}
                  defaultValue={domainPolicy.daily_cap}
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-zinc-400 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-zinc-500">
                  Domains exceeding 10 links in 24h are auto-disabled and trigger an admin alert.
                </p>
              </div>
              <div>
                <SubmitButton variant="primary" size="sm" pendingLabel="Saving…">
                  Save domain rules
                </SubmitButton>
              </div>
            </div>
          </ActionForm>
        </CardBody>
      </Card>

      {/* Filters */}
      <Card className="mb-6">
        <CardBody>
          <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <input
              type="search"
              name="q"
              defaultValue={filter.q}
              placeholder="Search slug, URL, email…"
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs text-zinc-800 focus:border-zinc-400 focus:outline-none lg:col-span-2"
            />
            <select
              name="domain"
              defaultValue={filter.domain}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-800"
            >
              <option value="">All domains</option>
              {allDomains.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              name="status"
              defaultValue={filter.status}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-800"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="unchecked">Unchecked</option>
              <option value="flagged">Flagged</option>
              <option value="disabled">Disabled</option>
            </select>
            <select
              name="source"
              defaultValue={filter.source}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-2 text-xs text-zinc-800"
            >
              <option value="all">All sources</option>
              <option value="link">Link</option>
              <option value="qr">QR</option>
              <option value="bulk">Bulk</option>
            </select>
            <div className="flex gap-2">
              <select
                name="sort"
                defaultValue={filter.sort}
                className="flex-1 rounded-lg border border-zinc-200 bg-white px-2 py-2 text-xs text-zinc-800"
              >
                <option value="date_desc">Newest</option>
                <option value="clicks_desc">Most clicks</option>
                <option value="clicks7d_desc">Top 7d clicks</option>
                <option value="date_asc">Oldest</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800"
              >
                Filter
              </button>
            </div>
          </form>
        </CardBody>
      </Card>

      {/* Links List */}
      <Card>
        <CardHeader
          title={`All links (${items.length})`}
          description="Showing matching short links and tracked QR codes"
        />
        {items.length === 0 ? (
          <EmptyState
            icon="Link2"
            title="No matching short links"
            description="Try clearing your filters or create a short link from the public tool."
            className="py-12"
          />
        ) : (
          <ul className="divide-y divide-zinc-100">
            {items.map((item) => (
              <LinkRow key={item.id} item={item} />
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
