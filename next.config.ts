import type { NextConfig } from "next";

// Images uploaded through HeyJohnry Studio are served from Supabase Storage.
const supabaseHost = (() => {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    return url ? new URL(url).hostname : null;
  } catch {
    return null;
  }
})();

// Cache-Control for files in /public. HTML and API routes are not matched.
// Most images never change in place (a new version gets a new file name), so
// browsers keep them for a year. Files that are regenerated or swapped under
// the same name (blog covers and OG cards, email assets, the brand logo and
// default share image) are kept 30 days and refreshed in the background.
const YEAR_IMMUTABLE = "public, max-age=31536000, immutable";
const MONTH_REVALIDATE = "public, max-age=2592000, stale-while-revalidate=86400";
const IMAGE_EXT = "jpg|jpeg|png|webp|avif|gif|svg|ico";

// ---------------------------------------------------------------------------
// Security headers, on every response (pages, static files, API routes).
// Studio keeps its stricter X-Frame-Options: DENY and Referrer-Policy:
// same-origin from src/proxy.ts, so those two are not set here for /studio.
// Vercel already sends Strict-Transport-Security.
// ---------------------------------------------------------------------------

// true: browsers only report violations in the console (Report-Only header).
const CSP_REPORT_ONLY = false;

const isDev = process.env.NODE_ENV === "development";

// Every origin the browser talks to. Server-side calls (MyDailyKit, SMTP,
// S3, Supabase admin) never pass through CSP.
const CSP_SOURCES = {
  // gtag.js (src/components/analytics/GoogleAnalytics.tsx). Vercel Web
  // Analytics (VercelAnalytics.tsx) loads its script and posts page views on
  // this origin ('self'), under a project-specific path Vercel sets at build
  // time (/_vercel/insights without one); only `next dev` loads its debug
  // script from va.vercel-scripts.com.
  scripts: ["https://www.googletagmanager.com", ...(isDev ? ["https://va.vercel-scripts.com"] : [])],
  // The Calendly scheduler on /contact, an iframe added only after "Show
  // available times" is clicked (src/components/conversion/BookCallCard.tsx).
  frames: ["https://calendly.com"],
  connect: [
    // Studio image uploads go straight to Supabase Storage (media.tsx).
    // Realtime is not used, so no wss:// origin is needed.
    ...(supabaseHost ? [`https://${supabaseHost}`] : []),
    // GA4 hits. Google sends them to www.google-analytics.com or a regional
    // host (region1.google-analytics.com, *.analytics.google.com) and mirrors
    // them to www.google.com/g/collect; see Google's CSP guide for the tag.
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
    "https://www.google.com",
    "https://www.googletagmanager.com",
  ],
};

function contentSecurityPolicy(frameAncestors: "'self'" | "'none'", frames: string[], opts: { wasm?: boolean } = {}) {
  const directives: [string, ...string[]][] = [
    ["default-src", "'self'"],
    // 'unsafe-inline': Next.js streams the page data as inline <script> tags
    // and the GA bootstrap is inline. A nonce would force every page to render
    // per request (no static pages, ISR or CDN cache). Dev needs eval for
    // React's debugging tools. 'wasm-unsafe-eval' (WebAssembly only, not JS
    // eval) only where a page runs a WebAssembly module from this site.
    [
      "script-src",
      "'self'",
      "'unsafe-inline'",
      ...(isDev ? ["'unsafe-eval'"] : []),
      ...(opts.wasm ? ["'wasm-unsafe-eval'"] : []),
      ...CSP_SOURCES.scripts,
    ],
    // style="…" attributes from React, next/image, framer-motion and recharts.
    ["style-src", "'self'", "'unsafe-inline'"],
    // Tool previews use data:/blob: URLs; Studio content may use any https image.
    ["img-src", "'self'", "data:", "blob:", "https:"],
    // next/font serves Lato and Oswald from this site.
    ["font-src", "'self'", "data:"],
    ["connect-src", "'self'", ...CSP_SOURCES.connect],
    frames.length ? ["frame-src", ...frames] : ["frame-src", "'none'"],
    ["frame-ancestors", frameAncestors],
    ["form-action", "'self'"],
    ["base-uri", "'self'"],
    ["object-src", "'none'"],
  ];
  // Ignored (with a console warning) in a Report-Only policy, and it would
  // send `next dev` on http://localhost to https.
  if (!CSP_REPORT_ONLY && !isDev) directives.push(["upgrade-insecure-requests"]);
  return directives.map((d) => d.join(" ")).join("; ");
}

