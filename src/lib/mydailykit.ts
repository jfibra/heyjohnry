import type { Metadata, Viewport } from "next";
import { normalizeYears } from "@/lib/content/years";
import { siteConfig } from "@/data/siteConfig";
import { CONTACT, X_HANDLE } from "@/config/social";
import { SAME_AS } from "@/lib/content/profiles";
import { toolsList } from "@/data/tools";
import { getSeoOverride } from "@/lib/content/public";
import type { SeoPage } from "@/lib/studio/types";

/** Google Search Console verification token for heyjohnry.com (public by design). */
const GOOGLE_SITE_VERIFICATION = "Y5MaqaVit6eeoBqKAg1xl7OlDGbh5Alio6rGLc5g3sM";

/**
 * Bing Webmaster Tools verification: do not remove. Rendered on every page as
 * <meta name="msvalidate.01" content="…">; Bing re-checks it, and removing it
 * unverifies the site.
 */
const BING_SITE_VERIFICATION = "A4BE59A932864886DF4352BB65229DAF";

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

// Same-domain brand assets used when MyDailyKit has none. Favicon and Apple
// touch icon stay null so Next serves the static src/app/icon.* files.
export const MYDAILYKIT_FALLBACK_ASSETS = {
  favicon: null as string | null,
  appleTouchIcon: null as string | null,
  ogImage: `${siteConfig.url}${siteConfig.ogImage}`,
  logo: `${siteConfig.url}/logo.png`,
  themeColor: "#0D0D0D",
};

/**
 * Accepts only real URLs (absolute or root-relative). A data: URI favicon is
 * ignored by Google Search and, once set in metadata, hides the static
 * src/app/icon.* files, so it is dropped.
 */
function assetUrl(value?: string | null): string | null {
  return value && /^(https?:\/\/|\/)/i.test(value) ? value : null;
}

/** Search engines show about 60 title / 160 description characters. */
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 160;
const BRAND_SUFFIX = / \| HeyJohnry$/;

/** Drops the " | HeyJohnry" suffix, then trims at a word, when a title runs long. */
export function fitTitle(title: string): string {
  const t = title.trim();
  if (t.length <= TITLE_MAX) return t;
  const bare = t.replace(BRAND_SUFFIX, "");
  if (bare.length <= TITLE_MAX) return bare;
  return bare.slice(0, TITLE_MAX + 1).replace(/\s+\S*$/, "").replace(/[\s,:;—–&|-]+$/, "");
}

/** Keeps whole sentences up to 160 characters, else trims at a word with "…". */
export function fitDescription(description: string): string {
  const d = description.replace(/\s+/g, " ").trim();
  if (d.length <= DESCRIPTION_MAX) return d;
  const sentences = d.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [];
  let out = "";
  for (const sentence of sentences) {
    if ((out + sentence).trim().length > DESCRIPTION_MAX) break;
    out += sentence;
  }
  if (out.trim().length >= 80) return out.trim();
  return d.slice(0, DESCRIPTION_MAX).replace(/\s+\S*$/, "").replace(/[\s,:;—–-]+$/, "") + "…";
}

/** Homepage title and description; also the Person/Organization JSON-LD description. */
export const HOME_TITLE = "Johnry Fibra | Full-Stack Web Developer in Cebu, Philippines";
export const HOME_DESCRIPTION =
  "Johnry Fibra is a full-stack web developer in Cebu, Philippines building fast Next.js websites, web apps, SaaS and AI integrations for businesses worldwide.";

/**
 * Intent-specific, non-repetitive default metadata per route (under 60 / 160 chars)
 */
export const ROUTE_SEO_DEFAULTS: Record<
  string,
  { title: string; description: string; ogType?: "website" | "article" }
