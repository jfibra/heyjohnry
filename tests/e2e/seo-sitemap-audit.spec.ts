import { test, expect } from "@playwright/test";

/**
 * Crawls every URL listed in /sitemap.xml and fails if:
 *  - any page returns a non-200 status,
 *  - two pages share the same <title> or <meta name="description">,
 *  - any <img> element has a missing or empty alt attribute.
 */

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractTitle(html: string): string {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? decodeEntities(match[1]) : "";
}

function extractMetaDescription(html: string): string {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const tag of metaTags) {
    if (!/\bname\s*=\s*["']description["']/i.test(tag)) continue;
    const content = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (content) return decodeEntities(content[1] ?? content[2] ?? "");
  }
  return "";
}

function findImagesWithoutAlt(html: string): string[] {
  // Strip <script>, <style>, <noscript>, and <template> blocks so we only check real DOM <img> tags.
  const cleaned = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript\b[\s\S]*?<\/noscript>/gi, "")
    .replace(/<template\b[\s\S]*?<\/template>/gi, "");

  const bad: string[] = [];
  const imgTags = cleaned.match(/<img\b[^>]*>/gi) ?? [];
  for (const tag of imgTags) {
    const altMatch = tag.match(/\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const altValue = altMatch ? (altMatch[1] ?? altMatch[2] ?? "").trim() : null;
    if (!altValue) {
      const srcMatch = tag.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const src = srcMatch ? (srcMatch[1] ?? srcMatch[2] ?? "unknown") : "unknown";
      bad.push(`${altMatch ? 'empty alt=""' : "missing alt"} on ${src.slice(0, 120)}`);
    }
  }
  return bad;
}

test("every sitemap URL has a unique title & description and no <img> with missing or empty alt", async ({
  request,
}) => {
  test.setTimeout(120_000);

  const sitemapRes = await request.get("/sitemap.xml");
  expect(sitemapRes.status(), "GET /sitemap.xml").toBe(200);
  const xml = await sitemapRes.text();

  const paths = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => {
    const u = new URL(m[1].trim());
    return u.pathname;
  });
  expect(paths.length, "sitemap.xml should contain URLs").toBeGreaterThan(10);

  const titles = new Map<string, string[]>();
  const descriptions = new Map<string, string[]>();
  const missingTitles: string[] = [];
  const missingDescriptions: string[] = [];
  const badImages: string[] = [];

  for (const path of paths) {
    const res = await request.get(path);
    expect(res.status(), `GET ${path}`).toBe(200);
    const html = await res.text();

    const title = extractTitle(html);
    if (!title) {
      missingTitles.push(path);
    } else {
      const list = titles.get(title) ?? [];
      list.push(path);
      titles.set(title, list);
    }

    const desc = extractMetaDescription(html);
    if (!desc) {
      missingDescriptions.push(path);
    } else {
      const list = descriptions.get(desc) ?? [];
      list.push(path);
      descriptions.set(desc, list);
    }

    for (const issue of findImagesWithoutAlt(html)) {
      badImages.push(`${path}: ${issue}`);
    }
  }

  const duplicateTitles = [...titles.entries()]
    .filter(([, pages]) => pages.length > 1)
    .map(([t, pages]) => `"${t}" shared by [${pages.join(", ")}]`);

  const duplicateDescriptions = [...descriptions.entries()]
    .filter(([, pages]) => pages.length > 1)
    .map(([d, pages]) => `"${d}" shared by [${pages.join(", ")}]`);

  expect(missingTitles, "Pages missing <title>").toEqual([]);
  expect(missingDescriptions, "Pages missing meta description").toEqual([]);
  expect(duplicateTitles, "Duplicate <title> across sitemap URLs").toEqual([]);
  expect(duplicateDescriptions, "Duplicate meta descriptions across sitemap URLs").toEqual([]);
  expect(badImages, "<img> tags with missing or empty alt").toEqual([]);
});