const CSP_HEADER = CSP_REPORT_ONLY ? "Content-Security-Policy-Report-Only" : "Content-Security-Policy";

const securityHeaders = [
  {
    source: "/(.*)",
    headers: [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
    ],
  },
  {
    // Everything outside /studio.
    source: "/((?!studio(?:/|$)).*)",
    headers: [
      { key: CSP_HEADER, value: contentSecurityPolicy("'self'", CSP_SOURCES.frames) },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    ],
  },
  {
    // Studio is never framed, matching its X-Frame-Options: DENY.
    source: "/studio/:path*",
    headers: [{ key: CSP_HEADER, value: contentSecurityPolicy("'none'", []) }],
  },
  {
    // The QR code generator checks each code with zxing's WebAssembly decoder
    // (public/vendor/zxing). Same policy as other pages, plus WebAssembly.
    source: "/tools/qr-code-generator",
    headers: [{ key: CSP_HEADER, value: contentSecurityPolicy("'self'", CSP_SOURCES.frames, { wasm: true }) }],
  },
  {
    // The image compressor saves AVIF with libavif's WebAssembly build (in a
    // worker; on the page itself only in browsers whose workers can't draw).
    source: "/tools/image-compressor/:size*",
    headers: [{ key: CSP_HEADER, value: contentSecurityPolicy("'self'", CSP_SOURCES.frames, { wasm: true }) }],
  },
  {
    // A worker's policy comes from its own script, Turbopack's worker
    // bootstrap (one file for every worker; it loads the worker's chunks
    // from this site with importScripts). Same policy plus WebAssembly, for
    // the image compressor's AVIF encoder.
    source: "/_next/static/:path*/:file(turbopack-worker-[a-z0-9_-]+\\.js)",
    headers: [{ key: CSP_HEADER, value: contentSecurityPolicy("'self'", CSP_SOURCES.frames, { wasm: true }) }],
  },
];

const nextConfig: NextConfig = {
  async headers() {
    const cache = (source: string, value: string) => ({
      source,
      headers: [{ key: "Cache-Control", value }],
    });
    // Later rules win when several match the same path.
    return [
      ...securityHeaders,
      cache(`/:path*.:ext(${IMAGE_EXT})`, YEAR_IMMUTABLE),
      cache("/:path*.:ext(woff|woff2|ttf|otf)", YEAR_IMMUTABLE),
      // Third-party files with the version in their name (zxing's decoder).
      cache("/vendor/:path*", YEAR_IMMUTABLE),
      cache("/blog/:path*", MONTH_REVALIDATE),
      cache("/email/:path*", MONTH_REVALIDATE),
      // Intro video and its poster: not immutable, so a replaced file under
      // the same name shows up within the month.
      cache("/videos/:path*", MONTH_REVALIDATE),
      cache("/:file(heyjohnry-logo.svg|logo.png|og-image.jpg)", MONTH_REVALIDATE),
      // Short links and their stats pages are never indexed.
      { source: "/s/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] },
    ];
  },
  async rewrites() {
    return [
      // IndexNow key file: /<INDEXNOW_KEY>.txt (src/app/indexnow-key/[key]/route.ts).
      { source: "/:key([a-f0-9]{32}).txt", destination: "/indexnow-key/:key" },
    ];
  },
  experimental: {
    // Keep visited dynamic pages (HeyJohnry Studio) in the client router cache
    // for 30s, so moving back and forth between screens is instant. Server
    // actions refresh the router, so edits are never hidden by this cache.
    staleTimes: { dynamic: 30 },
  },
  images: {
    qualities: [50, 75, 90, 95],
    // AVIF first (smaller), WebP for browsers without it.
    formats: ["image/avif", "image/webp"],
    // Default widths plus 480, a close match for the ~390px portfolio and
    // blog cards (384 is just under it).
    imageSizes: [32, 48, 64, 96, 128, 256, 384, 480],
    // Optimized /_next/image responses are cacheable for 30 days (was 0).
    minimumCacheTTL: 2592000,
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/**" }]
      : [],
  },
};

export default nextConfig;
