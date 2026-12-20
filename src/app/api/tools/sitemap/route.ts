import { NextRequest } from "next/server";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { domainOf, normalizeAuditUrl } from "@/lib/audit/url";
import { crawlSite } from "@/lib/seo-tools/crawl";
import { claimSite } from "@/lib/seo-tools/crawl-guard";
import { fail, limited, ndjson, readJson } from "@/lib/seo-tools/http";

// The crawl stops itself after 270 seconds (CRAWL_BUDGET_MS).
export const maxDuration = 300;

const HOUR = 3_600_000;

/**
 * Crawls a site for the XML sitemap generator: POST { url, skipQuery? }.
 * Answers newline-delimited JSON: start, page (one per address checked),
 * summary, error, done. The browser builds sitemap.xml from the pages.
 * At most 2 requests a second to the site, one crawl of a site at a time.
 */
export async function POST(request: NextRequest) {
  const burst = await rateLimit(clientKey(request.headers, "tools-sitemap-requests"), 30, HOUR);
  if (!burst.ok) return limited("Too many requests.", burst.retryAfterSeconds);
  const body = await readJson(request);
  const parsed = normalizeAuditUrl(body?.url);
  if (!parsed.ok) return fail(400, parsed.error);
  const limit = await rateLimit(clientKey(request.headers, "tools-sitemap"), 5, HOUR);
  if (!limit.ok) return limited("You've reached the limit of 5 sitemap crawls an hour.", limit.retryAfterSeconds);
  const claim = await claimSite("tools-sitemap", domainOf(parsed.url), 10);
  if (!claim.ok) return claim.response;
  const skipQuery = body?.skipQuery !== false;

  return ndjson(
    "Sitemap crawl",
    async (send, signal) => {
      try {
        const outcome = await crawlSite(parsed.url, {
          skipQuery,
          signal,
          onStart: (info) => send({ type: "start", ...info }),
          onPage: (page) => send({ type: "page", page }),
        });
        if (!outcome.ok) send({ type: "error", status: 502, error: outcome.error });
        else send({ type: "summary", summary: outcome.summary });
      } finally {
        await claim.release();
      }
    },
    request.signal,
  );
}
