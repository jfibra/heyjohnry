import type { Metadata, Viewport } from "next";
import { siteConfig } from "@/data/siteConfig";

export interface MyDailyKitSeo {
  path: string;
  locale: string;
  title: string;
  description: string;
  canonical: string | null;
  robots: {
    index: boolean;
    follow: boolean;
  };
  openGraph: {
    type?: string;
    title?: string;
    description?: string;
    image?: string | null;
    imageAlt?: string | null;
    siteName?: string | null;
    url?: string | null;
  };
  twitter: {
    card?: "summary" | "summary_large_image" | "app" | "player";
    title?: string;
    description?: string;
    image?: string | null;
    site?: string | null;
    creator?: string | null;
  };
  branding: {
    favicon?: string | null;
    appleTouchIcon?: string | null;
    logo?: string | null;
    themeColor?: string | null;
  };
  verification: {
    google?: string | null;
    bing?: string | null;
  };
  keywords?: string[];
  structuredData?: Record<string, unknown>[];
  hreflang?: { lang: string; url: string }[];
  author?: string | null;
  publisher?: string | null;
  source?: string;
}

interface ResolveResponse {
  apiVersion: string;
  seo: MyDailyKitSeo;
}

export interface MyDailyKitSitemapUrl {
  path: string;
  lastmod?: string;
  changefreq?:
    | "always"
    | "hourly"
    | "daily"
    | "weekly"
    | "monthly"
    | "yearly"
    | "never";
  priority?: number;
}

interface SitemapResponse {
  apiVersion: string;
  baseUrl: string;
  urls: MyDailyKitSitemapUrl[];
}

const MYDAILYKIT_URL =
  process.env.MYDAILYKIT_URL?.replace(/\/$/, "") ||
  "https://mydailykit.vercel.app";
const MYDAILYKIT_SITE_ID = process.env.MYDAILYKIT_SITE_ID || "";
const MYDAILYKIT_API_KEY = process.env.MYDAILYKIT_API_KEY || "";

// MyDailyKit-hosted fallback asset constants (populated once uploaded in MyDailyKit)
export const MYDAILYKIT_FALLBACK_ASSETS = {
  favicon: null as string | null,
  appleTouchIcon: null as string | null,
  ogImage: null as string | null,
  logo: null as string | null,
  themeColor: "#0d0d0d",
};

function getAuthHeaders(): Record<string, string> | null {
  if (!MYDAILYKIT_API_KEY || !MYDAILYKIT_SITE_ID) return null;
  return {
    Authorization: `Bearer ${MYDAILYKIT_API_KEY}`,
    "X-Site-ID": MYDAILYKIT_SITE_ID,
  };
}

function createFallbackSeo(
  path: string,
  fallback?: { title?: string; description?: string }
): MyDailyKitSeo {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const canonical = `${siteConfig.url}${normalizedPath === "/" ? "/" : normalizedPath}`;
  const title =
    fallback?.title || `${siteConfig.name} — ${siteConfig.author} | Full-Stack Developer`;
  const description = fallback?.description || siteConfig.description;

  return {
    path: normalizedPath,
    locale: "en",
    title,
    description,
    canonical,
    robots: { index: true, follow: true },
    openGraph: {
      type: "website",
      title,
      description,
      image: MYDAILYKIT_FALLBACK_ASSETS.ogImage,
      imageAlt: `${siteConfig.name} — ${siteConfig.author}`,
      siteName: siteConfig.name,
      url: canonical,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      image: MYDAILYKIT_FALLBACK_ASSETS.ogImage,
      site: siteConfig.handle,
      creator: siteConfig.handle,
    },
    branding: {
      favicon: MYDAILYKIT_FALLBACK_ASSETS.favicon,
      appleTouchIcon: MYDAILYKIT_FALLBACK_ASSETS.appleTouchIcon,
      logo: MYDAILYKIT_FALLBACK_ASSETS.logo,
      themeColor: MYDAILYKIT_FALLBACK_ASSETS.themeColor,
    },
    verification: {
      google: null,
      bing: null,
    },
    keywords: [],
    structuredData: [],
  };
}

export async function resolveSeo(
  path: string,
  options?: {
    locale?: string;
    context?: Record<string, string | number | boolean | undefined | null>;
    fallback?: { title?: string; description?: string };
  }
): Promise<MyDailyKitSeo> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const headers = getAuthHeaders();
  if (!headers) {
    return createFallbackSeo(normalizedPath, options?.fallback);
  }

  try {
    const params = new URLSearchParams({
      path: normalizedPath,
      locale: options?.locale || "en",
    });

    if (options?.context) {
      const cleanContext: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(options.context)) {
        if (v !== undefined && v !== null) {
          cleanContext[k] = v;
        }
      }
      if (Object.keys(cleanContext).length > 0) {
        params.set("context", JSON.stringify(cleanContext));
      }
    }

    const res = await fetch(
      `${MYDAILYKIT_URL}/api/v1/seo/resolve?${params.toString()}`,
      {
        headers,
        signal: AbortSignal.timeout(4000),
        next: {
          revalidate: 300,
          tags: ["mydailykit-seo", `mydailykit-seo:${normalizedPath}`],
        },
      }
    );

    if (!res.ok) {
      return createFallbackSeo(normalizedPath, options?.fallback);
    }

    const data = (await res.json()) as ResolveResponse;
    if (!data?.seo) {
      return createFallbackSeo(normalizedPath, options?.fallback);
    }
    return data.seo;
  } catch {
    return createFallbackSeo(normalizedPath, options?.fallback);
  }
}

