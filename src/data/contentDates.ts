/**
 * When the content of a page defined in code last changed, for the sitemap's
 * <lastmod> (YYYY-MM-DD). Pages whose content lives in Studio also use their
 * database dates; the sitemap takes whichever is newer.
 *
 * Update a page's date when you change what a reader sees: its text, its
 * tool, its guide or FAQ, or its layout. Leave it alone for refactors,
 * styling tweaks and fixes nobody would notice. Never set a date that isn't
 * a real change: Google stops trusting lastmod on sites where it's always new.
 *
 * tests/content-dates.test.ts checks that no date is older than the last
 * commit to the page's own folder.
 */
export const PAGE_CONTENT_DATES: Record<string, string> = {
  "/": "2026-12-23",
  "/about": "2026-12-17",
  "/about/intro-video": "2026-12-23",
  "/contact": "2026-12-20",
  "/services": "2026-12-12",
  "/projects": "2026-12-12",
  "/tools": "2026-12-12",
  "/news": "2026-12-12",
  "/privacy": "2026-12-20",

  "/services/nextjs-development": "2026-12-20",
  "/services/saas-mvp-development": "2026-12-20",
  "/web-developer-cebu": "2026-12-20",
  "/hire-filipino-web-developer": "2026-12-20",

  "/tools/base64-encode-decode": "2026-12-21",
  "/tools/broken-link-checker": "2026-12-24",
  "/tools/color-palette-generator": "2026-12-20",
  "/tools/favicon-generator": "2026-12-20",
  "/tools/http-header-checker": "2026-12-24",
  "/tools/image-compressor": "2026-12-20",
  "/tools/image-compressor/100kb": "2026-12-21",
  "/tools/image-compressor/200kb": "2026-12-21",
  "/tools/image-compressor/1mb": "2026-12-21",
  "/tools/image-resizer": "2026-12-23",
  "/tools/json-formatter": "2026-12-21",
  "/tools/jwt-decoder": "2026-12-21",
  "/tools/regex-tester": "2026-12-21",
  "/tools/unix-timestamp-converter": "2026-12-21",
  "/tools/uuid-generator": "2026-12-21",
  "/tools/link-shortener": "2026-12-20",
  "/tools/meta-tag-checker": "2026-12-24",
  "/tools/og-image-generator": "2026-12-23",
  "/tools/password-generator": "2026-12-20",
  "/tools/qr-code-generator": "2026-12-20",
  "/tools/redirect-checker": "2026-12-24",
  "/tools/robots-txt-generator": "2026-12-24",
  "/tools/schema-markup-generator": "2026-12-21",
  "/tools/seo-audit-philippines": "2026-12-24",
  "/tools/seo-checker": "2026-12-24",
  "/tools/serp-snippet-preview": "2026-12-21",
  "/tools/url-encode-decode": "2026-12-21",
  "/tools/utm-builder": "2026-12-20",
  "/tools/website-audit": "2026-12-24",
  "/tools/website-speed-test": "2026-12-24",
  "/tools/word-counter": "2026-12-21",
  "/tools/xml-sitemap-generator": "2026-12-24",
};

/**
 * The case study template (src/app/(site)/projects/[slug]): its layout,
 * sections and links, plus the bundled case study text in
 * src/data/caseStudyBodies.ts that shows until Studio has its own. Each
 * project page uses this or its Studio date, whichever is newer.
 */
export const PROJECT_TEMPLATE_DATE = "2026-12-21";

/** The article template (src/app/(site)/news/[slug]), combined the same way. */
export const NEWS_TEMPLATE_DATE = "2026-12-17";
