/**
 * Honest sitemap lastmod (src/data/contentDates.ts), the long-form case
 * studies (src/data/caseStudyBodies.ts) and the measured compressor size pages.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { NEWS_TEMPLATE_DATE, PAGE_CONTENT_DATES, PROJECT_TEMPLATE_DATE } from "../src/data/contentDates.ts";
import { caseStudyBodies } from "../src/data/caseStudyBodies.ts";
import { projects } from "../src/data/projects.ts";
import { compressorSizes } from "../src/data/toolGuides.ts";

const ROOT = new URL("..", import.meta.url).pathname;
const TOOLS_DIR = "src/app/(site)/tools";
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The folder or files whose changes change what a reader sees on each page. */
function ownPaths(route: string): string[] {
  const exact: Record<string, string[]> = {
    "/": ["src/app/(site)/page.tsx"],
    "/about": ["src/app/(site)/about/page.tsx"],
    "/about/intro-video": ["src/app/(site)/about/intro-video"],
    "/contact": ["src/app/(site)/contact"],
    "/services": ["src/app/(site)/services/page.tsx"],
    "/projects": ["src/app/(site)/projects/page.tsx"],
    "/tools": [`${TOOLS_DIR}/page.tsx`],
    "/news": ["src/app/(site)/news/page.tsx"],
    "/privacy": ["src/app/(site)/privacy"],
  };
  if (exact[route]) return exact[route];
  const size = /^\/tools\/image-compressor\/[^/]+$/.exec(route);
  if (size) return [`${TOOLS_DIR}/image-compressor`];
  if (route.startsWith("/tools/")) return [`${TOOLS_DIR}/${route.slice("/tools/".length)}`];
  return [`src/app/(site)${route}`];
}

function lastCommitDay(paths: string[]): string | null {
  try {
    const out = execFileSync("git", ["-C", ROOT, "log", "-1", "--format=%cs", "--", ...paths], { encoding: "utf8" }).trim();
    return out || null;
  } catch {
    return null;
  }
}

test("every page in the sitemap that is defined in code has a content date", () => {
  const toolPages = readdirSync(ROOT + TOOLS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(`${ROOT}${TOOLS_DIR}/${d.name}/page.tsx`))
    .map((d) => `/tools/${d.name}`);
  const expected = [
    "/", "/about", "/about/intro-video", "/contact", "/services", "/projects", "/tools", "/news", "/privacy",
    "/services/nextjs-development", "/services/saas-mvp-development", "/web-developer-cebu", "/hire-filipino-web-developer",
    ...toolPages,
    ...compressorSizes.map((s) => s.guide.route),
  ];
  const missing = expected.filter((r) => !PAGE_CONTENT_DATES[r]);
  assert.deepEqual(missing, [], "add these routes to src/data/contentDates.ts");
  for (const r of Object.keys(PAGE_CONTENT_DATES)) {
    assert.ok(expected.includes(r), `${r} is in contentDates.ts but isn't a page`);
    assert.ok(existsSync(ROOT + ownPaths(r)[0]), `${r}: ${ownPaths(r)[0]} doesn't exist`);
  }
});

test("content dates are real calendar dates and never in the future", () => {
  const tomorrow = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
  for (const [route, day] of [...Object.entries(PAGE_CONTENT_DATES), ["(project template)", PROJECT_TEMPLATE_DATE], ["(news template)", NEWS_TEMPLATE_DATE]]) {
    assert.match(day, DAY, route);
    assert.equal(new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10), day, `${route}: ${day} isn't a date`);
    assert.ok(day <= tomorrow, `${route}: ${day} is in the future`);
  }
});

test("no content date is older than the last commit to the page's own files", (t) => {
  if (!lastCommitDay(["package.json"])) return t.skip("no git history here");
  const stale: string[] = [];
  const check = (label: string, recorded: string, paths: string[]) => {
    const changed = lastCommitDay(paths);
    if (changed && recorded < changed) stale.push(`${label}: recorded ${recorded}, changed ${changed} (${paths.join(", ")})`);
  };
  for (const [route, day] of Object.entries(PAGE_CONTENT_DATES)) check(route, day, ownPaths(route));
  check("PROJECT_TEMPLATE_DATE", PROJECT_TEMPLATE_DATE, ["src/app/(site)/projects/[slug]", "src/data/caseStudyBodies.ts"]);
  check("NEWS_TEMPLATE_DATE", NEWS_TEMPLATE_DATE, ["src/app/(site)/news/[slug]"]);
  assert.deepEqual(stale, [], "update src/data/contentDates.ts if readers would notice the change");
});

