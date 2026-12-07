import type { MetadataRoute } from "next";
import { initialProjects } from "@/data/projects";
import { toolsList } from "@/data/tools";
import { initialNewsPosts } from "@/data/news";
import { fetchMyDailyKitSitemap } from "@/lib/mydailykit";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const remote = await fetchMyDailyKitSitemap();

  if (remote && Array.isArray(remote.urls) && remote.urls.length > 0) {
    const base = remote.baseUrl.replace(/\/$/, "");
    return remote.urls.map((entry) => ({
      url: entry.path === "/" ? `${base}/` : `${base}${entry.path}`,
      lastModified: entry.lastmod ? new Date(entry.lastmod) : new Date(),
      changeFrequency: entry.changefreq || "weekly",
      priority: typeof entry.priority === "number" ? entry.priority : 0.7,
    }));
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
    lastModified: new Date(),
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
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.85,
  }));

  const newsRoutes = initialNewsPosts.map((post) => ({
    url: `${baseUrl}/news/${post.slug}`,
    lastModified: new Date(),
    changeFrequency: "monthly" as const,
    priority: 0.7,
  }));

  return [...staticRoutes, ...toolRoutes, ...projectRoutes, ...newsRoutes];
}
