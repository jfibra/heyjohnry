/**
 * One-time (or occasional) full submission: every URL in the live sitemap.
 *
 *   npm run indexnow:all              # submit
 *   npm run indexnow:all -- --dry-run # list the URLs only
 *
 * Reads INDEXNOW_KEY from .env.local (or the environment). Checks first that
 * https://heyjohnry.com/<key>.txt serves the same key, because the search
 * engines reject submissions (403) until it does.
 */
import { getIndexNowKey, keyLocation, submitToIndexNow } from "../../src/lib/indexnow.ts";
import { fetchPage, fetchSitemapUrls } from "./sitemap.ts";

const dryRun = process.argv.includes("--dry-run");

const key = getIndexNowKey();
if (!key) {
  console.error("INDEXNOW_KEY is missing or not 32 lowercase hex characters. Add it to .env.local.");
  process.exit(1);
}

const keyFile = await fetchPage(keyLocation(key));
if (keyFile.status !== 200 || keyFile.html !== key) {
  console.error(
    `The key file ${keyLocation(key)} is not live (HTTP ${keyFile.status}).\n` +
      "Add INDEXNOW_KEY to the Vercel project (Production) with the same value as .env.local, redeploy, then run this again."
  );
  if (!dryRun) process.exit(1);
}

const urls = await fetchSitemapUrls();
console.log(`Sitemap: ${urls.length} URL(s)`);
if (dryRun) {
  for (const url of urls) console.log(`  ${url}`);
  process.exit(0);
}

// force: this script targets the live site on purpose, from any machine.
const result = await submitToIndexNow(urls, { force: true });
console.log(`Submitted ${result.submitted} of ${urls.length} URL(s).`);
process.exit(result.submitted === urls.length ? 0 : 1);
