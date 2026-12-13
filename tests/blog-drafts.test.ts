import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { readPosts } from "../scripts/blog/posts.mjs";
import { initialNewsPosts } from "../src/data/news.ts";

type Post = { slug: string; draft: boolean; content: string };

const post = (slug: string, draft: boolean) => `---
slug: ${slug}
title: ${slug}
category: Engineering
publishedAt: 2026-01-01
updatedAt: 2026-01-01
excerpt: Excerpt.
seoDescription: Description.${draft ? "\ndraft: true" : ""}
---

Body.
`;

test("drafts are left out unless includeDrafts is set", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "blog-drafts-"));
  try {
    writeFileSync(path.join(dir, "live.md"), post("live", false));
    writeFileSync(path.join(dir, "wip.md"), post("wip", true));
    const slugs = (posts: Post[]) => posts.map((p) => p.slug).sort();
    assert.deepEqual(slugs(readPosts({ dir })), ["live"]);
    assert.deepEqual(slugs(readPosts({ dir, includeDrafts: true })), ["live", "wip"]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("no draft in content/blog reached the published posts or src/data/news.ts", () => {
  const published: Post[] = readPosts();
  for (const d of (readPosts({ includeDrafts: true }) as Post[]).filter((p) => p.draft)) {
    assert.ok(!published.some((p) => p.slug === d.slug), `${d.slug} is a draft but was published`);
    assert.ok(!initialNewsPosts.some((p) => p.slug === d.slug), `${d.slug} is in src/data/news.ts`);
  }
});

test("published posts show no TODO-JOHNRY placeholders (notes in HTML comments are allowed)", () => {
  for (const p of readPosts() as Post[]) {
    assert.ok(!p.content.replace(/<!--[\s\S]*?-->/g, "").includes("TODO-JOHNRY"), p.slug);
  }
});
