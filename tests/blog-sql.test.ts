import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { buildBlogSql, nextMigrationStamp, q, slugify } from "../scripts/blog/sql.mjs";
import { initialNewsPosts } from "../src/data/news.ts";

const migrations = path.resolve(import.meta.dirname, "../supabase/migrations");

const post = {
  id: "post-test",
  slug: "test-post",
  title: "A test post",
  excerpt: "Excerpt",
  content: "## Heading\n\nBody with 'quotes'.",
  category: "Hiring & Costs",
  tags: ["Next.js", "Web Development"],
  author: "Johnry Fibra",
  publishedAt: "2026-12-12",
  seoDescription: "Search description",
  coverImage: "/blog/test-post.png",
};

test("slugs match the ones already in the database", () => {
  assert.equal(slugify("Next.js"), "nextjs");
  assert.equal(slugify("React 19"), "react-19");
  assert.equal(slugify("AI & Technology"), "ai-technology");
  assert.equal(slugify("Strategy & SEO"), "strategy-seo");
  assert.equal(slugify("Hiring & Costs"), "hiring-costs");
  assert.throws(() => slugify("&&"));
});

test("a new post is created as published; an existing one keeps its Studio status and date", () => {
  const sql = buildBlogSql([post]);
  assert.match(sql, /insert into public\.blog_posts \(/);
  assert.match(sql, /'published',\n {2}'2026-12-12T00:00:00\+08:00'/);
  const update = sql.slice(sql.indexOf("on conflict (slug) do update set"), sql.indexOf(";", sql.indexOf("on conflict (slug) do update set")));
  assert.ok(update.includes("content = excluded.content"));
  assert.ok(!/status|published_at/.test(update), "the update must not touch status or published_at");
  assert.match(sql, /insert into public\.blog_categories \(name, slug\) values \(\$hjpost\$Hiring & Costs\$hjpost\$, 'hiring-costs'\)/);
  assert.match(sql, /\(\$hjpost\$Web Development\$hjpost\$, 'web-development'\)/);
});

test("bad input is refused instead of producing broken SQL", () => {
  assert.throws(() => q("text with $hjpost$ inside"));
  assert.throws(() => buildBlogSql([{ ...post, publishedAt: "Dec 12" }]));
});

test("new migration versions always sort after the existing ones", () => {
  const now = new Date("2026-12-12T14:30:05Z");
  assert.equal(nextMigrationStamp(["20261201000000"], now), "20261212143005");
  assert.equal(nextMigrationStamp(["20261213090000", "20261211100000"], now), "20261213090100");
  assert.equal(nextMigrationStamp(["20261231235900"], now), "20270101000000");
  assert.equal(nextMigrationStamp([], now), "20261212143005");
});

test("the newest blog migration holds the current posts, without drafts", () => {
  const latest = readdirSync(migrations)
    .filter((f) => /^\d{14}_blog_(rewrite|sync)\.sql$/.test(f))
    .sort()
    .at(-1);
  assert.ok(latest?.endsWith("_blog_sync.sql"), "run npm run blog:build");
  const sql = readFileSync(path.join(migrations, latest as string), "utf8");
  assert.equal(sql, buildBlogSql(initialNewsPosts), "the blog migration is out of date: run npm run blog:build");
});
