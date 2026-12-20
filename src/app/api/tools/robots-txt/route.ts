import { NextRequest, NextResponse } from "next/server";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { fetchUrl } from "@/lib/audit/net";
import { normalizeAuditUrl } from "@/lib/audit/url";
import { NO_STORE, fail, limited, readJson } from "@/lib/seo-tools/http";

const HOUR = 3_600_000;
const MAX_BYTES = 512 * 1024;

/**
 * Fetches a site's robots.txt for the robots.txt tester: POST { url }.
 * Answers { url, finalUrl, status, body, truncated } or { error }.
 * The testing itself runs in the browser.
 */
export async function POST(request: NextRequest) {
  const limit = await rateLimit(clientKey(request.headers, "tools-robots"), 30, HOUR);
  if (!limit.ok) return limited("You've fetched 30 robots.txt files this hour.", limit.retryAfterSeconds);
  const body = await readJson(request);
  const parsed = normalizeAuditUrl(body?.url);
  if (!parsed.ok) return fail(400, parsed.error);
  const robotsUrl = new URL("/robots.txt", parsed.url);
  const res = await fetchUrl(robotsUrl, { maxBytes: MAX_BYTES, timeoutMs: 10_000, headers: { Accept: "text/plain,*/*;q=0.5" } });
  if (!res.ok) return fail(502, res.error ?? "The site couldn't be reached.");
  const type = (res.headers["content-type"] ?? "").toLowerCase();
  // A 200 with an HTML page (some hosts send their 404 page this way) isn't a robots.txt file.
  const html = type.includes("html") || /^\s*<(!doctype|html)/i.test(res.body);
  return NextResponse.json(
    {
      url: robotsUrl.href,
      finalUrl: res.finalUrl,
      status: res.status,
      body: res.status === 200 && !html ? res.body : "",
      html: res.status === 200 && html,
      truncated: res.truncated,
      redirects: res.hops.length - 1,
    },
    { headers: NO_STORE },
  );
}