export async function buildNextMetadata(
  path: string,
  options?: {
    locale?: string;
    context?: Record<string, string | number | boolean | undefined | null>;
    fallback?: { title?: string; description?: string };
  }
): Promise<Metadata> {
  const seo = await resolveSeo(path, options);

  const ogImage = seo.openGraph?.image || MYDAILYKIT_FALLBACK_ASSETS.ogImage;
  const twitterImage = seo.twitter?.image || ogImage;
  const favicon = seo.branding?.favicon || MYDAILYKIT_FALLBACK_ASSETS.favicon;
  const appleTouchIcon =
    seo.branding?.appleTouchIcon || MYDAILYKIT_FALLBACK_ASSETS.appleTouchIcon;

  const icons: Metadata["icons"] =
    favicon || appleTouchIcon
      ? {
          ...(favicon ? { icon: favicon, shortcut: favicon } : {}),
          ...(appleTouchIcon ? { apple: appleTouchIcon } : {}),
        }
      : undefined;

  const verification: Metadata["verification"] =
    seo.verification?.google || seo.verification?.bing
      ? {
          ...(seo.verification.google
            ? { google: seo.verification.google }
            : {}),
          ...(seo.verification.bing
            ? { other: { "msvalidate.01": seo.verification.bing } }
            : {}),
        }
      : undefined;

  const languages: Record<string, string> | undefined =
    seo.hreflang && seo.hreflang.length > 0
      ? Object.fromEntries(seo.hreflang.map((h) => [h.lang, h.url]))
      : undefined;

  return {
    title: seo.title,
    description: seo.description,
    ...(seo.keywords && seo.keywords.length > 0
      ? { keywords: seo.keywords }
      : {}),
    authors: [{ name: seo.author || siteConfig.author, url: siteConfig.url }],
    creator: siteConfig.author,
    alternates: {
      ...(seo.canonical ? { canonical: seo.canonical } : {}),
      ...(languages ? { languages } : {}),
    },
    robots: {
      index: seo.robots?.index ?? true,
      follow: seo.robots?.follow ?? true,
    },
    openGraph: {
      type: (seo.openGraph?.type as "website" | "article") || "website",
      locale: seo.locale === "en" ? "en_US" : seo.locale || "en_US",
      url: seo.openGraph?.url || seo.canonical || siteConfig.url,
      title: seo.openGraph?.title || seo.title,
      description: seo.openGraph?.description || seo.description,
      siteName: seo.openGraph?.siteName || siteConfig.name,
      ...(ogImage
        ? {
            images: [
              {
                url: ogImage,
                alt: seo.openGraph?.imageAlt || seo.title,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: seo.twitter?.card || "summary_large_image",
      title: seo.twitter?.title || seo.title,
      description: seo.twitter?.description || seo.description,
      ...(seo.twitter?.site ? { site: seo.twitter.site } : {}),
      ...(seo.twitter?.creator
        ? { creator: seo.twitter.creator }
        : { creator: siteConfig.handle }),
      ...(twitterImage ? { images: [twitterImage] } : {}),
    },
    ...(icons ? { icons } : {}),
    ...(verification ? { verification } : {}),
  };
}

export async function buildNextViewport(path = "/"): Promise<Viewport> {
  const seo = await resolveSeo(path);
  return {
    themeColor:
      seo.branding?.themeColor || MYDAILYKIT_FALLBACK_ASSETS.themeColor,
  };
}

export function getOrganizationJsonLd(seo: MyDailyKitSeo) {
  const logo = seo.branding?.logo || MYDAILYKIT_FALLBACK_ASSETS.logo;
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteConfig.name,
    url: siteConfig.url,
    ...(logo ? { logo } : {}),
    sameAs: [siteConfig.links.github, siteConfig.links.linkedin],
  };
}

export async function fetchMyDailyKitSitemap(): Promise<SitemapResponse | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;

  try {
    const res = await fetch(
      `${MYDAILYKIT_URL}/api/v1/seo/sitemap?format=json`,
      {
        headers,
        signal: AbortSignal.timeout(4000),
        next: {
          revalidate: 300,
          tags: ["mydailykit-seo", "mydailykit-seo:sitemap"],
        },
      }
    );
    if (!res.ok) return null;
    return (await res.json()) as SitemapResponse;
  } catch {
    return null;
  }
}

export async function fetchMyDailyKitRobots(): Promise<string | null> {
  const headers = getAuthHeaders();
  if (!headers) return null;

  try {
    const res = await fetch(`${MYDAILYKIT_URL}/api/v1/seo/robots`, {
      headers,
      signal: AbortSignal.timeout(4000),
      next: {
        revalidate: 300,
        tags: ["mydailykit-seo", "mydailykit-seo:robots"],
      },
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}
