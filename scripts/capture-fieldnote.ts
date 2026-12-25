/**
 * Captures HD screenshots of https://fieldnote.news for the HeyJohnry portfolio
 * case study, exports PNG originals alongside optimised WebP (~q82) and AVIF
 * assets plus a 1200×630 Open Graph crop, and prints verified live site
 * typography/colour/structure facts.
 *
 * Run with: npm run capture:fieldnote
 */
import { chromium, type Page } from "@playwright/test";
import sharp from "sharp";
import { mkdir, stat } from "node:fs/promises";
import path from "node:path";

const BASE_URL = "https://fieldnote.news";
const OUT_DIR = path.resolve(process.cwd(), "public/images/projects/fieldnote");
const MAX_FULL_PAGE_HEIGHT_PX = 3600;
const TARGET_OPT_BYTES = 400 * 1024;

interface CaptureReport {
  name: string;
  png: { width: number; height: number; kb: number };
  webp: { width: number; height: number; kb: number; quality: number };
  avif: { width: number; height: number; kb: number; quality: number };
}

async function waitForPageReady(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 25_000 }).catch(() => {});
  await page.evaluate(async () => {
    await document.fonts.ready;
  });

  // Scroll through the page once to trigger lazy-loaded images, then return to top.
  await page.evaluate(async () => {
    const step = Math.max(400, Math.floor(window.innerHeight * 0.8));
    const maxY = document.body.scrollHeight;
    for (let y = 0; y <= maxY; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });

  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
  await page.evaluate(async () => {
    const imgs = Array.from(document.images);
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.addEventListener("load", () => resolve(), { once: true });
              img.addEventListener("error", () => resolve(), { once: true });
              setTimeout(resolve, 4000);
            })
      )
    );
    window.scrollTo(0, 0);
  });

  // Hide only transient UI (caret/cursor, cookie/consent popups or modal backdrops if any).
  await page.addStyleTag({
    content: `
      *, *::before, *::after { caret-color: transparent !important; }
      [role="dialog"][aria-modal="true"],
      .cookie-banner,
      #cookie-banner { display: none !important; }
    `,
  });

  await page.waitForTimeout(350);
}

async function optimizeFormats(name: string, pngPath: string): Promise<CaptureReport> {
  const meta = await sharp(pngPath).metadata();
  const width = meta.width ?? 0;
  const height = meta.height ?? 0;
  const pngStat = await stat(pngPath);

  // Export WebP starting at q82, stepping down gently only if over ~400 KB (floor q72 to preserve crisp text).
  const webpPath = path.join(OUT_DIR, `${name}.webp`);
  let webpQuality = 82;
  for (const q of [82, 78, 74, 72]) {
    webpQuality = q;
    await sharp(pngPath).webp({ quality: q, effort: 6, smartSubsample: true }).toFile(webpPath);
    const s = await stat(webpPath);
    if (s.size <= TARGET_OPT_BYTES) break;
  }
  const webpStat = await stat(webpPath);

  // Export AVIF starting at q62 (comparable sharpness to WebP ~82), stepping down only if over ~400 KB.
  const avifPath = path.join(OUT_DIR, `${name}.avif`);
  let avifQuality = 62;
  for (const q of [62, 56, 52, 48]) {
    avifQuality = q;
    await sharp(pngPath).avif({ quality: q, effort: 5, chromaSubsampling: "4:2:0" }).toFile(avifPath);
    const s = await stat(avifPath);
    if (s.size <= TARGET_OPT_BYTES) break;
  }
  const avifStat = await stat(avifPath);

  return {
    name,
    png: { width, height, kb: Math.round(pngStat.size / 1024) },
    webp: { width, height, kb: Math.round(webpStat.size / 1024), quality: webpQuality },
    avif: { width, height, kb: Math.round(avifStat.size / 1024), quality: avifQuality },
  };
}