const visibleWords = (md: string) =>
  (md.replace(/<!--[\s\S]*?-->/g, "").replace(/[#*`]/g, " ").match(/[A-Za-z0-9][A-Za-z0-9'’\-.,]*/g) ?? []).length;

test("each live project has a long-form case study whose notes stay hidden", () => {
  const live = projects.map((p) => p.slug);
  assert.deepEqual(Object.keys(caseStudyBodies).sort(), [...live].sort());
  for (const [slug, md] of Object.entries(caseStudyBodies)) {
    const words = visibleWords(md);
    // With the summary, results and links already on the page, this brings each case study to 500–800 words.
    assert.ok(words >= 300 && words <= 450, `${slug}: ${words} words`);
    const visible = md.replace(/<!--[\s\S]*?-->/g, "");
    assert.ok(!visible.includes("TODO"), `${slug}: a TODO outside an HTML comment would render`);
    // Each comment sits on its own line, as the Markdown renderer expects.
    for (const line of md.split("\n")) if (line.includes("<!--")) assert.ok(line.startsWith("<!--") && line.trimEnd().endsWith("-->"), `${slug}: ${line.slice(0, 40)}`);
    assert.match(md, /TODO-JOHNRY: Add a "### Results" section with real figures only/);
    assert.ok(!/free delivery/i.test(visible), `${slug}: the client's site now charges for delivery`);
  }
});

test("the case study migration matches the data file and never overwrites Studio text", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261221210000_case_study_bodies.sql", import.meta.url), "utf8");
  const fieldnoteSql = readFileSync(new URL("../supabase/migrations/20261225100000_add_fieldnote_project.sql", import.meta.url), "utf8");
  const tag = "$" + "case" + "$";
  const blocks = [...sql.matchAll(/set case_study = \$case\$([\s\S]*?)\$case\$\n where slug = '([a-z0-9-]+)'\n   and coalesce\(btrim\(case_study\), ''\) = '';/g)];
  const fieldnoteMatch = fieldnoteSql.match(/\$case\$([\s\S]*?)\$case\$/);
  assert.ok(fieldnoteMatch, "fieldnote migration contains case_study block");
  const bySlug = new Map<string, string>([
    ...blocks.map(([, body, slug]) => [slug, body] as const),
    ["fieldnote", fieldnoteMatch[1]],
  ]);
  assert.equal(bySlug.size, Object.keys(caseStudyBodies).length);
  for (const [slug, body] of bySlug) assert.equal(body, caseStudyBodies[slug], slug);
  for (const body of Object.values(caseStudyBodies)) assert.ok(!body.includes(tag));
  assert.doesNotMatch(sql, /\b(delete|drop|alter|insert)\b/i);
  assert.match(fieldnoteSql, /on conflict \(slug\) do nothing/i);
});

test("each compressor size page has its own measured results table", () => {
  const seen = new Set<string>();
  for (const size of compressorSizes) {
    const section = size.guide.sections?.find((s) => s.table);
    assert.ok(section, `${size.slug}: no measured section`);
    const table = section.table!;
    assert.deepEqual(table.head, ["Image", "Original", "JPG", "WebP", "AVIF"]);
    assert.equal(table.rows.length, 3);
    for (const row of table.rows) assert.equal(row.length, 5);
    assert.match(table.caption, /measured in Chrome on 21 December 2026/);
    const key = JSON.stringify(table.rows.map((r) => r.slice(2)));
    assert.ok(!seen.has(key), `${size.slug}: same results as another page`);
    seen.add(key);
    // Every result is under that page's limit (sizes as shown, 1 KB = 1,000 bytes).
    for (const row of table.rows)
      for (const cell of row.slice(2)) {
        const m = /^([\d.,]+) (KB|MB)/.exec(cell);
        assert.ok(m, cell);
        const bytes = parseFloat(m[1].replace(/,/g, "")) * (m[2] === "MB" ? 1e6 : 1e3);
        assert.ok(bytes <= size.bytes, `${size.slug}: ${cell} is over the limit`);
      }
  }
});
