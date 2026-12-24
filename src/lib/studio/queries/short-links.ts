import "server-only";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import type { ShortLink } from "@/lib/shortLinks";

export type ShortLinkStatus = "active" | "unchecked" | "flagged" | "disabled";
export type ShortLinkSource = "link" | "qr" | "bulk";

export interface EnrichedShortLink {
  id: string;
  slug: string;
  destination_url: string;
  domain: string;
  source: ShortLinkSource;
  creator_lead_id: string | null;
  creator_email: string | null;
  created_at: string;
  total_clicks: number;
  clicks_7d: number;
  clicks_30d: number;
  link_clicks_30d: number;
  qr_clicks_30d: number;
  top_countries: { label: string; count: number }[];
  top_devices: { label: string; count: number }[];
  status: ShortLinkStatus;
  risk_status: string | null;
  deactivated_reason: string | null;
  report_count: number;
  stats_key: string | null;
  last_checked_at: string | null;
}

export interface ShortLinksFilter {
  q?: string;
  domain?: string;
  status?: string;
  source?: string;
  date?: string;
  sort?: string;
}

export interface ShortLinksOverview {
  items: EnrichedShortLink[];
  summary: {
    totalLinks: number;
    totalClicks: number;
    activeCount: number;
    uncheckedCount: number;
    flaggedCount: number;
    disabledCount: number;
    topDomains: { domain: string; links: number; clicks: number }[];
    topLinks: { slug: string; domain: string; clicks: number; source: ShortLinkSource }[];
  };
  allDomains: string[];
}

interface ClickRowLite {
  link_id: string;
  clicked_at: string;
  source: string;
  country: string | null;
  device_type: string;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url.slice(0, 60);
  }
}

function deriveStatus(link: ShortLink): ShortLinkStatus {
  if (link.active === false) return "disabled";
  if (link.risk_status === "unsafe") return "flagged";
  if (!link.risk_status || link.risk_status === "unchecked") return "unchecked";
  return "active";
}

function topN(counts: Map<string, number>, n = 3): { label: string; count: number }[] {
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([label, count]) => ({ label, count }));
}

