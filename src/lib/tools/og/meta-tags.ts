/**
 * Open Graph and X (Twitter) card tags for a page, as HTML or as a Next.js
 * App Router `metadata` export.
 */

export interface MetaInput {
  title: string;
  description: string;
  /** The page's address. Missing https:// is added. */
  pageUrl: string;
  /** Where the image will be hosted. Missing https:// is added. */
  imageUrl: string;
  width: number;
  height: number;
  siteName: string;
  /** X username, with or without @, or a profile link. Optional. */
  handle: string;
  /** Alt text for the image. */
  alt: string;
}

/** Escapes text for a double-quoted HTML attribute. */
export function escapeAttr(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** "@name", "name" or "https://x.com/name" → "@name"; "" when it isn't a valid X username. */
export function normalizeHandle(input: string): string {
  const m = input.trim().match(/^(?:https?:\/\/(?:www\.)?(?:x|twitter)\.com\/)?@?([A-Za-z0-9_]{1,15})\/?$/);
  return m ? `@${m[1]}` : "";
}

/** Adds https:// when the address has no scheme; "" stays "". */
export function absoluteUrl(input: string): string {
  const t = input.trim();
  if (!t) return "";
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t.replace(/^\/+/, "")}`;
}

/** The host of an address ("heyjohnry.com"), for preview cards. */
export function hostOf(input: string): string {
  try {
    return new URL(absoluteUrl(input)).host.replace(/^www\./, "");
  } catch {
    return input.trim();
  }
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();

export function buildMetaTags(input: MetaInput): { html: string; next: string } {
  const title = clean(input.title);
  const description = clean(input.description);
  const url = absoluteUrl(input.pageUrl);
  const image = absoluteUrl(input.imageUrl);
  const siteName = clean(input.siteName);
  const alt = clean(input.alt);
  const handle = normalizeHandle(input.handle);

  const tag = (attr: "property" | "name", key: string, value: string | number) => `<meta ${attr}="${key}" content="${escapeAttr(String(value))}" />`;
  const lines = [
    "<!-- Open Graph (Facebook, LinkedIn, WhatsApp, Slack and others) -->",
    tag("property", "og:type", "website"),
    url && tag("property", "og:url", url),
    title && tag("property", "og:title", title),
    description && tag("property", "og:description", description),
    siteName && tag("property", "og:site_name", siteName),
    image && tag("property", "og:image", image),
    image && tag("property", "og:image:width", input.width),
    image && tag("property", "og:image:height", input.height),
    image && alt && tag("property", "og:image:alt", alt),
    "<!-- X (Twitter) -->",
    tag("name", "twitter:card", "summary_large_image"),
    title && tag("name", "twitter:title", title),
    description && tag("name", "twitter:description", description),
    image && tag("name", "twitter:image", image),
    image && alt && tag("name", "twitter:image:alt", alt),
    handle && tag("name", "twitter:site", handle),
  ].filter(Boolean);

  const q = (s: string) => JSON.stringify(s);
  const og = [
    title && `    title: ${q(title)},`,
    description && `    description: ${q(description)},`,
    url && `    url: ${q(url)},`,
    siteName && `    siteName: ${q(siteName)},`,
    image && `    images: [{ url: ${q(image)}, width: ${input.width}, height: ${input.height}${alt ? `, alt: ${q(alt)}` : ""} }],`,
    `    type: "website",`,
  ].filter(Boolean);
  const tw = [
    `    card: "summary_large_image",`,
    title && `    title: ${q(title)},`,
    description && `    description: ${q(description)},`,
    image && `    images: [${q(image)}],`,
    handle && `    site: ${q(handle)},`,
  ].filter(Boolean);
  const next = [
    `// app/your-page/page.tsx (or layout.tsx)`,
    `import type { Metadata } from "next";`,
    ``,
    `export const metadata: Metadata = {`,
    ...(title ? [`  title: ${q(title)},`] : []),
    ...(description ? [`  description: ${q(description)},`] : []),
    `  openGraph: {`,
    ...og,
    `  },`,
    `  twitter: {`,
    ...tw,
    `  },`,
    `};`,
  ].join("\n");

  return { html: lines.join("\n"), next };
}
