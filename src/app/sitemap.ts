import type { MetadataRoute } from "next";
import { fetchMyDailyKitSitemap } from "@/lib/mydailykit";
import {
  getPublishedPosts,
  getPublishedProjects,
  getPublishedServices,
  getPublishedTools,
  getSeoOverrides,
  getSettingsUpdatedAt,
} from "@/lib/content/public";
import type { SeoPage } from "@/lib/studio/types";
import { compressorSizes } from "@/data/toolGuides";
import { NEWS_TEMPLATE_DATE, PAGE_CONTENT_DATES, PROJECT_TEMPLATE_DATE } from "@/data/contentDates";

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

/** Public pages that are not Studio detail pages (the homepage is ""). */
const STATIC_ROUTES: { path: string; priority: number; changeFrequency: SitemapEntry["changeFrequency"] }[] = [
  { path: "", priority: 1.0, changeFrequency: "weekly" },
  { path: "/projects", priority: 0.8, changeFrequency: "weekly" },
  { path: "/tools", priority: 0.8, changeFrequency: "weekly" },
  { path: "/services", priority: 0.8, changeFrequency: "weekly" },
  { path: "/services/nextjs-development", priority: 0.8, changeFrequency: "monthly" },
  { path: "/services/saas-mvp-development", priority: 0.8, changeFrequency: "monthly" },
  { path: "/web-developer-cebu", priority: 0.8, changeFrequency: "monthly" },
  { path: "/hire-filipino-web-developer", priority: 0.8, changeFrequency: "monthly" },
  { path: "/about", priority: 0.8, changeFrequency: "monthly" },
  { path: "/about/intro-video", priority: 0.6, changeFrequency: "monthly" },
  { path: "/news", priority: 0.8, changeFrequency: "weekly" },
  { path: "/contact", priority: 0.8, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
];

function toDate(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function newest(...dates: (Date | undefined)[]): Date | undefined {
  return dates.reduce<Date | undefined>((max, d) => (d && (!max || d > max) ? d : max), undefined);
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Published content comes from Studio (falls back to src/data when the
  // database is unavailable), so drafts never reach the sitemap.
  const [remote, initialProjects, allTools, initialNewsPosts, seoOverrides, services, settingsUpdated] =
    await Promise.all([
      fetchMyDailyKitSitemap(),
      getPublishedProjects(),
      getPublishedTools(),
      getPublishedPosts(),
      getSeoOverrides(),
      getPublishedServices(),
      getSettingsUpdatedAt(),
    ]);
  // Tools hosted elsewhere have no page on this site
  const toolsList = allTools.filter((t) => !t.url);
  // Landing pages under a tool page (code, not Studio): /tools/image-compressor/100kb etc.
  const toolSubPaths = toolsList.some((t) => t.slug === "image-compressor")
    ? compressorSizes.map((s) => s.guide.route)
    : [];
  const liveDetailPaths = new Set<string>([
    ...initialProjects.map((p) => `/projects/${p.slug}`),
    ...toolsList.map((t) => `/tools/${t.slug}`),
    ...initialNewsPosts.map((n) => `/news/${n.slug}`),
  ]);

  // lastmod = when the content shown on the page last changed: its Studio
  // date, or the date its code-defined content last changed
  // (src/data/contentDates.ts), whichever is newer. A page with neither gets
  // no lastmod, never the time the sitemap was generated.
  const contentLastMod = new Map<string, Date>();
  const setLastMod = (path: string, date: Date | undefined) => {
    if (date) contentLastMod.set(path, date);
  };
  for (const p of initialProjects) setLastMod(`/projects/${p.slug}`, newest(toDate(p.updatedAt), toDate(PROJECT_TEMPLATE_DATE)));
  for (const n of initialNewsPosts)
    setLastMod(`/news/${n.slug}`, newest(toDate(n.updatedAt || n.publishedAtIso || n.publishedAt), toDate(NEWS_TEMPLATE_DATE)));
  const newestPost = newest(...initialNewsPosts.map((n) => contentLastMod.get(`/news/${n.slug}`)));
  const newestProject = newest(...initialProjects.map((p) => toDate(p.updatedAt)));
  const newestTool = newest(...allTools.map((t) => toDate(t.updatedAt)));
  const setting = (key: string) => toDate(settingsUpdated[key]);
  setLastMod("/news", newestPost);
  setLastMod("/projects", newestProject);
  setLastMod("/tools", newestTool);
  setLastMod("/services", newest(...services.map((s) => toDate(s.updatedAt))));
  setLastMod("/about", newest(setting("about"), setting("profile")));
  setLastMod("/contact", newest(setting("business"), setting("profile")));
  // The homepage shows the hero/profile plus the latest posts, projects and tools.
  setLastMod("/", newest(setting("homepage"), setting("profile"), newestPost, newestProject, newestTool));
  for (const [path, day] of Object.entries(PAGE_CONTENT_DATES)) setLastMod(path, newest(contentLastMod.get(path), toDate(day)));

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
      if (RESERVED_PATH.test(path)) continue;
      if (byPath.has(path)) continue;
      byPath.set(path, {
        url: path === "/" ? `${base}/` : `${base}${path}`,
        lastModified: contentLastMod.get(path) ?? toDate(entry.lastmod),
        changeFrequency: entry.changefreq || "weekly",
        priority: typeof entry.priority === "number" ? entry.priority : 0.7,
      });
    }

    // Public pages MyDailyKit doesn't know about yet
    for (const route of STATIC_ROUTES) {
      const path = route.path || "/";
      if (byPath.has(path)) continue;
      byPath.set(path, {
        url: `${base}${route.path}`,
        lastModified: contentLastMod.get(path),
        changeFrequency: route.changeFrequency,
        priority: route.priority,
      });
    }
    for (const path of liveDetailPaths) {
      if (byPath.has(path)) continue;
      byPath.set(path, {
        url: `${base}${path}`,
        lastModified: contentLastMod.get(path),
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
    for (const path of toolSubPaths) {
      if (byPath.has(path)) continue;
      byPath.set(path, { url: `${base}${path}`, lastModified: contentLastMod.get(path), changeFrequency: "monthly", priority: 0.7 });
    }

    return applySeoOverrides(
      [...byPath.values()],
      base,
      seoOverrides,
      liveDetailPaths
    );
  }

  // Local sitemap (used whenever MyDailyKit is unreachable)
  const baseUrl = "https://heyjohnry.com";

  const staticRoutes = STATIC_ROUTES.map((route) => ({
    url: `${baseUrl}${route.path}`, // the homepage canonical has no trailing slash
    lastModified: contentLastMod.get(route.path || "/"),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  const toolRoutes = toolsList.map((tool) => ({
    url: `${baseUrl}/tools/${tool.slug}`,
    lastModified: contentLastMod.get(`/tools/${tool.slug}`),
    changeFrequency: "monthly" as const,
    priority: 0.9,
  }));

  const toolSubRoutes = toolSubPaths.map((path) => ({
    url: `${baseUrl}${path}`,
    lastModified: contentLastMod.get(path),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  const projectRoutes = initialProjects.map((p) => ({
    url: `${baseUrl}/projects/${p.slug}`,
    lastModified: contentLastMod.get(`/projects/${p.slug}`),
    changeFrequency: "monthly" as const,
    priority: 0.85,
  }));

  const newsRoutes = initialNewsPosts.map((post) => ({
    url: `${baseUrl}/news/${post.slug}`,
    lastModified: contentLastMod.get(`/news/${post.slug}`),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return applySeoOverrides(
    [...staticRoutes, ...toolRoutes, ...toolSubRoutes, ...projectRoutes, ...newsRoutes],
    baseUrl,
    seoOverrides,
    liveDetailPaths
  );
}
