import type { MetadataRoute } from "next";
import { fetchMyDailyKitSitemap } from "@/lib/mydailykit";
import {
  getPublishedPosts,
  getPublishedProjects,
  getPublishedTools,
  getSeoOverrides,
} from "@/lib/content/public";
import type { SeoPage } from "@/lib/studio/types";

type SitemapEntry = MetadataRoute.Sitemap[number];

const DETAIL_PATH = /^\/(projects|tools|news)\/[^/]+$/;
// /links is the noindex bio-link page; keep it out even if added as an override.
const RESERVED_PATH = /^\/(studio|api|_next|links)(\/|$)/;

function normalizePath(path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return p.length > 1 ? p.replace(/\/+$/, "") : p;
}

function pathOfUrl(url: string): string {
  try {
    return normalizePath(new URL(url).pathname);
  } catch {
    return url;
  }
}

/**
 * Applies Studio → SEO Management settings: drops noindex / excluded paths,
 * sets priority and change frequency, and adds override-only paths (for
 * example pages that MyDailyKit doesn't list). De-duplicates by path.
 */
function applySeoOverrides(
  entries: MetadataRoute.Sitemap,
  base: string,
  overrides: SeoPage[],
  liveDetailPaths: Set<string>
): MetadataRoute.Sitemap {
  const byPath = new Map(overrides.map((o) => [normalizePath(o.path), o]));
  const seen = new Set<string>();
  const out: MetadataRoute.Sitemap = [];

  for (const entry of entries) {
    const path = pathOfUrl(entry.url);
    if (seen.has(path)) continue;
    seen.add(path);
    const o = byPath.get(path);
    if (o && (!o.robots_index || !o.include_in_sitemap)) continue;
    out.push(
      o
        ? {
            ...entry,
            ...(o.sitemap_priority !== null && o.sitemap_priority !== undefined
              ? { priority: Number(o.sitemap_priority) }
              : {}),
            ...(o.change_frequency
              ? { changeFrequency: o.change_frequency as SitemapEntry["changeFrequency"] }
              : {}),
          }
        : entry
    );
  }

  for (const o of overrides) {
    const path = normalizePath(o.path);
    if (seen.has(path) || !o.robots_index || !o.include_in_sitemap) continue;
    if (RESERVED_PATH.test(path)) continue;
    if (DETAIL_PATH.test(path) && !liveDetailPaths.has(path)) continue;
    seen.add(path);
    out.push({
      url: path === "/" ? `${base}/` : `${base}${path}`,
      lastModified: new Date(o.updated_at),
      changeFrequency:
        (o.change_frequency as SitemapEntry["changeFrequency"]) || "monthly",
      priority:
        o.sitemap_priority !== null && o.sitemap_priority !== undefined
          ? Number(o.sitemap_priority)
          : 0.5,
    });
  }
  return out;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Published content comes from Studio (falls back to src/data when the
  // database is unavailable), so drafts never reach the sitemap.
  const [remote, initialProjects, allTools, initialNewsPosts, seoOverrides] =
    await Promise.all([
      fetchMyDailyKitSitemap(),
      getPublishedProjects(),
      getPublishedTools(),
      getPublishedPosts(),
      getSeoOverrides(),
    ]);
  // Tools hosted elsewhere have no page on this site
  const toolsList = allTools.filter((t) => !t.url);
  const lastModifiedOf = (item: { updatedAt?: string }) =>
    item.updatedAt ? new Date(item.updatedAt) : new Date();
  const liveDetailPaths = new Set<string>([
    ...initialProjects.map((p) => `/projects/${p.slug}`),
    ...toolsList.map((t) => `/tools/${t.slug}`),
    ...initialNewsPosts.map((n) => `/news/${n.slug}`),
  ]);
  // Our own content knows when posts and projects last changed; prefer that
  // over MyDailyKit's lastmod so Google sees real "updated" dates.
  const contentLastMod = new Map<string, Date>();
  for (const p of initialProjects) if (p.updatedAt) contentLastMod.set(`/projects/${p.slug}`, new Date(p.updatedAt));
  for (const n of initialNewsPosts) {
    const date = n.updatedAt || n.publishedAtIso || n.publishedAt;
    if (date) contentLastMod.set(`/news/${n.slug}`, new Date(date));
  }
  const newestPost = [...contentLastMod.entries()]
    .filter(([path]) => path.startsWith("/news/"))
    .reduce<Date | null>((max, [, d]) => (!max || d > max ? d : max), null);
  if (newestPost) contentLastMod.set("/news", newestPost);

  if (remote && Array.isArray(remote.urls) && remote.urls.length > 0) {
    const base = remote.baseUrl.replace(/\/$/, "");

    // Detail pages that actually exist in this build (liveDetailPaths, above).
    // MyDailyKit can still list removed projects/posts, and can return the
    // same path twice (once as an SEO page, once as a submitted URL).
    const isDetailPath = (path: string) =>
      /^\/(projects|tools|news)\/[^/]+$/.test(path);

    const byPath = new Map<string, MetadataRoute.Sitemap[number]>();
    for (const entry of remote.urls) {
      const path =
        entry.path === "/" ? "/" : entry.path.replace(/\/+$/, "");
      if (isDetailPath(path) && !liveDetailPaths.has(path)) continue;
      if (byPath.has(path)) continue;
      byPath.set(path, {
        url: path === "/" ? `${base}/` : `${base}${path}`,
        lastModified: contentLastMod.get(path) ?? (entry.lastmod ? new Date(entry.lastmod) : new Date()),
        changeFrequency: entry.changefreq || "weekly",
        priority: typeof entry.priority === "number" ? entry.priority : 0.7,
      });
    }

    // Detail pages MyDailyKit doesn't know about yet
    for (const path of liveDetailPaths) {
      if (byPath.has(path)) continue;
      byPath.set(path, {
        url: `${base}${path}`,
        lastModified: contentLastMod.get(path) ?? new Date(),
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }

    return applySeoOverrides(
      [...byPath.values()],
      base,
      seoOverrides,
      liveDetailPaths
    );
  }

  // Safe local fallback if MyDailyKit is unreachable
  const baseUrl = "https://heyjohnry.com";

  const staticRoutes = [
    "",
    "/projects",
    "/tools",
    "/services",
    "/about",
    "/news",
    "/contact",
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: contentLastMod.get(route) ?? new Date(),
    changeFrequency: "weekly" as const,
    priority: route === "" ? 1.0 : 0.8,
  }));

  const toolRoutes = toolsList.map((tool) => ({
    url: `${baseUrl}/tools/${tool.slug}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.9,
  }));

  const projectRoutes = initialProjects.map((p) => ({
    url: `${baseUrl}/projects/${p.slug}`,
    lastModified: lastModifiedOf(p),
    changeFrequency: "monthly" as const,
    priority: 0.85,
  }));

  const newsRoutes = initialNewsPosts.map((post) => ({
    url: `${baseUrl}/news/${post.slug}`,
    lastModified: contentLastMod.get(`/news/${post.slug}`) ?? lastModifiedOf(post),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return applySeoOverrides(
    [...staticRoutes, ...toolRoutes, ...projectRoutes, ...newsRoutes],
    baseUrl,
    seoOverrides,
    liveDetailPaths
  );
}
