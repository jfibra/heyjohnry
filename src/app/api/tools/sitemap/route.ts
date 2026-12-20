import { NextRequest } from "next/server";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { domainOf, normalizeAuditUrl } from "@/lib/audit/url";
import { crawlSite } from "@/lib/seo-tools/crawl";
import { fail, limited, ndjson, readJson } from "@/lib/seo-tools/http";

// The crawl stops itself after 100 seconds.
export const maxDuration = 120;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/**
 * Crawls a site for the XML sitemap generator: POST { url, skipQuery? }.
 * Answers newline-delimited JSON: start, page (one per address checked),
 * summary, error, done. The browser builds sitemap.xml from the pages.
 */
export async function POST(request: NextRequest) {
  const burst = rateLimit(clientKey(request.headers, "tools-sitemap-requests"), 30, HOUR);
  if (!burst.ok) return limited("Too many requests.", burst.retryAfterSeconds);
  const body = await readJson(request);
  const parsed = normalizeAuditUrl(body?.url);
  if (!parsed.ok) return fail(400, parsed.error);
  const limit = rateLimit(clientKey(request.headers, "tools-sitemap"), 5, HOUR);
  if (!limit.ok) return limited("You've reached the limit of 5 sitemap crawls an hour.", limit.retryAfterSeconds);
  const domain = domainOf(parsed.url);
  const perSite = rateLimit(`tools-sitemap-site:${domain}`, 10, DAY);
  if (!perSite.ok) return fail(429, `${domain} has been crawled 10 times today, which is the daily limit per site. Try again tomorrow.`);
  const skipQuery = body?.skipQuery !== false;

  return ndjson(
    "Sitemap crawl",
    async (send, signal) => {
      const outcome = await crawlSite(parsed.url, {
        skipQuery,
        signal,
        onStart: (info) => send({ type: "start", ...info }),
        onPage: (page) => send({ type: "page", page }),
      });
      if (!outcome.ok) send({ type: "error", status: 502, error: outcome.error });
      else send({ type: "summary", summary: outcome.summary });
    },
    request.signal,
  );
}