> = {
  "/": {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
  },
  "/about": {
    title: "About Johnry Fibra | Full-Stack Web Developer in Cebu",
    description:
      "Meet Johnry Fibra, a full-stack web developer in Cebu, Philippines: background, working principles, career timeline and the stack behind every build.",
  },
  "/services": {
    title: "Web Development Services | HeyJohnry",
    description:
      "Web development services by Johnry Fibra: Next.js websites, custom web apps, SaaS builds, AI integrations and technical SEO for businesses worldwide.",
  },
  "/projects": {
    title: "Web Development Portfolio & Case Studies | HeyJohnry",
    description:
      "Web development portfolio and case studies by Johnry Fibra: live client websites and web apps in healthcare, biotech e-commerce, staffing and catering.",
  },
  "/tools": {
    title: "Free Browser Utilities for Developers & Creators | HeyJohnry",
    description:
      "Use 10 free privacy-first tools across Developer, Design, Image, Marketing, Productivity, and Web categories—QR, JSON, links, and more.",
  },
  "/news": {
    title: "Engineering Articles & Technical Notes | HeyJohnry",
    description:
      "Read practical guides on Next.js 16 performance, React 19 patterns, AI integrations, and technical SEO written from real production builds.",
  },
  "/contact": {
    title: "Hire a Full-Stack Web Developer | HeyJohnry",
    description:
      "Hire Johnry Fibra, a full-stack web developer in Cebu, Philippines. Share your goals, timeline and budget by form, email, phone or WhatsApp to start.",
  },
  "/tools/qr-code-generator": {
    title: "Free QR Code Generator (PNG & SVG) | HeyJohnry",
    description:
      "Create custom QR codes for URLs, Wi-Fi, vCards, email, or phone with custom colors and instant high-res PNG or SVG downloads.",
  },
  "/tools/link-shortener": {
    title: "Free Link Shortener with Click Analytics | HeyJohnry",
    description:
      "Shorten long URLs with custom vanity slugs, automatic QR code previews, and real-time click tracking—free with no sign-up required.",
  },
  "/tools/json-formatter": {
    title: "JSON Formatter, Validator & Minifier | HeyJohnry",
    description:
      "Format, validate, and minify JSON instantly in your browser with syntax error detection and one-click copy. Zero data leaves your device.",
  },
  "/tools/image-compressor": {
    title: "Client-Side Image Compressor (JPG, PNG, WebP) | HeyJohnry",
    description:
      "Shrink JPEG, PNG, and WebP file sizes up to 85% directly in your browser with zero server uploads and instant quality comparison.",
  },
  "/tools/image-resizer": {
    title: "Free Online Image Resizer & Social Presets | HeyJohnry",
    description:
      "Resize images to exact pixel dimensions or social presets with aspect-ratio lock right in your browser. Fast, private, and free.",
  },
  "/tools/color-palette-generator": {
    title: "Color Palette Generator & WCAG Contrast Checker | HeyJohnry",
    description:
      "Generate cohesive color palettes, lock favorite shades, verify WCAG contrast ratios, and export ready-to-use CSS or Tailwind tokens.",
  },
  "/tools/password-generator": {
    title: "Cryptographic Password Generator | HeyJohnry",
    description:
      "Generate strong random passwords and passphrases using Web Crypto API entropy with live strength analysis and custom character rules.",
  },
  "/tools/favicon-generator": {
    title: "Free Favicon & Apple Touch Icon Generator | HeyJohnry",
    description:
      "Convert any logo, image, or emoji into 16x16, 32x32, 48x48, and 180x180 favicons with copy-ready HTML head tags in seconds.",
  },
  "/tools/og-image-generator": {
    title: "Open Graph Social Card Generator (1200x630) | HeyJohnry",
    description:
      "Design crisp 1200x630 Open Graph and Twitter social preview images with live themes and instant PNG export—no design tool needed.",
  },
  "/tools/utm-builder": {
    title: "UTM Campaign URL Builder for GA4 | HeyJohnry",
    description:
      "Build clean, standardized Google Analytics UTM tracking links for source, medium, campaign, and content parameters in seconds.",
  },
};

function getAuthHeaders(): Record<string, string> | null {
  if (!MYDAILYKIT_API_KEY || !MYDAILYKIT_SITE_ID) return null;
  return {
    Authorization: `Bearer ${MYDAILYKIT_API_KEY}`,
    "X-Site-ID": MYDAILYKIT_SITE_ID,
  };
}

export function buildCanonicalUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const base = siteConfig.url.replace(/\/$/, "");
  return normalizedPath === "/" ? `${base}/` : `${base}${normalizedPath}`;
}

