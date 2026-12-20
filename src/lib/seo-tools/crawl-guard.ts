import "server-only";
import { acquireLease, rateLimit, releaseLease } from "@/lib/security/rate-limit";
import { fail } from "./http";

/** Longer than any crawl can run (the API routes stop at 300 s), so a lost release only delays the next crawl. */
export const CRAWL_LEASE_SECONDS = 300;
const DAY = 24 * 3_600_000;

export type SiteClaim = { ok: true; release: () => Promise<void> } | { ok: false; response: Response };

/**
 * Before a crawl (sitemap generator, broken link checker): one crawl of a
 * site at a time across all server instances and both tools, so the 2
 * requests a second per site hold, plus a daily limit per site and tool.
 * Both are counted in the database (see src/lib/security/rate-limit.ts).
 */
export async function claimSite(tool: string, domain: string, perDay: number): Promise<SiteClaim> {
  const lease = `crawl-site:${domain}`;
  if (!(await acquireLease(lease, CRAWL_LEASE_SECONDS))) {
    return {
      ok: false,
      response: fail(429, `Another crawl of ${domain} is running right now. To keep the load on the site low, only one runs at a time. Try again in a few minutes.`, { "Retry-After": "120" }),
    };
  }
  const daily = await rateLimit(`${tool}-site:${domain}`, perDay, DAY);
  if (!daily.ok) {
    await releaseLease(lease);
    const hours = Math.max(1, Math.ceil(daily.retryAfterSeconds / 3600));
    return {
      ok: false,
      response: fail(429, `${domain} has reached its limit of ${perDay} crawls a day with this tool. Try again in ${hours} hour${hours === 1 ? "" : "s"}.`, { "Retry-After": String(daily.retryAfterSeconds) }),
    };
  }
  return { ok: true, release: () => releaseLease(lease) };
}
