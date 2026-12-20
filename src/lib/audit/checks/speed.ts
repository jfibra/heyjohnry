import type { AuditFacts, PageSpeedFacts, StrategyFacts } from "../facts.ts";
import type { Check, Status, Vital, Vitals } from "../types.ts";
import { kb, list, make, mb, ms, plural, shortUrl } from "./shared.ts";

const band = (value: number, warn: number, critical: number): Status => (value > critical ? "critical" : value > warn ? "warning" : "pass");

const MODERN = /image\/(webp|avif|svg\+xml)/i;

/** Checks that come from the page itself (no PageSpeed needed). */
export function speedChecks(f: AuditFacts): Check[] {
  const out: Check[] = [];
  const p = f.page;

  // Server response
  if (f.serverMs !== null) {
    out.push(
      make("speed.server_response", "speed", 3, "Server response time (good: under 600 ms)", {
        status: band(f.serverMs, 600, 1500),
        found: `The server took ${ms(f.serverMs)} to start sending the page (measured${f.measuredFrom ? ` from ${f.measuredFrom}` : ""} after the connection was open).`,
        why: "Nothing appears on screen until the server answers, so a slow server delays everything else.",
        fix: [
          "Turn on page caching so the server doesn't rebuild the page for every visitor.",
          "Serve the site through a CDN close to your visitors (for the Philippines: Singapore, Hong Kong or Tokyo).",
          "If you're on cheap shared hosting, move to a faster plan or host.",
        ],
        platforms: {
          wordpress: "Install a caching plugin (WP Super Cache, LiteSpeed Cache or W3 Total Cache) and use a host with server caching.",
          shopify: "Shopify hosts and caches for you; slow responses usually come from heavy apps or Liquid loops in the theme.",
          wix: "Wix hosts for you; remove unused apps and heavy sections from the page.",
        },
      }),
    );
  }

  // HTML size
  out.push(
    make("speed.html_size", "speed", 2, "HTML size (good: under 100 KB)", {
      status: band(f.htmlBytes, 100 * 1024, 300 * 1024),
      found: `The HTML is ${kb(f.htmlBytes)}${f.transferBytes && f.transferBytes < f.htmlBytes ? ` (${kb(f.transferBytes)} compressed)` : ""}.`,
      why: "A heavy HTML file takes longer to download and read before the page can show.",
      fix: [
        "Move large inline code (SVG icons, JSON data, CSS, scripts) into separate cached files.",
        "Remove page-builder sections and hidden content you don't use.",
      ],
    }),
  );

  // Compression
  const encoding = (f.headers["content-encoding"] ?? "").toLowerCase();
  const compressed = /br|gzip|zstd|deflate/.test(encoding);
  out.push(
    make("speed.compression", "speed", 2, "Text compression (Brotli or gzip)", {
      status: compressed ? "pass" : f.htmlBytes < 2048 ? "pass" : "critical",
      found: compressed ? `The page is sent with ${encoding === "br" ? "Brotli" : encoding} compression.` : "The page is sent uncompressed.",
      why: "Compression usually makes HTML, CSS and JavaScript 70–80% smaller to download.",
      fix: ["Turn on Brotli or gzip compression on your server or CDN (Cloudflare does it automatically)."],
      platforms: { wordpress: "Most caching plugins and hosts have a “compression” or “GZIP” switch." },
    }),
  );

  // Render-blocking
  const blockingScripts = p.scripts.filter((s) => s.blocking);
  const css = p.stylesheetsInHead.length;
  const rbStatus: Status = blockingScripts.length >= 4 || css > 8 ? "critical" : blockingScripts.length >= 1 || css > 3 ? "warning" : "pass";
  out.push(
    make("speed.render_blocking", "speed", 2, "Render-blocking scripts and stylesheets", {
      status: rbStatus,
      found: `${plural(blockingScripts.length, "script")} without async or defer in the <head>, and ${plural(css, "stylesheet")}.${blockingScripts.length ? ` Scripts: ${list(blockingScripts.map((s) => shortUrl(s.src ?? "", 50)), 3)}.` : ""}`,
      why: "The browser stops drawing the page until these files are downloaded.",
      fix: [
        "Add defer (or async) to scripts that aren't needed for the first screen.",
        "Combine small stylesheets and remove ones you don't use.",
      ],
      platforms: {
        wordpress: "A performance plugin (Perfmatters, WP Rocket, Autoptimize) can defer scripts and combine CSS; deactivate unused plugins first.",
        shopify: "Remove leftover code from uninstalled apps in theme.liquid.",
      },
    }),
  );

  // Images: format and size
  const measured = f.images.filter((i) => i.contentType);
  if (measured.length) {
    const oldFormat = measured.filter((i) => !MODERN.test(i.contentType ?? "") && !/gif/i.test(i.contentType ?? ""));
    const heavy = measured.filter((i) => (i.bytes ?? 0) > 200 * 1024);
    const issues = new Set([...oldFormat, ...heavy]);
    out.push(
      make("speed.images", "speed", 2, "Image formats and file sizes", {
        status: issues.size === 0 ? "pass" : heavy.some((i) => (i.bytes ?? 0) > 1024 * 1024) || issues.size >= 5 ? "critical" : "warning",
        found:
          issues.size === 0
            ? `All ${plural(measured.length, "image")} checked are WebP, AVIF or SVG and under 200 KB.`
            : [
                oldFormat.length ? `${oldFormat.length} of ${measured.length} images checked are JPEG or PNG` : "",
                heavy.length ? `${plural(heavy.length, "image")} over 200 KB (${list(heavy.map((i) => `${shortUrl(i.url, 40)}: ${kb(i.bytes ?? 0)}`), 3)})` : "",
              ]
                .filter(Boolean)
                .join("; ") + ".",
        why: "Images are usually the heaviest part of a page; WebP and AVIF are 25–50% smaller than JPEG at the same quality.",
        fix: [
          "Resize photos to the size they're shown at (rarely wider than 1600 px).",
          "Save them as WebP or AVIF; our free image compressor does both: /tools/image-compressor.",
        ],
        platforms: {
          wordpress: "An image plugin (ShortPixel, Imagify, EWWW) can convert existing images to WebP.",
          shopify: "Shopify's CDN serves WebP automatically when the theme uses image_url filters; upload images no wider than needed.",
          wix: "Wix converts to WebP; upload smaller originals.",
        },
      }),
    );
  }

  // Image dimensions
  const imgs = p.images.filter((i) => i.src);
  const unsized = imgs.filter((i) => !i.hasSize);
  if (imgs.length) {
    out.push(
      make("speed.image_dimensions", "speed", 1, "Image width and height", {
        status: unsized.length === 0 ? "pass" : unsized.length > imgs.length / 2 && unsized.length >= 3 ? "critical" : "warning",
        found: unsized.length === 0 ? `All ${plural(imgs.length, "image")} have a width and height.` : `${unsized.length} of ${plural(imgs.length, "image")} have no width and height.`,
        why: "Without a size, the page jumps around as images load, and visitors tap the wrong thing.",
        fix: ['Add width and height to every <img> (e.g. width="800" height="600"); CSS can still make it responsive.'],
      }),
    );
  }

  // Cache headers on static files
  if (f.assets.length) {
    const short = f.assets.filter((a) => !longCache(a.cacheControl));
    out.push(
      make("speed.cache", "speed", 1, "Browser caching of static files", {
        status: short.length === 0 ? "pass" : short.length === f.assets.length ? "critical" : "warning",
        found: short.length === 0 ? `All ${plural(f.assets.length, "file")} checked are cached for at least 7 days.` : `${short.length} of ${plural(f.assets.length, "file")} checked are cached for less than 7 days: ${list(short.map((a) => `${shortUrl(a.url, 40)} (${a.cacheControl ?? "no Cache-Control"})`), 3)}.`,
        why: "Long caching lets returning visitors load your CSS, scripts and images from their own device.",
        fix: ["Send Cache-Control: public, max-age=31536000, immutable for versioned CSS, JS, fonts and images."],
        platforms: { wordpress: "Caching plugins set browser caching; Cloudflare's “Browser Cache TTL” setting does too." },
      }),
    );
  }

  return out;
}

