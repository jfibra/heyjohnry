import { NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { fetchUrl } from "@/lib/audit/net";
import { normalizeAuditUrl } from "@/lib/audit/url";
import { NO_STORE, fail, limited, readJson } from "@/lib/seo-tools/http";
import { agentById } from "@/lib/seo-tools/redirects";
import { analyzeSecurityHeaders, versionDisclosures, type HeaderCheckResult } from "@/lib/seo-tools/headers";
import { inspectTls } from "@/lib/seo-tools/tls-inspect";

const HOUR = 3_600_000;
const MAX_HOPS = 10;

/**
 * HTTP header and SSL checker: POST { url, agent?: "bot" | "desktop" | "phone" }.
 * Follows the address (each hop through the audit's fetchUrl, so private and
 * local addresses are refused) without reading the body, grades the last
 * response's security headers, then opens a TLS connection to the final host
 * to read its certificate. Answers a HeaderCheckResult or { error }.
 */
export async function POST(request: NextRequest) {
  const limit = await rateLimit(clientKey(request.headers, "tools-headers"), 60, HOUR);
  if (!limit.ok) return limited("You've checked 60 addresses this hour.", limit.retryAfterSeconds);
  const body = await readJson(request);
  const parsed = normalizeAuditUrl(body?.url);
  if (!parsed.ok) return fail(400, parsed.error);
  const agent = agentById(body?.agent);

  const res = await fetchUrl(parsed.url, {
    maxRedirects: MAX_HOPS,
    headersOnly: true,
    allowInvalidCert: true,
    timeoutMs: 20_000,
    ...(agent.userAgent ? { headers: { "User-Agent": agent.userAgent } } : {}),
  });
  const last = res.hops[res.hops.length - 1];
  if (!res.ok && !last) return fail(502, res.error ?? "The check stopped.");

  const final = new URL(res.ok ? res.finalUrl : last.url);
  const https = final.protocol === "https:";
  // The certificate that matters is the final host's. On a plain-http site, look for one anyway.
  const tlsTarget = new URL(final.href);
  if (!https) tlsTarget.protocol = "https:";
  const tls = await inspectTls(tlsTarget, { timeoutMs: 10_000 });

  const headers = res.ok ? res.headers : last.headers;
  const result: HeaderCheckResult = {
    url: parsed.url.href,
    finalUrl: final.href,
    status: res.ok ? res.status : last.status,
    agent: agent.id,
    hops: res.hops.map((h) => ({ url: h.url, status: h.status, location: h.location, ms: h.ms })),
    headers,
    https,
    security: analyzeSecurityHeaders(headers, https),
    disclosures: versionDisclosures(headers),
    tls: tls.ok ? tls.report : null,
    tlsError: tls.ok ? null : tls.error,
    totalMs: res.totalMs,
    ...(res.ok ? {} : { error: res.error ?? "The check stopped." }),
  };
  return NextResponse.json(result, { headers: NO_STORE });
}