export async function loadShortLinksOverview(filter: ShortLinksFilter = {}): Promise<ShortLinksOverview> {
  if (!hasSupabaseAdmin()) {
    return {
      items: [],
      summary: {
        totalLinks: 0,
        totalClicks: 0,
        activeCount: 0,
        uncheckedCount: 0,
        flaggedCount: 0,
        disabledCount: 0,
        topDomains: [],
        topLinks: [],
      },
      allDomains: [],
    };
  }

  const admin = getSupabaseAdmin();
  const since30d = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const cutoff7d = Date.now() - 7 * 86_400_000;

  const [{ data: linkRows }, { data: clickRows }] = await Promise.all([
    admin.from("short_links").select("*").order("created_at", { ascending: false }).limit(1000),
    admin
      .from("link_clicks")
      .select("link_id, clicked_at, source, country, device_type")
      .gte("clicked_at", since30d)
      .limit(50_000),
  ]);

  const clicksByLink = new Map<string, ClickRowLite[]>();
  for (const row of (clickRows ?? []) as ClickRowLite[]) {
    const arr = clicksByLink.get(row.link_id);
    if (arr) arr.push(row);
    else clicksByLink.set(row.link_id, [row]);
  }

  const enriched: EnrichedShortLink[] = ((linkRows ?? []) as ShortLink[]).map((row) => {
    const clicks = clicksByLink.get(row.id) ?? [];
    let clicks7d = 0;
    let linkClicks30d = 0;
    let qrClicks30d = 0;
    const countries = new Map<string, number>();
    const devices = new Map<string, number>();

    for (const c of clicks) {
      if (new Date(c.clicked_at).getTime() >= cutoff7d) clicks7d += 1;
      if (c.source === "qr") qrClicks30d += 1;
      else linkClicks30d += 1;
      if (c.country) countries.set(c.country, (countries.get(c.country) ?? 0) + 1);
      if (c.device_type) devices.set(c.device_type, (devices.get(c.device_type) ?? 0) + 1);
    }

    const src: ShortLinkSource =
      row.source === "qr" || row.source === "bulk" ? row.source : "link";

    return {
      id: row.id,
      slug: row.slug,
      destination_url: row.destination_url,
      domain: hostOf(row.destination_url),
      source: src,
      creator_lead_id: row.creator_lead_id ?? null,
      creator_email: row.creator_email ?? null,
      created_at: row.created_at,
      total_clicks: row.click_count ?? 0,
      clicks_7d: clicks7d,
      clicks_30d: clicks.length,
      link_clicks_30d: linkClicks30d,
      qr_clicks_30d: qrClicks30d,
      top_countries: topN(countries, 3),
      top_devices: topN(devices, 3),
      status: deriveStatus(row),
      risk_status: row.risk_status ?? null,
      deactivated_reason: row.deactivated_reason ?? null,
      report_count: row.report_count ?? 0,
      stats_key: row.stats_key ?? null,
      last_checked_at: row.last_checked_at ?? null,
    };
  });

  // Summary across all links
  const domainMap = new Map<string, { domain: string; links: number; clicks: number }>();
  let totalClicks = 0;
  let activeCount = 0;
  let uncheckedCount = 0;
  let flaggedCount = 0;
  let disabledCount = 0;

  for (const item of enriched) {
    totalClicks += item.total_clicks;
    if (item.status === "active") activeCount++;
    else if (item.status === "unchecked") uncheckedCount++;
    else if (item.status === "flagged") flaggedCount++;
    else disabledCount++;

    const cur = domainMap.get(item.domain) ?? { domain: item.domain, links: 0, clicks: 0 };
    cur.links += 1;
    cur.clicks += item.total_clicks;
    domainMap.set(item.domain, cur);
  }

  const topDomains = [...domainMap.values()]
    .sort((a, b) => b.clicks - a.clicks || b.links - a.links)
    .slice(0, 10);

  const topLinks = [...enriched]
    .sort((a, b) => b.total_clicks - a.total_clicks)
    .slice(0, 10)
    .map((l) => ({ slug: l.slug, domain: l.domain, clicks: l.total_clicks, source: l.source }));

  const allDomains = [...domainMap.keys()].sort();

  // Apply filters
  const q = (filter.q ?? "").trim().toLowerCase();
  const domainFilter = (filter.domain ?? "").trim().toLowerCase();
  const statusFilter = (filter.status ?? "all").trim().toLowerCase();
  const sourceFilter = (filter.source ?? "all").trim().toLowerCase();
  const dateFilter = (filter.date ?? "all").trim().toLowerCase();
  const dateCutoff =
    dateFilter === "7d"
      ? Date.now() - 7 * 86_400_000
      : dateFilter === "30d"
        ? Date.now() - 30 * 86_400_000
        : dateFilter === "90d"
          ? Date.now() - 90 * 86_400_000
          : 0;

  let filtered = enriched.filter((item) => {
    if (q) {
      const hay = `${item.slug} ${item.destination_url} ${item.domain} ${item.creator_email ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (domainFilter && item.domain.toLowerCase() !== domainFilter) return false;
    if (statusFilter !== "all" && item.status !== statusFilter) return false;
    if (sourceFilter !== "all" && item.source !== sourceFilter) return false;
    if (dateCutoff && new Date(item.created_at).getTime() < dateCutoff) return false;
    return true;
  });

  const sort = (filter.sort ?? "date_desc").trim();
  if (sort === "clicks_desc") {
    filtered = [...filtered].sort((a, b) => b.total_clicks - a.total_clicks);
  } else if (sort === "clicks7d_desc") {
    filtered = [...filtered].sort((a, b) => b.clicks_7d - a.clicks_7d);
  } else if (sort === "date_asc") {
    filtered = [...filtered].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  }

  return {
    items: filtered,
    summary: {
      totalLinks: enriched.length,
      totalClicks,
      activeCount,
      uncheckedCount,
      flaggedCount,
      disabledCount,
      topDomains,
      topLinks,
    },
    allDomains,
  };
}

export interface RecentShortLinkItem {
  id: string;
  slug: string;
  domain: string;
  source: ShortLinkSource;
  creator_email: string | null;
  click_count: number;
  status: ShortLinkStatus;
  created_at: string;
}

export async function loadRecentShortLinks(limit = 5): Promise<RecentShortLinkItem[]> {
  if (!hasSupabaseAdmin()) return [];
  const { data } = await getSupabaseAdmin()
    .from("short_links")
    .select("id, slug, destination_url, source, creator_email, click_count, active, risk_status, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  return ((data ?? []) as ShortLink[]).map((row) => ({
    id: row.id,
    slug: row.slug,
    domain: hostOf(row.destination_url),
    source: row.source === "qr" || row.source === "bulk" ? row.source : "link",
    creator_email: row.creator_email ?? null,
    click_count: row.click_count ?? 0,
    status: deriveStatus(row),
    created_at: row.created_at,
  }));
}
