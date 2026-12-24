import "server-only";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import {
  isDomainInList,
  isSameOrSubdomain,
  normalizeDomainHost,
  normalizeHostFromUrl,
} from "./domain-normalize";

export interface ShortLinkDomainPolicy {
  blocked: string[];
  allowed: string[];
  daily_cap: number;
}

export const DEFAULT_DOMAIN_POLICY: ShortLinkDomainPolicy = {
  blocked: ["strategicroots.info"],
  allowed: [],
  daily_cap: 5,
};

export const DOMAIN_SPIKE_THRESHOLD = 10;

export const normalizeDomainEntry = normalizeDomainHost;
export { isDomainInList };

/** Always reads fresh from Supabase (no stale cache) with safe default fallback. */
export async function getShortLinkDomainPolicy(): Promise<ShortLinkDomainPolicy> {
  if (!hasSupabaseAdmin()) return DEFAULT_DOMAIN_POLICY;
  try {
    const { data, error } = await getSupabaseAdmin()
      .from("site_settings")
      .select("value")
      .eq("key", "short_link_domains")
      .maybeSingle();
    if (error) return DEFAULT_DOMAIN_POLICY;
    const val = (data?.value ?? null) as Partial<ShortLinkDomainPolicy> | null;
    if (!val || typeof val !== "object") return DEFAULT_DOMAIN_POLICY;
    const blocked = Array.isArray(val.blocked)
      ? [...new Set(val.blocked.map((s) => normalizeDomainHost(String(s))).filter((x): x is string => Boolean(x)))]
      : DEFAULT_DOMAIN_POLICY.blocked;
    const allowed = Array.isArray(val.allowed)
      ? [...new Set(val.allowed.map((s) => normalizeDomainHost(String(s))).filter((x): x is string => Boolean(x)))]
      : DEFAULT_DOMAIN_POLICY.allowed;
    const dailyCap =
      typeof val.daily_cap === "number" && Number.isFinite(val.daily_cap) && val.daily_cap >= 1 && val.daily_cap <= 500
        ? Math.floor(val.daily_cap)
        : DEFAULT_DOMAIN_POLICY.daily_cap;
    return { blocked, allowed, daily_cap: dailyCap };
  } catch {
    return DEFAULT_DOMAIN_POLICY;
  }
}

export async function saveShortLinkDomainPolicy(policy: ShortLinkDomainPolicy): Promise<void> {
  if (!hasSupabaseAdmin()) return;
  const clean: ShortLinkDomainPolicy = {
    blocked: [...new Set(policy.blocked.map(normalizeDomainHost).filter((x): x is string => Boolean(x)))].sort(),
    allowed: [...new Set(policy.allowed.map(normalizeDomainHost).filter((x): x is string => Boolean(x)))].sort(),
    daily_cap: Math.max(1, Math.min(500, Math.floor(policy.daily_cap || 5))),
  };
  await getSupabaseAdmin()
    .from("site_settings")
    .upsert({ key: "short_link_domains", value: clean, updated_at: new Date().toISOString() }, { onConflict: "key" });
}

function uniqueNormalizedHosts(urls: (string | URL)[]): string[] {
  const seen = new Set<string>();
  for (const u of urls) {
    const h = normalizeHostFromUrl(u);
    if (h) seen.add(h);
  }
  return [...seen];
}

/**
 * Fast pre-vetting blocklist check so blocked domains are rejected immediately
 * before any outbound HTTP/DNS redirect check runs.
 */
export async function checkDomainBlocklist(
  urls: (string | URL)[]
): Promise<{ ok: true; policy: ShortLinkDomainPolicy } | { ok: false; status: 422; error: string }> {
  const policy = await getShortLinkDomainPolicy();
  for (const host of uniqueNormalizedHosts(urls)) {
    if (isDomainInList(host, policy.blocked)) {
      return { ok: false, status: 422, error: "This domain is blocked from shortening." };
    }
  }
  return { ok: true, policy };
}

/**
 * Enforces on EVERY URL in the chain (initial, intermediate redirect hops, and final destination):
 * 1. Fresh Studio domain blocklist (422) — http/https, subdomains, trailing dots, uppercase, IDN/punycode
 * 2. Studio domain allowlist (exempt from daily cap)
 * 3. Per-domain daily cap (default 5 per 24h site-wide on the normalized domain -> 429)
 * 4. Spike protection: if > 10 links in 24h for a non-allowed domain, auto-disable them and notify admins.
 */
export async function checkAndEnforceDomainPolicy(
  urls: (string | URL)[]
): Promise<{ ok: true } | { ok: false; status: 422 | 429; error: string }> {
  const hosts = uniqueNormalizedHosts(urls);
  if (hosts.length === 0) return { ok: true };

  const blockCheck = await checkDomainBlocklist(urls);
  if (!blockCheck.ok) return blockCheck;
  const { policy } = blockCheck;

  const uncappedHosts = hosts.filter((h) => !isDomainInList(h, policy.allowed));
  if (uncappedHosts.length === 0 || !hasSupabaseAdmin()) return { ok: true };

  const admin = getSupabaseAdmin();
  const since24h = new Date(Date.now() - 86_400_000).toISOString();
  // Fetch recent 24h links and compare using normalized hosts so http/https, www., uppercase, trailing dots, and IDNs all share the same cap
  const { data: recentRows } = await admin
    .from("short_links")
    .select("id, destination_url, active")
    .gte("created_at", since24h)
    .order("created_at", { ascending: false })
    .limit(1000);

  const rows = (recentRows ?? []).map((r) => ({
    id: String(r.id),
    active: r.active !== false,
    host: normalizeHostFromUrl(String(r.destination_url ?? "")),
  }));

  for (const host of uncappedHosts) {
    const matching = rows.filter((r) => r.host !== null && (r.host === host || isSameOrSubdomain(r.host, host)));

    if (matching.length >= DOMAIN_SPIKE_THRESHOLD) {
      const activeIds = matching.filter((r) => r.active).map((r) => r.id);
      if (activeIds.length > 0) {
        await admin
          .from("short_links")
          .update({
            active: false,
            deactivated_reason: `auto-disabled: exceeded ${DOMAIN_SPIKE_THRESHOLD} links in 24 hours`,
          })
          .in("id", activeIds);
      }
      const day = new Date().toISOString().slice(0, 10);
      await admin.rpc("notify_admins", {
        p_type: "short_link_domain_spike",
        p_title: `Short link spike: ${host} auto-disabled`,
        p_body: `${matching.length} short links were created for ${host} in the last 24 hours. Active links were auto-disabled for review.`,
        p_link: `/studio/website/links?domain=${encodeURIComponent(host)}`,
        p_severity: "warning",
        p_entity_type: "short_link",
        p_entity_id: host,
        p_dedupe_key: `short_link_spike:${host}:${day}`,
      });
      return {
        ok: false,
        status: 429,
        error: "Too many short links were created for this domain today; links have been paused for review.",
      };
    }

    if (matching.length >= policy.daily_cap) {
      return {
        ok: false,
        status: 429,
        error: `This domain has reached today's short-link limit (${policy.daily_cap} per 24 hours). Try again tomorrow.`,
      };
    }
  }

  return { ok: true };
}