async function run() {
  await mkdir(OUT_DIR, { recursive: true });

  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
  });

  const reports: CaptureReport[] = [];

  try {
    // 1. Desktop 1440×900 @ 2×
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2,
      colorScheme: "light",
    });
    const page = await desktopCtx.newPage();

    console.log("Loading homepage (desktop 1440x900 @2x)...");
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await waitForPageReady(page);

    // Inspect live site facts (fonts, colours, sections, lead article URL)
    const siteFacts = await page.evaluate(() => {
      const bodyStyle = getComputedStyle(document.body);
      const h1 = document.querySelector("h1");
      const h1Style = h1 ? getComputedStyle(h1) : null;
      const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
        .map((el) => ({ tag: el.tagName, text: el.textContent?.trim() || "" }))
        .filter((h) => h.text.length > 0)
        .slice(0, 30);

      // Find CSS custom properties on :root
      const cssVars: Record<string, string> = {};
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          for (const rule of Array.from(sheet.cssRules)) {
            if (rule instanceof CSSStyleRule && (rule.selectorText === ":root" || rule.selectorText.includes("dark"))) {
              for (const prop of Array.from(rule.style)) {
                if (prop.startsWith("--")) {
                  cssVars[`${rule.selectorText} ${prop}`] = rule.style.getPropertyValue(prop).trim();
                }
              }
            }
          }
        } catch {
          // ignore cross-origin sheets
        }
      }

      // Find lead article link (first link inside <main> pointing to an article path)
      const articleLinks = Array.from(document.querySelectorAll("main a[href]"))
        .map((a) => ({
          href: a.getAttribute("href") || "",
          text: a.textContent?.trim() || "",
        }))
        .filter((l) => {
          const clean = l.href.split("?")[0];
          const segments = clean.split("/").filter(Boolean);
          return segments.length >= 2 && !clean.startsWith("/api/") && l.text.length > 15;
        });

      const leadArticle = articleLinks[0] || null;
      const hasNewsletter = Boolean(
        document.querySelector('input[type="email"]') ||
          document.body.innerText.toLowerCase().includes("stay connected")
      );

      return {
        title: document.title,
        bodyFont: bodyStyle.fontFamily,
        bodyBg: bodyStyle.backgroundColor,
        bodyColor: bodyStyle.color,
        h1Font: h1Style?.fontFamily || null,
        h1Text: h1?.textContent?.trim() || null,
        htmlClass: document.documentElement.className,
        htmlDataTheme: document.documentElement.getAttribute("data-theme"),
        headings,
        cssVars,
        leadArticle,
        hasNewsletter,
      };
    });

    console.log("SITE_FACTS_LIGHT:", JSON.stringify(siteFacts, null, 2));

    // Shot 1: fieldnote-home-desktop (1440×900 @2x = 2880×1800)
    const homeDesktopPng = path.join(OUT_DIR, "fieldnote-home-desktop.png");
    await page.screenshot({ path: homeDesktopPng, fullPage: false });
    reports.push(await optimizeFormats("fieldnote-home-desktop", homeDesktopPng));

    // Also create 1200×630 OG crop from the desktop cover
    const ogPath = path.join(OUT_DIR, "fieldnote-og.jpg");
    await sharp(homeDesktopPng)
      .resize(1200, 630, { fit: "cover", position: "top" })
      .jpeg({ quality: 88, mozjpeg: true })
      .toFile(ogPath);
    const ogStat = await stat(ogPath);
    console.log(`OG image: fieldnote-og.jpg (1200x630, ${Math.round(ogStat.size / 1024)} KB)`);

    // Shot 2: fieldnote-home-desktop-full (1440 wide full page @2x, cropped to <= 3600px tall)
    const fullRawPng = path.join(OUT_DIR, "fieldnote-home-desktop-full-raw.png");
    const fullPng = path.join(OUT_DIR, "fieldnote-home-desktop-full.png");
    await page.screenshot({ path: fullRawPng, fullPage: true });
    const fullMeta = await sharp(fullRawPng).metadata();
    const cropHeight = Math.min(fullMeta.height ?? MAX_FULL_PAGE_HEIGHT_PX, MAX_FULL_PAGE_HEIGHT_PX);
    await sharp(fullRawPng)
      .extract({ left: 0, top: 0, width: fullMeta.width ?? 2880, height: cropHeight })
      .png({ compressionLevel: 9 })
      .toFile(fullPng);
    // Remove raw intermediate file
    const { unlink } = await import("node:fs/promises");
    await unlink(fullRawPng);
    reports.push(await optimizeFormats("fieldnote-home-desktop-full", fullPng));

    // Shot 3: fieldnote-home-dark (click the site's own dark mode toggle)
    console.log("Toggling dark mode via site's own toggle...");
    const toggled = await page.evaluate(() => {
      const candidates = Array.from(document.querySelectorAll("button, [role='switch'], [role='button']"));
      const toggle = candidates.find((el) => {
        const label = [
          el.getAttribute("aria-label") || "",
          el.getAttribute("title") || "",
          el.textContent || "",
        ]
          .join(" ")
          .toLowerCase();
        return /dark|light|theme|mode|moon|sun/.test(label);
      }) as HTMLElement | undefined;
      if (toggle) {
        toggle.click();
        return { clicked: true, label: toggle.getAttribute("aria-label") || toggle.textContent?.trim() || "button" };
      }
      return { clicked: false, label: null };
    });
    console.log("DARK_TOGGLE:", toggled);
    await page.waitForTimeout(500);

    const darkFacts = await page.evaluate(() => ({
      htmlClass: document.documentElement.className,
      htmlDataTheme: document.documentElement.getAttribute("data-theme"),
      bodyBg: getComputedStyle(document.body).backgroundColor,
      bodyColor: getComputedStyle(document.body).color,
    }));
    console.log("SITE_FACTS_DARK:", darkFacts);

    const homeDarkPng = path.join(OUT_DIR, "fieldnote-home-dark.png");
    await page.screenshot({ path: homeDarkPng, fullPage: false });
    reports.push(await optimizeFormats("fieldnote-home-dark", homeDarkPng));

    // Toggle back to light mode for subsequent desktop shots
    if (toggled.clicked) {
      await page.evaluate(() => {
        const candidates = Array.from(document.querySelectorAll("button, [role='switch'], [role='button']"));
        const toggle = candidates.find((el) => {
          const label = [
            el.getAttribute("aria-label") || "",
            el.getAttribute("title") || "",
            el.textContent || "",
          ]
            .join(" ")
            .toLowerCase();
          return /dark|light|theme|mode|moon|sun/.test(label);
        }) as HTMLElement | undefined;
        toggle?.click();
      });
      await page.waitForTimeout(300);
    }

    // Resolve lead article URL
    const leadHref = siteFacts.leadArticle?.href || "";
    const leadUrl = leadHref.startsWith("http")
      ? leadHref
      : `${BASE_URL}${leadHref.startsWith("/") ? leadHref : `/${leadHref}`}`;
    console.log("Lead article URL:", leadUrl);

    // Shot 4: fieldnote-article (lead article at 1440×900 @2x)
    await page.goto(leadUrl, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await waitForPageReady(page);
    const articleFacts = await page.evaluate(() => {
      const ld = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map((s) => {
        try {
          const parsed = JSON.parse(s.textContent || "{}");
          return Array.isArray(parsed) ? parsed.map((x) => x["@type"]) : parsed["@type"];
        } catch {
          return "parse-error";
        }
      });
      return {
        url: location.href,
        h1: document.querySelector("h1")?.textContent?.trim() || null,
        jsonLdTypes: ld,
      };
    });
    console.log("ARTICLE_FACTS:", articleFacts);

    const articlePng = path.join(OUT_DIR, "fieldnote-article.png");
    await page.screenshot({ path: articlePng, fullPage: false });
    reports.push(await optimizeFormats("fieldnote-article", articlePng));

    // Shot 5: fieldnote-section (/travel at 1440×900 @2x)
    console.log("Loading /travel section...");
    await page.goto(`${BASE_URL}/travel`, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await waitForPageReady(page);
    const sectionPng = path.join(OUT_DIR, "fieldnote-section.png");
    await page.screenshot({ path: sectionPng, fullPage: false });
    reports.push(await optimizeFormats("fieldnote-section", sectionPng));

    await desktopCtx.close();

    // 2. Mobile 390×844 @ 3×
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
      colorScheme: "light",
    });
    const mPage = await mobileCtx.newPage();

    // Shot 6: fieldnote-mobile-home
    console.log("Loading homepage (mobile 390x844 @3x)...");
    await mPage.goto(BASE_URL, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await waitForPageReady(mPage);
    const mobileHomePng = path.join(OUT_DIR, "fieldnote-mobile-home.png");
    await mPage.screenshot({ path: mobileHomePng, fullPage: false });
    reports.push(await optimizeFormats("fieldnote-mobile-home", mobileHomePng));

    // Shot 7: fieldnote-mobile-article
    console.log("Loading lead article (mobile 390x844 @3x)...");
    await mPage.goto(leadUrl, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await waitForPageReady(mPage);
    const mobileArticlePng = path.join(OUT_DIR, "fieldnote-mobile-article.png");
    await mPage.screenshot({ path: mobileArticlePng, fullPage: false });
    reports.push(await optimizeFormats("fieldnote-mobile-article", mobileArticlePng));

    await mobileCtx.close();

    console.log("\n=== CAPTURE REPORT ===");
    for (const r of reports) {
      console.log(
        `${r.name}: PNG ${r.png.width}x${r.png.height} (${r.png.kb} KB) | WebP q${r.webp.quality} (${r.webp.kb} KB) | AVIF q${r.avif.quality} (${r.avif.kb} KB)`
      );
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
