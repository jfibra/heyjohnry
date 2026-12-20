/**
 * Google Web Risk Lookup API (uris.search): is a URL on Google's malware,
 * phishing or unwanted-software lists? Free up to 100,000 lookups a month.
 * Reads WEB_RISK_API_KEY; without a key every URL is "unchecked" and the
 * link is still created. Plain TypeScript with no path aliases.
 */
export const WEB_RISK_ENDPOINT = "https://webrisk.googleapis.com/v1/uris:search";
export const THREAT_TYPES = ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"] as const;

/** safe: on no list. unsafe: on a list. unchecked: no key, or the API failed (checked again later). */
export type RiskStatus = "safe" | "unsafe" | "unchecked";

export interface RiskResult {
  status: RiskStatus;
  threats: string[];
}

export interface WebRiskOptions {
  key?: string | null;
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export function webRiskKey(env: Record<string, string | undefined> = process.env): string | null {
  return env.WEB_RISK_API_KEY?.trim() || null;
}

async function lookup(uri: string, key: string, doFetch: typeof fetch, timeoutMs: number): Promise<RiskResult> {
  const params = new URLSearchParams();
  for (const t of THREAT_TYPES) params.append("threatTypes", t);
  params.set("uri", uri);
  params.set("key", key);
  try {
    const res = await doFetch(`${WEB_RISK_ENDPOINT}?${params}`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return { status: "unchecked", threats: [] };
    const body = (await res.json()) as { threat?: { threatTypes?: string[] } };
    const threats = body.threat?.threatTypes ?? [];
    return threats.length ? { status: "unsafe", threats } : { status: "safe", threats: [] };
  } catch {
    return { status: "unchecked", threats: [] };
  }
}

/**
 * Checks each URL (the one typed and where it ends up). Unsafe if any is
 * listed; unchecked if any lookup couldn't be made; otherwise safe.
 */
export async function checkWebRisk(urls: readonly string[], opts: WebRiskOptions = {}): Promise<RiskResult> {
  const key = opts.key === undefined ? webRiskKey() : opts.key;
  if (!key) return { status: "unchecked", threats: [] };
  const unique = [...new Set(urls)];
  const results = await Promise.all(unique.map((u) => lookup(u, key, opts.fetch ?? fetch, opts.timeoutMs ?? 3_000)));
  const threats = [...new Set(results.flatMap((r) => r.threats))];
  if (results.some((r) => r.status === "unsafe")) return { status: "unsafe", threats };
  if (results.some((r) => r.status === "unchecked")) return { status: "unchecked", threats: [] };
  return { status: "safe", threats: [] };
}
