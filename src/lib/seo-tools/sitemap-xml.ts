/**
 * sitemap.xml from a list of pages, the way Google's sitemap guide describes
 * it: UTF-8, absolute <loc> URLs with XML special characters escaped, and an
 * optional <lastmod>. Google ignores <priority> and <changefreq>, so they
 * aren't written. Runs in the browser; no imports.
 */

export interface SitemapEntry {
  url: string;
  /** ISO date or date-time. */
  lastmod?: string | null;
}

/** Google's limits for one sitemap file. */
export const SITEMAP_MAX_URLS = 50_000;

export function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!);
}

/** "2026-12-01T08:00:00.000Z" → "2026-12-01"; null when it isn't a date. */
export function lastmodDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  if (Number.isNaN(time)) return null;
  return new Date(time).toISOString().slice(0, 10);
}

export function buildSitemapXml(entries: SitemapEntry[], options: { lastmod?: boolean } = {}): string {
  const seen = new Set<string>();
  const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
  for (const entry of entries) {
    if (seen.has(entry.url) || seen.size >= SITEMAP_MAX_URLS) continue;
    seen.add(entry.url);
    const date = options.lastmod ? lastmodDate(entry.lastmod) : null;
    lines.push(`  <url>`, `    <loc>${escapeXml(entry.url)}</loc>`);
    if (date) lines.push(`    <lastmod>${date}</lastmod>`);
    lines.push(`  </url>`);
  }
  lines.push("</urlset>");
  return `${lines.join("\n")}\n`;
}