function createFallbackSeo(
  path: string,
  fallback?: { title?: string; description?: string }
): MyDailyKitSeo {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const canonical = buildCanonicalUrl(normalizedPath);
  const routeDefault = ROUTE_SEO_DEFAULTS[normalizedPath];
  const title =
    fallback?.title ||
    routeDefault?.title ||
    `${siteConfig.name} — ${siteConfig.author} | Full-Stack Developer`;
  const description =
    fallback?.description || routeDefault?.description || siteConfig.description;

  return {
    path: normalizedPath,
    locale: "en",
    title,
    description,
    canonical,
    robots: { index: true, follow: true },
    openGraph: {
      type: routeDefault?.ogType || "website",
      title,
      description,
      image: MYDAILYKIT_FALLBACK_ASSETS.ogImage,
      imageAlt: `${title} — ${siteConfig.name}`,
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

/** SEO for a path, with "N+ years" copy updated to the current figure. */
export async function resolveSeo(...args: Parameters<typeof resolveSeoRaw>): Promise<MyDailyKitSeo> {
  return normalizeYears(await resolveSeoRaw(...args));
}

async function resolveSeoRaw(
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

/**
 * Studio → SEO Management override for a path (seo_pages). Never throws:
 * a database problem must not break page metadata.
 */
async function loadSeoOverride(path: string): Promise<SeoPage | null> {
  try {
    return await getSeoOverride(path);
  } catch {
    return null;
  }
}

export async function buildNextMetadata(...args: Parameters<typeof buildNextMetadataRaw>): Promise<Metadata> {
  return normalizeYears(await buildNextMetadataRaw(...args));
}

async function buildNextMetadataRaw(
  path: string,
  options?: {
    locale?: string;
    context?: Record<string, string | number | boolean | undefined | null>;
    fallback?: { title?: string; description?: string };
  }
): Promise<Metadata> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const [seo, override] = await Promise.all([
    resolveSeo(normalizedPath, options),
    loadSeoOverride(normalizedPath),
  ]);

  // Studio overrides win field by field; empty override fields keep the
  // MyDailyKit / built-in values.
  const title = fitTitle(override?.title || seo.title);
  const description = fitDescription(override?.description || seo.description);
  const canonical =
    override?.canonical_url || seo.canonical || buildCanonicalUrl(normalizedPath);

  const ogTitle = fitTitle(
    override?.og_title || override?.title || seo.openGraph?.title || seo.title
  );
  const ogDescription = fitDescription(
    override?.og_description ||
      override?.description ||
      seo.openGraph?.description ||
      seo.description
  );
  const ogImage =
    override?.og_image_url ||
    seo.openGraph?.image ||
    MYDAILYKIT_FALLBACK_ASSETS.ogImage;
  const ogImageAlt = override?.og_image_url
    ? ogTitle
    : seo.openGraph?.imageAlt || ogTitle;

  const twitterTitle = fitTitle(
    override?.og_title || override?.title || seo.twitter?.title || ogTitle
  );
  const twitterDescription = fitDescription(
    override?.og_description ||
      override?.description ||
      seo.twitter?.description ||
      ogDescription
  );
  const twitterImage =
    override?.og_image_url || seo.twitter?.image || ogImage;

  // Studio can only restrict indexing (noindex / nofollow), never force it.
  const robotsIndex =
    (seo.robots?.index ?? true) && (override?.robots_index ?? true);
  const robotsFollow =
    (seo.robots?.follow ?? true) && (override?.robots_follow ?? true);

  // With no MyDailyKit icon URL, `icons` stays unset and Next serves the
  // static src/app/favicon.ico, icon.svg, icon.png and apple-icon.png.
  const favicon =
    assetUrl(seo.branding?.favicon) || MYDAILYKIT_FALLBACK_ASSETS.favicon;
  const appleTouchIcon =
    assetUrl(seo.branding?.appleTouchIcon) ||
    MYDAILYKIT_FALLBACK_ASSETS.appleTouchIcon;

  const icons: Metadata["icons"] =
    favicon || appleTouchIcon
      ? {
          ...(favicon ? { icon: favicon, shortcut: favicon } : {}),
          ...(appleTouchIcon ? { apple: appleTouchIcon } : {}),
        }
      : undefined;

  // Google Search Console ownership token, used when MyDailyKit has none.
  const googleVerification = seo.verification?.google || GOOGLE_SITE_VERIFICATION;
  // The Bing token is always rendered; a different one from MyDailyKit is
  // added next to it rather than replacing it.
  const bingTokens = [
    ...new Set([BING_SITE_VERIFICATION, seo.verification?.bing].filter(
      (t): t is string => Boolean(t),
    )),
  ];
  const verification: Metadata["verification"] = {
    ...(googleVerification ? { google: googleVerification } : {}),
    other: {
      "msvalidate.01": bingTokens.length === 1 ? bingTokens[0] : bingTokens,
    },
  };

  const languages: Record<string, string> | undefined =
    seo.hreflang && seo.hreflang.length > 0
      ? Object.fromEntries(seo.hreflang.map((h) => [h.lang, h.url]))
      : undefined;

  return {
    title,
    description,
    ...(seo.keywords && seo.keywords.length > 0
      ? { keywords: seo.keywords }
      : {}),
    authors: [{ name: seo.author || siteConfig.author, url: siteConfig.url }],
    creator: siteConfig.author,
    alternates: {
      canonical,
      ...(languages ? { languages } : {}),
    },
    robots: {
      index: robotsIndex,
      follow: robotsFollow,
    },
    openGraph: {
      type: (seo.openGraph?.type as "website" | "article") || "website",
      locale: seo.locale === "en" ? "en_US" : seo.locale || "en_US",
      url: override?.canonical_url || seo.openGraph?.url || canonical,
      title: ogTitle,
      description: ogDescription,
      siteName: siteConfig.name,
      ...(ogImage
        ? {
            images: [
              {
                url: ogImage,
                width: 1200,
                height: 630,
                alt: ogImageAlt,
              },
            ],
          }
        : {}),
    },
    twitter: {
      card: seo.twitter?.card || "summary_large_image",
      title: twitterTitle,
      description: twitterDescription,
      site: X_HANDLE,
      creator: X_HANDLE,
      ...(twitterImage ? { images: [twitterImage] } : {}),
    },
    ...(icons ? { icons } : {}),
    verification,
  };
}

export async function buildNextViewport(path = "/"): Promise<Viewport> {
  const seo = await resolveSeo(path);
  return {
    themeColor:
      seo.branding?.themeColor || MYDAILYKIT_FALLBACK_ASSETS.themeColor,
  };
}

/** Organization logo: MyDailyKit's when set, else the 512×512 public/logo.png. */
function organizationLogo(seo: MyDailyKitSeo) {
  return (
    assetUrl(seo.branding?.logo) || {
      "@type": "ImageObject",
      url: MYDAILYKIT_FALLBACK_ASSETS.logo,
      width: 512,
      height: 512,
    }
  );
}

/** Stable JSON-LD node ids: one Person (Johnry Fibra), one Organization (HeyJohnry). */
export const PERSON_ID = `${siteConfig.url}/#person`;
export const ORGANIZATION_ID = `${siteConfig.url}/#organization`;
export const WEBSITE_ID = `${siteConfig.url}/#website`;

export function getOrganizationJsonLd(seo: MyDailyKitSeo) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: siteConfig.name,
    url: siteConfig.url,
    description: HOME_DESCRIPTION,
    logo: organizationLogo(seo),
    email: CONTACT.email,
    founder: { "@id": PERSON_ID },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "sales",
      email: CONTACT.email,
      telephone: "+63-919-310-3370",
      areaServed: "Worldwide",
      availableLanguage: ["English", "Filipino", "Cebuano"],
    },
    sameAs: SAME_AS,
  };
}

