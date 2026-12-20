import { NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { fetchUrl } from "@/lib/audit/net";
import { normalizeAuditUrl } from "@/lib/audit/url";
import { NO_STORE, fail, limited, readJson } from "@/lib/seo-tools/http";
import { agentById, findMetaRefresh, type RedirectResult } from "@/lib/seo-tools/redirects";

const HOUR = 3_600_000;
const MAX_HOPS = 10;

/**
 * Follows an address hop by hop and reports every response: POST
 * { url, agent?: "bot" | "desktop" | "phone" }. Each hop goes through the
 * audit's fetchUrl, so a redirect to a private or local address stops the
 * check. Answers a RedirectResult or { error }.
 */
export async function POST(request: NextRequest) {
  const limit = await rateLimit(clientKey(request.headers, "tools-redirects"), 60, HOUR);
  if (!limit.ok) return limited("You've checked 60 addresses this hour.", limit.retryAfterSeconds);
  const body = await readJson(request);
  const parsed = normalizeAuditUrl(body?.url);
  if (!parsed.ok) return fail(400, parsed.error);
  const agent = agentById(body?.agent);
  const res = await fetchUrl(parsed.url, {
    maxRedirects: MAX_HOPS,
    maxBytes: 300_000,
    timeoutMs: 20_000,
    ...(agent.userAgent ? { headers: { "User-Agent": agent.userAgent } } : {}),
  });
  const last = res.hops[res.hops.length - 1];
  const isHtml = (res.headers["content-type"] ?? "").toLowerCase().includes("html");
  const result: RedirectResult = {
    url: parsed.url.href,
    hops: res.hops.map((h) => ({ url: h.url, status: h.status, location: h.location, headers: h.headers, ms: h.ms })),
    finalUrl: res.ok ? res.finalUrl : null,
    agent: agent.id,
    metaRefresh: res.ok && isHtml && last?.status === 200 ? findMetaRefresh(res.body, res.finalUrl) : null,
    ...(res.ok ? {} : { error: res.error ?? "The check stopped." }),
  };
  if (!res.ok && res.hops.length === 0) return fail(502, result.error!);
  return NextResponse.json(result, { headers: NO_STORE });
}
