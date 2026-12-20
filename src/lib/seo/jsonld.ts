import { siteConfig } from "@/data/siteConfig";

/**
 * JSON-LD builders shared by tool, service and landing pages. Each returns a
 * plain object for <JsonLd>; FAQ and breadcrumb data must be the same strings
 * the page shows.
 */

export interface Crumb {
  label: string;
  href: string;
}

export interface Faq {
  q: string;
  a: string;
}

export function absoluteUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const base = siteConfig.url.replace(/\/$/, "");
  return path === "/" ? base : `${base}${path}`;
}

export function breadcrumbJsonLd(trail: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((crumb, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: crumb.label,
      item: absoluteUrl(crumb.href),
    })),
  };
}

export function faqJsonLd(faqs: Faq[], url: string) {
  if (faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${absoluteUrl(url)}#faq`,
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

/** A free browser tool: WebApplication, operating system "Web", price 0. */
export function webApplicationJsonLd(opts: {
  name: string;
  url: string;
  description: string;
  category: string;
  personId: string;
  image?: string;
  featureList?: string[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: opts.name,
    url: absoluteUrl(opts.url),
    description: opts.description,
    applicationCategory: opts.category,
    operatingSystem: "Web",
    browserRequirements: "Requires JavaScript",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    ...(opts.image ? { image: absoluteUrl(opts.image) } : {}),
    ...(opts.featureList?.length ? { featureList: opts.featureList } : {}),
    author: { "@id": opts.personId },
  };
}

/** A service Johnry offers (one of the landing pages under /services). */
export function serviceJsonLd(opts: {
  name: string;
  serviceType: string;
  url: string;
  description: string;
  personId: string;
  image?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${absoluteUrl(opts.url)}#service`,
    name: opts.name,
    serviceType: opts.serviceType,
    description: opts.description,
    url: absoluteUrl(opts.url),
    ...(opts.image ? { image: absoluteUrl(opts.image) } : {}),
    provider: { "@id": opts.personId },
    areaServed: "Worldwide",
  };
}

/**
 * The business as a local ProfessionalService serving Cebu. No street
 * address: only the city, region and country are public.
 */
export function professionalServiceJsonLd(opts: {
  name: string;
  url: string;
  description: string;
  personId: string;
  telephone: string;
  email: string;
  image?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    "@id": `${absoluteUrl(opts.url)}#business`,
    name: opts.name,
    description: opts.description,
    url: absoluteUrl(opts.url),
    ...(opts.image ? { image: absoluteUrl(opts.image) } : {}),
    telephone: opts.telephone,
    email: opts.email,
    founder: { "@id": opts.personId },
    areaServed: "Cebu",
    address: {
      "@type": "PostalAddress",
      addressLocality: "Cebu City",
      addressRegion: "Central Visayas",
      addressCountry: "PH",
    },
  };
}