/**
 * Generates accurate, page-specific Schema.org JSON-LD for every route,
 * combined with any custom structuredData configured in MyDailyKit.
 */
export function getPageStructuredData(
  path: string,
  seo: MyDailyKitSeo,
  extra?: Record<string, unknown>
): Record<string, unknown>[] {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = seo.canonical || buildCanonicalUrl(normalizedPath);
  const image = seo.openGraph?.image || MYDAILYKIT_FALLBACK_ASSETS.ogImage;
  const remoteSchemas = Array.isArray(seo.structuredData)
    ? seo.structuredData
    : [];

  // If MyDailyKit already provides structuredData for this page, prioritize it
  if (remoteSchemas.length > 0) {
    return remoteSchemas;
  }

  // A real photo of the person (not the generic OG card) so search engines can
  // associate a face with the Person entity.
  const personImage = `${siteConfig.url}/johnry-fibra-profile.jpg`;

  // Same @id everywhere, so search engines merge every mention into one Person.
  const personRef = {
    "@type": "Person",
    "@id": PERSON_ID,
    name: siteConfig.author,
    url: siteConfig.url,
    image: personImage,
    jobTitle: "Full-Stack Web Developer",
    worksFor: { "@id": ORGANIZATION_ID },
    sameAs: SAME_AS,
  };

  if (normalizedPath === "/") {
    return [
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        name: siteConfig.name,
        url: `${siteConfig.url}/`,
        description: seo.description,
        author: { "@id": PERSON_ID },
        publisher: { "@id": ORGANIZATION_ID },
      },
      {
        "@context": "https://schema.org",
        "@type": "Person",
        "@id": PERSON_ID,
        name: siteConfig.author,
        alternateName: siteConfig.name,
        url: `${siteConfig.url}/`,
        image: personImage,
        jobTitle: "Full-Stack Web Developer & Software Architect",
        description: HOME_DESCRIPTION,
        email: `mailto:${CONTACT.email}`,
        telephone: "+63-919-310-3370",
        address: {
          "@type": "PostalAddress",
          addressLocality: "Cebu",
          addressCountry: "PH",
        },
        worksFor: { "@id": ORGANIZATION_ID },
        sameAs: SAME_AS,
      },
    ];
  }

  if (normalizedPath === "/about") {
    return [
      {
        "@context": "https://schema.org",
        "@type": "AboutPage",
        name: seo.title,
        description: seo.description,
        url,
        mainEntity: personRef,
      },
    ];
  }

  if (normalizedPath === "/contact") {
    return [
      {
        "@context": "https://schema.org",
        "@type": "ContactPage",
        name: seo.title,
        description: seo.description,
        url,
        mainEntity: {
          "@type": "ContactPoint",
          contactType: "sales",
          email: CONTACT.email,
          telephone: "+63-919-310-3370",
          areaServed: "Worldwide",
          availableLanguage: ["English", "Filipino", "Cebuano"],
        },
      },
    ];
  }

  if (normalizedPath === "/services") {
    return [
      {
        "@context": "https://schema.org",
        "@type": "Service",
        name: "Full-Stack Web Engineering Services",
        description: seo.description,
        url,
        provider: personRef,
        areaServed: "Worldwide",
        serviceType: [
          "Web Applications & SaaS",
          "Corporate Websites",
          "Custom Business Systems",
          "AI Integrations",
        ],
      },
    ];
  }

  if (normalizedPath === "/projects") {
    return [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: seo.title,
        description: seo.description,
        url,
        author: personRef,
      },
    ];
  }

  if (normalizedPath === "/tools") {
    return [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: seo.title,
        description: seo.description,
        url,
        author: personRef,
        hasPart: toolsList.map((tool) => ({
          "@type": "SoftwareApplication",
          name: tool.name,
          url: buildCanonicalUrl(`/tools/${tool.slug}`),
          applicationCategory: tool.category,
          operatingSystem: "Web",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        })),
      },
    ];
  }

  if (normalizedPath === "/news") {
    return [
      {
        "@context": "https://schema.org",
        "@type": "Blog",
        name: seo.title,
        description: seo.description,
        url,
        author: personRef,
      },
    ];
  }

  if (normalizedPath.startsWith("/tools/")) {
    const slug = normalizedPath.replace("/tools/", "");
    const tool = toolsList.find((t) => t.slug === slug);
    return [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: tool?.name || seo.title,
        description: seo.description,
        url,
        image,
        applicationCategory: tool?.category || "DeveloperApplication",
        operatingSystem: "Web Browser",
        isAccessibleForFree: true,
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "USD",
        },
        author: personRef,
      },
    ];
  }

  if (normalizedPath.startsWith("/projects/")) {
    return [
      {
        "@context": "https://schema.org",
        "@type": "CreativeWork",
        name: (extra?.title as string) || seo.title,
        description: seo.description,
        url,
        image,
        author: personRef,
        ...(extra?.category ? { genre: extra.category } : {}),
      },
    ];
  }

  if (normalizedPath.startsWith("/news/")) {
    return [
      {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: (extra?.title as string) || seo.title,
        description: (extra?.description as string) || seo.description,
        url,
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        image: absoluteAsset(extra?.image as string | undefined) || image,
        datePublished: (extra?.publishedAt as string) || undefined,
        dateModified: (extra?.updatedAt as string) || (extra?.publishedAt as string) || undefined,
        ...(typeof extra?.wordCount === "number" ? { wordCount: extra.wordCount } : {}),
        ...(extra?.category ? { articleSection: extra.category } : {}),
        ...(Array.isArray(extra?.keywords) && extra.keywords.length ? { keywords: (extra.keywords as string[]).join(", ") } : {}),
        author: personRef,
        publisher: {
          "@type": "Organization",
          name: siteConfig.name,
          url: siteConfig.url,
          logo: organizationLogo(seo),
        },
      },
    ];
  }

  return [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: seo.title,
      description: seo.description,
      url,
    },
  ];
}

/** Site-relative asset paths become absolute URLs for structured data. */
function absoluteAsset(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value)) return value;
  if (value.startsWith("/") && !value.startsWith("//")) return `${siteConfig.url}${value}`;
  return undefined;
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
