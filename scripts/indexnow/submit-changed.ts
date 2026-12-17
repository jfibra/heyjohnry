/**
 * After a production deploy: submit only the pages whose content changed.
 *
 *   node scripts/indexnow/submit-changed.ts --state .indexnow-state/fingerprints.json [--dry-run]
 *
 * Each sitemap page is reduced to a fingerprint of what a search engine sees
 * (title, meta description, canonical, robots and the text of <main>; scripts,
 * the RSC payload and the header/footer are ignored). Fingerprints from the
 * previous run come from the --state file (kept as a GitHub Actions artifact).
 * Changed pages, new pages and pages that left the sitemap are submitted;
 * nothing is submitted when nothing changed. The first run only records a
 * baseline.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { getIndexNowKey, submitToIndexNow } from "../../src/lib/indexnow.ts";
import { fetchPage, fetchSitemapUrls } from "./sitemap.ts";

const args = process.argv.slice(2);
const stateIndex = args.indexOf("--state");
const statePath = stateIndex >= 0 && args[stateIndex + 1] ? args[stateIndex + 1] : ".indexnow-state/fingerprints.json";
const dryRun = args.includes("--dry-run");

function pageFingerprint(html: string): string {
  const pick = (re: RegExp) => html.match(re)?.[1]?.trim() ?? "";
  const main = pick(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const text = main
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const parts = [
    pick(/<title[^>]*>([\s\S]*?)<\/title>/i),
    pick(/<meta\s+name="description"\s+content="([^"]*)"/i),
    pick(/<link\s+rel="canonical"\s+href="([^"]*)"/i),
    pick(/<meta\s+name="robots"\s+content="([^"]*)"/i),
    text,
  ];
  return createHash("sha256").update(parts.join("\n")).digest("hex");
}

async function main() {
  if (!getIndexNowKey()) {
    // Without a key nothing can be submitted; keep the old baseline so the
    // changes are still detected once the secret is added. Fail the job: a
    // green run that sent nothing went unnoticed for 25 deploys.
    console.error("::error::INDEXNOW_KEY is missing or not 32 lowercase hex characters; nothing was submitted.");
    process.exitCode = 1;
    return;
  }

  let previous: Record<string, string> | null = null;
  try {
    previous = JSON.parse(await readFile(statePath, "utf8"));
  } catch {
    previous = null;
  }

  const urls = await fetchSitemapUrls();
  const current: Record<string, string> = {};
  const unreachable: string[] = [];
  for (const url of urls) {
    const page = await fetchPage(url);
    if (page.status === 200) current[url] = pageFingerprint(page.html);
    else {
      unreachable.push(`${url} (${page.status})`);
      // Not a content change we can see: keep the previous fingerprint.
      if (previous?.[url]) current[url] = previous[url];
    }
  }
  if (unreachable.length) console.warn(`Could not fetch ${unreachable.length} page(s): ${unreachable.join(", ")}`);

  const save = async () => {
    await mkdir(dirname(statePath), { recursive: true });
    await writeFile(statePath, JSON.stringify(current, null, 2));
  };

  if (!previous) {
    await save();
    console.log(`::warning::No previous fingerprints: recorded a baseline for ${Object.keys(current).length} page(s); nothing submitted.`);
    return;
  }

  const changed = urls.filter((url) => current[url] && current[url] !== previous![url]);
  const removed = Object.keys(previous).filter((url) => !urls.includes(url));
  const toSubmit = [...changed, ...removed];

  if (toSubmit.length === 0) {
    await save();
    console.log(`No content changes across ${urls.length} page(s); nothing submitted.`);
    return;
  }

  console.log(`Changed or new: ${changed.length}${changed.length ? `\n  ${changed.join("\n  ")}` : ""}`);
  console.log(`Removed from the sitemap: ${removed.length}${removed.length ? `\n  ${removed.join("\n  ")}` : ""}`);
  if (dryRun) return;

  // force: the workflow only runs for successful Production deployments.
  const result = await submitToIndexNow(toSubmit, { force: true });
  if (result.submitted === toSubmit.length) await save();
  else {
    console.error("::error::IndexNow submission incomplete; keeping the previous baseline so the next deploy retries.");
    process.exitCode = 1;
  }
}

await main();
