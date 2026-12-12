/** Shared by the IndexNow scripts: read every page URL from the live sitemap. */

export const SITE = "https://heyjohnry.com";
const USER_AGENT = "heyjohnry-indexnow/1.0 (+https://heyjohnry.com)";

function decodeXml(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Page URLs in a sitemap, following sitemap indexes (up to 3 levels). */
export async function fetchSitemapUrls(sitemapUrl = `${SITE}/sitemap.xml`, depth = 0): Promise<string[]> {
  const response = await fetch(sitemapUrl, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`${sitemapUrl}: HTTP ${response.status}`);
  const xml = await response.text();
  const locs = [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => decodeXml(m[1]));

  if (/<sitemapindex[\s>]/i.test(xml)) {
    if (depth >= 3) return [];
    const nested: string[] = [];
    for (const child of locs) nested.push(...(await fetchSitemapUrls(child, depth + 1)));
    return [...new Set(nested)];
  }
  return [...new Set(locs)];
}

export async function fetchPage(url: string): Promise<{ status: number; html: string }> {
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT }, redirect: "manual", signal: AbortSignal.timeout(20_000) });
  return { status: response.status, html: response.status === 200 ? await response.text() : "" };
}
