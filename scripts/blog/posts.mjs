// Reads the repo-owned blog posts in content/blog/*.md (simple "key: value"
// frontmatter followed by Markdown). Shared by the blog build scripts.
//
// Optional "artwork: /blog/art/<slug>.jpg" puts that image on the generated
// cover instead of the motif.
//
// A post with "draft: true" is left out unless includeDrafts is set: it gets
// a cover (build-covers.mjs) but never reaches src/data/news.ts, the database
// migration or the sitemap. Remove the line to publish it.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const contentDir = path.join(root, "content/blog");

const MOTIF_BY_CATEGORY = { Engineering: "code", "AI & Technology": "circuit", "Strategy & SEO": "graph" };

/** `dir` defaults to content/blog (tests pass their own folder). */
export function readPosts({ includeDrafts = false, dir = contentDir } = {}) {
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const raw = readFileSync(path.join(dir, file), "utf8").replace(/\r\n?/g, "\n");
      const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
      if (!match) throw new Error(`${file}: missing frontmatter`);
      const meta = {};
      for (const line of match[1].split("\n")) {
        const kv = /^(\w+):\s*(.*)$/.exec(line);
        if (kv) meta[kv[1]] = kv[2].trim();
      }
      for (const key of ["slug", "title", "category", "publishedAt", "updatedAt", "excerpt", "seoDescription"]) {
        if (!meta[key]) throw new Error(`${file}: frontmatter is missing "${key}"`);
      }
      return {
        slug: meta.slug,
        title: meta.title,
        category: meta.category,
        tags: (meta.tags || "").split(",").map((t) => t.trim()).filter(Boolean),
        publishedAt: meta.publishedAt,
        updatedAt: meta.updatedAt,
        excerpt: meta.excerpt,
        seoTitle: meta.seoTitle || undefined,
        seoDescription: meta.seoDescription,
        motif: meta.motif || MOTIF_BY_CATEGORY[meta.category] || "code",
        // A JPEG or PNG under public/ (e.g. /blog/art/<slug>.jpg) shown on the
        // cover in place of the motif.
        artwork: meta.artwork || undefined,
        draft: meta.draft === "true",
        content: match[2].trim() + "\n",
      };
    })
    .filter((post) => includeDrafts || !post.draft)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
