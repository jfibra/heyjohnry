import { NextRequest } from "next/server";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { domainOf, normalizeAuditUrl } from "@/lib/audit/url";
import { checkSiteLinks } from "@/lib/seo-tools/broken-links";
import { claimSite } from "@/lib/seo-tools/crawl-guard";
import { fail, limited, ndjson, readJson } from "@/lib/seo-tools/http";

// The check stops itself after 270 seconds (BROKEN_TOTAL_BUDGET_MS).
export const maxDuration = 300;

const HOUR = 3_600_000;

/**
 * Broken link checker: POST { url, checkOtherSites? }. Crawls up to 100
 * pages, then checks every link on them. Answers newline-delimited JSON:
 * start, page (one per page crawled), checking (how many links), progress,
 * link (each broken or unchecked link), result, error, done. At most 2 requests a second to any one site, one
 * crawl of a site at a time, and a site that answers 429 or 503 isn't asked
 * again.
 */
export async function POST(request: NextRequest) {
  const burst = await rateLimit(clientKey(request.headers, "tools-links-requests"), 30, HOUR);
  if (!burst.ok) return limited("Too many requests.", burst.retryAfterSeconds);
  const body = await readJson(request);
  const parsed = normalizeAuditUrl(body?.url);
  if (!parsed.ok) return fail(400, parsed.error);
  const limit = await rateLimit(clientKey(request.headers, "tools-links"), 5, HOUR);
  if (!limit.ok) return limited("You've reached the limit of 5 link checks an hour.", limit.retryAfterSeconds);
  const claim = await claimSite("tools-links", domainOf(parsed.url), 10);
  if (!claim.ok) return claim.response;
  const checkOtherSites = body?.checkOtherSites !== false;

  return ndjson(
    "Broken link check",
    async (send, signal) => {
      try {
        let lastProgress = 0;
        const outcome = await checkSiteLinks(parsed.url, {
          checkOtherSites,
          signal,
          onStart: (info) => send({ type: "start", ...info }),
          onPage: (page) => send({ type: "page", url: page.url, status: page.status }),
          onChecking: (total) => send({ type: "checking", total }),
          onLink: (link) => send({ type: "link", link }),
          onProgress: (checked, total) => {
            // A few updates a second is plenty for a progress bar.
            const now = Date.now();
            if (checked === total || now - lastProgress > 250) {
              lastProgress = now;
              send({ type: "progress", checked, total });
            }
          },
        });
        if (!outcome.ok) send({ type: "error", status: 502, error: outcome.error });
        else send({ type: "result", summary: outcome.summary, links: outcome.links });
      } finally {
        await claim.release();
      }
    },
    request.signal,
  );
}
