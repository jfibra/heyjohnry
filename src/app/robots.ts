import type { MetadataRoute } from "next";
import { fetchMyDailyKitRobots } from "@/lib/mydailykit";

/** The private admin (HeyJohnry Studio) is never crawled. */
const ALWAYS_DISALLOW = ["/studio"];

function withPrivatePaths(paths: string[]): string[] {
  return [...paths, ...ALWAYS_DISALLOW.filter((p) => !paths.includes(p))];
}

export default async function robots(): Promise<MetadataRoute.Robots> {
  const remoteText = await fetchMyDailyKitRobots();

  if (remoteText) {
    const allow: string[] = [];
    const disallow: string[] = [];
    let sitemapUrl = "https://heyjohnry.com/sitemap.xml";

    for (const rawLine of remoteText.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const lower = line.toLowerCase();
      if (lower.startsWith("allow:")) {
        const val = line.slice(6).trim();
        if (val) allow.push(val);
      } else if (lower.startsWith("disallow:")) {
        const val = line.slice(9).trim();
        if (val) disallow.push(val);
      } else if (lower.startsWith("sitemap:")) {
        const val = line.slice(8).trim();
        if (val) sitemapUrl = val;
      }
    }

    return {
      rules: {
        userAgent: "*",
        allow: allow.length > 0 ? allow : "/",
        disallow: withPrivatePaths(disallow.length > 0 ? disallow : ["/api/"]),
      },
      sitemap: sitemapUrl,
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: withPrivatePaths(["/api/"]),
    },
    sitemap: "https://heyjohnry.com/sitemap.xml",
  };
}