export function longCache(value: string | null): boolean {
  if (!value) return false;
  if (/no-store|no-cache/i.test(value)) return false;
  if (/immutable/i.test(value)) return true;
  const m = /(?:s-)?max-age=(\d+)/i.exec(value);
  return !!m && Number(m[1]) >= 7 * 86_400;
}

const sec = (msValue: number) => `${(msValue / 1000).toFixed(1)} s`;

const scoreStatus = (score: number): Status => (score >= 90 ? "pass" : score >= 50 ? "warning" : "critical");
const clsStatus = (cls: number): Status => (cls > 0.25 ? "critical" : cls > 0.1 ? "warning" : "pass");

/**
 * The summary numbers, from the same sources and thresholds as the checks
 * below: real-user (field) data when Google has it, else the mobile lab test.
 */
export function vitalsOf(ps: PageSpeedFacts): Vitals {
  const m = ps.mobile;
  const field = ps.field;
  const fieldSource: Vital["source"] = field?.origin ? "site" : "page";
  const vital = (value: number, status: Status, source: Vital["source"]): Vital => ({ value, status, source });
  const lcp = field?.lcpMs != null ? vital(field.lcpMs, band(field.lcpMs, 2500, 4000), fieldSource) : m?.lcpMs != null ? vital(m.lcpMs, band(m.lcpMs, 2500, 4000), "lab") : null;
  const responsiveness =
    field?.inpMs != null
      ? { ...vital(field.inpMs, band(field.inpMs, 200, 500), fieldSource), metric: "inp" as const }
      : m?.tbtMs != null
        ? { ...vital(m.tbtMs, band(m.tbtMs, 200, 600), "lab"), metric: "tbt" as const }
        : null;
  const cls = field?.cls != null ? vital(field.cls, clsStatus(field.cls), fieldSource) : m?.cls != null ? vital(m.cls, clsStatus(m.cls), "lab") : null;
  return {
    mobile: m ? vital(m.score, scoreStatus(m.score), "lab") : null,
    desktop: ps.desktop ? vital(ps.desktop.score, scoreStatus(ps.desktop.score), "lab") : null,
    lcpMs: lcp,
    responsiveness,
    cls,
  };
}

