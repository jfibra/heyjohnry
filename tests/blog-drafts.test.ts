import { test } from "node:test";
import assert from "node:assert/strict";
import { readPosts } from "../scripts/blog/posts.mjs";
import { initialNewsPosts } from "../src/data/news.ts";

type Post = { slug: string; draft: boolean; content: string };

test("drafts are left out of the published posts", () => {
  const all: Post[] = readPosts({ includeDrafts: true });
  const published: Post[] = readPosts();
  const drafts = all.filter((p) => p.draft);
  assert.ok(drafts.length > 0, "expected at least one draft post");
  for (const d of drafts) {
    assert.ok(!published.some((p) => p.slug === d.slug), `${d.slug} is a draft but was published`);
    assert.ok(!initialNewsPosts.some((p) => p.slug === d.slug), `${d.slug} is in src/data/news.ts`);
  }
});

test("published posts show no TODO-JOHNRY placeholders (notes in HTML comments are allowed)", () => {
  for (const p of readPosts() as Post[]) {
    assert.ok(!p.content.replace(/<!--[\s\S]*?-->/g, "").includes("TODO-JOHNRY"), p.slug);
  }
});
