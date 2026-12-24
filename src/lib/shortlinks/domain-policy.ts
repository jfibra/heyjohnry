import "server-only";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";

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

export function normalizeDomainEntry(raw: string): string | null {
  let clean = raw.trim().toLowerCase();
  if (!clean) return null;
  clean = clean.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/:\d+$/, "").replace(/^www\./, "").replace(/\.$/, "");
  if (!clean || !clean.includes(".") || !/^[a-z0-9.-]+$/.test(clean)) return null;
  return clean;
}

export function isDomainInList(host: string, list: readonly string[]): boolean {
  const bare = host.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  return list.some((entry) => {
    const d = entry.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
    return bare === d || bare.endsWith(`.${d}`);
  });
}

export async function getShortLinkDomainPolicy(): Promise<ShortLinkDomainPolicy> {
  if (!hasSupabaseAdmin()) return DEFAULT_DOMAIN_POLICY;
  try {
    const { data } = await getSupabaseAdmin()
      .from("site_settings")
      .select("value")
      .eq("key", "short_link_domains")
      .maybeSingle();
    const val = (data?.value ?? null) as Partial<ShortLinkDomainPolicy> | null;
    if (!val || typeof val !== "object") return DEFAULT_DOMAIN_POLICY;
    const blocked = Array.isArray(val.blocked)
      ? [...new Set(val.blocked.map((s) => normalizeDomainEntry(String(s))).filter((x): x is string => Boolean(x)))]
      : DEFAULT_DOMAIN_POLICY.blocked;
    const allowed = Array.isArray(val.allowed)
      ? [...new Set(val.allowed.map((s) => normalizeDomainEntry(String(s))).filter((x): x is string => Boolean(x)))]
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
    blocked: [...new Set(policy.blocked.map(normalizeDomainEntry).filter((x): x is string => Boolean(x)))].sort(),
    allowed: [...new Set(policy.allowed.map(normalizeDomainEntry).filter((x): x is string => Boolean(x)))].sort(),
    daily_cap: Math.max(1, Math.min(500, Math.floor(policy.daily_cap || 5))),
  };
  await getSupabaseAdmin()
    .from("site_settings")
    .upsert({ key: "short_link_domains", value: clean, updated_at: new Date().toISOString() }, { onConflict: "key" });
}

function bareHostOfUrl(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  } catch {
    return null;
  }
}

/**
 * Enforces:
 * 1. Studio domain blocklist (422)
 * 2. Studio domain allowlist (exempt from daily cap)
 * 3. Per-domain daily cap (default 5 per 24h site-wide -> 429)
 * 4. Spike protection: if > 10 links in 24h for a non-allowed domain, auto-disable them and notify admins.
 */
export async function checkAndEnforceDomainPolicy(
  destinationUrl: string
): Promise<{ ok: true } | { ok: false; status: 422 | 429; error: string }> {
  const host = bareHostOfUrl(destinationUrl);
  if (!host) return { ok: true };

  const policy = await getShortLinkDomainPolicy();
  if (isDomainInList(host, policy.blocked)) {
    return { ok: false, status: 422, error: "This domain is blocked from shortening." };
  }
  if (isDomainInList(host, policy.allowed)) {
    return { ok: true };
  }
  if (!hasSupabaseAdmin()) return { ok: true };

  const admin = getSupabaseAdmin();
  const since24h = new Date(Date.now() - 86_400_000).toISOString();
  const { data: recentRows } = await admin
    .from("short_links")
    .select("id, destination_url, active")
    .gte("created_at", since24h)
    .ilike("destination_url", `%${host}%`)
    .limit(200);

  const matching = (recentRows ?? []).filter((r) => {
    const h = bareHostOfUrl(String(r.destination_url ?? ""));
    return h === host || (h !== null && h.endsWith(`.${host}`));
  });

  if (matching.length >= DOMAIN_SPIKE_THRESHOLD) {
    const activeIds = matching.filter((r) => r.active !== false).map((r) => r.id as string);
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

  return { ok: true };
}