/** Checks from Google PageSpeed Insights (Lighthouse lab test plus Chrome field data). */
export function pagespeedChecks(f: AuditFacts): Check[] {
  const ps = f.pagespeed;
  if (!ps) return [];
  const out: Check[] = [];
  const m = ps.mobile;
  const d = ps.desktop;

  const scoreCheck = (id: string, label: string, s: StrategyFacts | null, weight: number) => {
    if (!s) return;
    out.push(
      make(id, "speed", weight, `PageSpeed score on ${label}`, {
        status: scoreStatus(s.score),
        found: `${s.score} out of 100 on ${label} (Google PageSpeed Insights).`,
        why: `Google's lab test of how fast the page loads on ${label === "mobile" ? "a mid-range phone on a 4G connection" : "a desktop computer"}.`,
        fix: [
          "Fix the speed items above (images, scripts, server time) first; they're usually most of the score.",
          "Open the full PageSpeed Insights report for the page-specific list.",
        ],
      }),
    );
  };
  scoreCheck("speed.psi_mobile", "mobile", m, 3);
  scoreCheck("speed.psi_desktop", "desktop", d, 2);

  const field = ps.field;
  const source = field ? (field.origin ? "real Chrome users across the whole site, last 28 days" : "real Chrome users of this page, last 28 days") : null;

  // LCP
  const lcp = field?.lcpMs ?? m?.lcpMs ?? null;
  if (lcp !== null) {
    out.push(
      make("speed.lcp", "speed", 3, "Largest Contentful Paint (good: under 2.5 s)", {
        status: band(lcp, 2500, 4000),
        found: `${sec(lcp)} (${field?.lcpMs != null ? source : "Google's mobile lab test; not enough real-user data yet"}).`,
        why: "LCP is when the main content (usually the big image or headline) appears; Google uses it in rankings.",
        fix: [
          "Make the main image small (WebP/AVIF) and don't lazy-load it; preload it if it's a background image.",
          "Speed up the server response and remove render-blocking scripts.",
        ],
      }),
    );
  }

  // INP (field) or TBT (lab stand-in)
  if (field?.inpMs != null) {
    out.push(
      make("speed.inp", "speed", 2, "Interaction to Next Paint (good: under 200 ms)", {
        status: band(field.inpMs, 200, 500),
        found: `${Math.round(field.inpMs)} ms (${source}).`,
        why: "INP measures how quickly the page reacts when people tap or click; Google uses it in rankings.",
        fix: ["Remove or delay heavy scripts (chat widgets, trackers, sliders) and break up long JavaScript tasks."],
      }),
    );
  } else if (m?.tbtMs != null) {
    out.push(
      make("speed.inp", "speed", 2, "Total Blocking Time (good: under 200 ms)", {
        status: band(m.tbtMs, 200, 600),
        found: `No real-user INP data yet; in Google's mobile lab test the page was busy for ${Math.round(m.tbtMs)} ms (Total Blocking Time).`,
        why: "When scripts keep the browser busy, taps and clicks feel slow.",
        fix: ["Remove or delay heavy scripts (chat widgets, trackers, sliders) and break up long JavaScript tasks."],
      }),
    );
  }

  // CLS
  const cls = field?.cls ?? m?.cls ?? null;
  if (cls !== null) {
    out.push(
      make("speed.cls", "speed", 2, "Cumulative Layout Shift (good: under 0.1)", {
        status: clsStatus(cls),
        found: `${cls.toFixed(2)} (${field?.cls != null ? source : "Google's mobile lab test"}).`,
        why: "CLS measures how much the page jumps while it loads; jumping pages cause mis-taps.",
        fix: ["Give images, videos, ads and embeds a fixed width and height.", "Don't insert banners above content after the page loads."],
      }),
    );
  }

  // Field data available
  out.push(
    make("speed.field_data", "speed", 0, "Real-user speed data (Chrome UX Report)", {
      status: "info",
      found: field
        ? `Google has real-user data for ${field.origin ? "this site (not enough for this page alone)" : "this page"}.`
        : "Google doesn't have enough real-user visits yet, so the numbers above come from its lab test.",
      why: "Field data from real visitors is what Google uses for rankings.",
    }),
  );

  // Page weight and requests (lab)
  if (m?.totalBytes != null) {
    out.push(
      make("speed.page_weight", "speed", 2, "Total page weight (good: under 3 MB)", {
        status: band(m.totalBytes, 3 * 1_048_576, 6 * 1_048_576),
        found: `${mb(m.totalBytes)} in ${m.requests != null ? plural(m.requests, "request") : "all requests"} on mobile.`,
        why: "Every megabyte costs visitors time and mobile data.",
        fix: ["Compress and resize images first, then remove unused scripts, fonts and widgets."],
      }),
    );
  }
  if (m?.requests != null) {
    out.push(
      make("speed.requests", "speed", 1, "Number of requests (good: under 100)", {
        status: band(m.requests, 100, 150),
        found: `${plural(m.requests, "request")} to load the page on mobile.`,
        why: "Each file the browser has to fetch adds a little delay, especially on mobile networks.",
        fix: ["Remove plugins, fonts and third-party widgets you don't need.", "Lazy-load images below the first screen."],
      }),
    );
  }
  return out;
}
