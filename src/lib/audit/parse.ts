/**
 * Facts about one HTML page, for the audit checks. Pure: no network.
 */
import { parse, type HTMLElement, type Node } from "node-html-parser";

export interface ImageFact {
  src: string | null;
  alt: string | null;
  hasSize: boolean;
  /** Inside <picture> with a WebP or AVIF <source>. */
  modernSource: boolean;
}

export interface LinkFact {
  href: string;
  text: string;
  internal: boolean;
  nofollow: boolean;
}

export interface ScriptFact {
  src: string | null;
  inHead: boolean;
  blocking: boolean;
}

export interface JsonLdFact {
  valid: boolean;
  types: string[];
  error?: string;
  /** Has a schema.org "address" anywhere inside. */
  hasAddress: boolean;
}

export interface PageFacts {
  title: string | null;
  metaDescription: string | null;
  metaRobots: string | null;
  canonical: string | null;
  lang: string | null;
  viewport: string | null;
  headings: { level: number; text: string }[];
  images: ImageFact[];
  links: LinkFact[];
  scripts: ScriptFact[];
  stylesheetsInHead: string[];
  inlineScriptText: string;
  jsonLd: JsonLdFact[];
  og: Record<string, string>;
  twitter: Record<string, string>;
  favicon: string | null;
  appleTouchIcon: string | null;
  manifest: string | null;
  wordCount: number;
  first100Words: string;
  bodyText: string;
  iframes: string[];
  forms: { count: number; hasEmailOrMessage: boolean };
  telLinks: string[];
  mailtoLinks: string[];
  /** App links such as viber: or whatsapp: (not http, tel or mailto). */
  schemeLinks: string[];
  mixedContent: string[];
  hasAddressElement: boolean;
  /** Classes and ids that mention testimonials or reviews. */
  reviewMarkers: string[];
}

const STOP_WORDS = new Set(
  "a an and are as at be by for from has have how i in is it its of on or our that the this to was we what when where which who why will with you your about into more most not can do does all any also but if so than then there these they those up out over very just only our us my me".split(
    " ",
  ),
);

export function absolute(href: string | null | undefined, base: URL): string | null {
  if (!href) return null;
  const value = href.trim();
  if (!value || value.startsWith("#") || /^(javascript|data|blob):/i.test(value)) return null;
  try {
    return new URL(value, base).href;
  } catch {
    return null;
  }
}

const attr = (el: HTMLElement, name: string) => el.getAttribute(name) ?? null;
const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** Visible text with a space between elements, so "<li>Home</li><li>About</li>" reads "Home About". */
export function textOf(node: Node): string {
  const parts: string[] = [];
  const walk = (n: Node) => {
    // 3 = text node
    if (n.nodeType === 3) parts.push(n.text);
    else for (const child of n.childNodes) walk(child);
    if (n.nodeType === 1) parts.push(" ");
  };
  walk(node);
  // React often renders inline siblings with no whitespace between them, so a
  // space follows every element; take it back before punctuation.
  return clean(parts.join("")).replace(/ ([,.;:!?)\]%])/g, "$1");
}

function jsonLdTypes(node: unknown, types: Set<string>, state: { address: boolean }) {
  if (Array.isArray(node)) return node.forEach((n) => jsonLdTypes(n, types, state));
  if (!node || typeof node !== "object") return;
  for (const [key, value] of Object.entries(node)) {
    if (key === "@type") {
      for (const t of Array.isArray(value) ? value : [value]) if (typeof t === "string") types.add(t);
    } else {
      if (key === "address" && value) state.address = true;
      jsonLdTypes(value, types, state);
    }
  }
}

export function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) ?? [];
}

export function significant(list: string[]): string[] {
  return list.filter((w) => w.length > 1 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));
}

/** The most frequent 1-, 2- and 3-word phrases in the text, without stop words at either end. */
export function topPhrases(text: string, limit = 5): { phrase: string; count: number }[] {
  const list = words(text);
  const counts = new Map<string, number>();
  for (let n = 3; n >= 1; n--) {
    for (let i = 0; i + n <= list.length; i++) {
      const gram = list.slice(i, i + n);
      if (STOP_WORDS.has(gram[0]) || STOP_WORDS.has(gram[n - 1]) || gram.some((w) => w.length < 2 || /^\d+$/.test(w))) continue;
      const key = gram.join(" ");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([phrase, count]) => count >= (phrase.includes(" ") ? 2 : 3))
    .sort((a, b) => b[1] * b[0].split(" ").length - a[1] * a[0].split(" ").length || b[1] - a[1])
    .slice(0, limit)
    .map(([phrase, count]) => ({ phrase, count }));
}

export function parsePage(html: string, pageUrl: string): PageFacts {
  const root = parse(html, {
    lowerCaseTagName: false,
    comment: false,
    blockTextElements: { script: true, noscript: true, style: true, pre: true },
  });
  let base = new URL(pageUrl);
  const baseEl = root.querySelector("base");
  const baseHref = baseEl ? attr(baseEl, "href") : null;
  if (baseHref) {
    try {
      base = new URL(baseHref, base);
    } catch {
      // keep the page URL
    }
  }
  const host = base.hostname.replace(/^www\./, "");

  const metas = root.querySelectorAll("meta");
  const metaBy = (key: "name" | "property", value: string) => {
    const el = metas.find((m) => (attr(m, key) ?? "").toLowerCase() === value);
    return el ? clean(attr(el, "content") ?? "") : null;
  };
  const og: Record<string, string> = {};
  const twitter: Record<string, string> = {};
  for (const m of metas) {
    const key = (attr(m, "property") ?? attr(m, "name") ?? "").toLowerCase();
    const content = clean(attr(m, "content") ?? "");
    if (!content) continue;
    if (key.startsWith("og:") && !(key in og)) og[key.slice(3)] = content;
    if (key.startsWith("twitter:") && !(key in twitter)) twitter[key.slice(8)] = content;
  }

  const linkEls = root.querySelectorAll("link");
  const relHas = (el: HTMLElement, value: string) => (attr(el, "rel") ?? "").toLowerCase().split(/\s+/).includes(value);
  const hrefOf = (el: HTMLElement | undefined | null) => (el ? absolute(attr(el, "href"), base) : null);
  const firstLink = (value: string) => hrefOf(linkEls.find((l) => relHas(l, value)));
  const iconEl = linkEls.find((l) => relHas(l, "icon"));

  const scripts: ScriptFact[] = [];
  let inlineScriptText = "";
  const jsonLd: JsonLdFact[] = [];
  for (const s of root.querySelectorAll("script")) {
    const type = (attr(s, "type") ?? "").toLowerCase();
    const src = absolute(attr(s, "src"), base);
    if (type === "application/ld+json") {
      const types = new Set<string>();
      const state = { address: false };
      try {
        jsonLdTypes(JSON.parse(s.text), types, state);
        jsonLd.push({ valid: true, types: [...types], hasAddress: state.address });
      } catch (error) {
        jsonLd.push({ valid: false, types: [], error: (error as Error).message.slice(0, 120), hasAddress: false });
      }
      continue;
    }
    const inHead = !!s.closest("head");
    if (src) {
      const isModule = type === "module";
      // nomodule scripts are skipped by every current browser.
      const noModule = s.hasAttribute("nomodule");
      const blocking = inHead && !noModule && !s.hasAttribute("async") && !s.hasAttribute("defer") && !isModule && (!type || /javascript|ecmascript/.test(type));
      scripts.push({ src, inHead, blocking });
    } else if (!type || /javascript|ecmascript|module/.test(type)) {
      inlineScriptText += `${s.text}\n`;
    }
  }

  const stylesheetsInHead = linkEls
    .filter((l) => relHas(l, "stylesheet") && !!l.closest("head") && !/^print$/i.test(attr(l, "media") ?? ""))
    .map((l) => absolute(attr(l, "href"), base))
    .filter((h): h is string => !!h);

  const images: ImageFact[] = root.querySelectorAll("img").map((img) => {
    const picture = img.closest("picture");
    const modernSource = !!picture?.querySelectorAll("source").some((s) => /image\/(webp|avif)/i.test(attr(s, "type") ?? ""));
    const style = (attr(img, "style") ?? "").toLowerCase();
    const hasSize =
      (!!attr(img, "width") && !!attr(img, "height")) ||
      (/width\s*:/.test(style) && /height\s*:/.test(style)) ||
      attr(img, "data-nimg") === "fill";
    return {
      src: absolute(attr(img, "src") ?? attr(img, "data-src"), base),
      alt: img.hasAttribute("alt") ? clean(attr(img, "alt") ?? "") : null,
      hasSize,
      modernSource,
    };
  });

  const links: LinkFact[] = [];
  const telLinks: string[] = [];
  const mailtoLinks: string[] = [];
  const schemeLinks: string[] = [];
  for (const a of root.querySelectorAll("a")) {
    const raw = (attr(a, "href") ?? "").trim();
    if (/^tel:/i.test(raw)) telLinks.push(raw);
    else if (/^mailto:/i.test(raw)) mailtoLinks.push(raw);
    else if (/^(viber|whatsapp|fb-messenger|sms|tg|line):/i.test(raw)) schemeLinks.push(raw);
    const href = absolute(raw, base);
    if (!href || !/^https?:/i.test(href)) continue;
    const linkHost = new URL(href).hostname.replace(/^www\./, "");
    const label = clean(`${a.text} ${attr(a, "aria-label") ?? ""} ${attr(a, "title") ?? ""}`);
    links.push({ href, text: label.slice(0, 160), internal: linkHost === host, nofollow: /nofollow/i.test(attr(a, "rel") ?? "") });
  }

  const mixedContent: string[] = [];
  if (base.protocol === "https:") {
    for (const el of root.querySelectorAll("img, script, iframe, source, video, audio, embed, link")) {
      const tag = el.tagName.toLowerCase();
      if (tag === "link" && !relHas(el, "stylesheet") && !relHas(el, "icon") && !relHas(el, "preload")) continue;
      const value = attr(el, "src") ?? attr(el, "href") ?? attr(el, "srcset") ?? "";
      if (/^\s*http:\/\//i.test(value)) mixedContent.push(value.trim().split(/\s/)[0]);
    }
  }

  const forms = root.querySelectorAll("form");
  const hasEmailOrMessage = forms.some((f) => f.querySelectorAll("input, textarea").some((i) => i.tagName === "TEXTAREA" || /email/i.test(attr(i, "type") ?? "") || /email|message/i.test(attr(i, "name") ?? "")));

  const reviewMarkers = [
    ...new Set(
      root
        .querySelectorAll("[class], [id]")
        .flatMap((el) => `${attr(el, "class") ?? ""} ${attr(el, "id") ?? ""}`.split(/\s+/))
        .filter((token) => /testimonial|review|rating/i.test(token))
        .slice(0, 5),
    ),
  ];

  const headings = root.querySelectorAll("h1, h2, h3, h4, h5, h6").map((h) => ({ level: Number(h.tagName[1]), text: textOf(h).slice(0, 200) }));
  const iframes = root.querySelectorAll("iframe").map((f) => attr(f, "src") ?? attr(f, "data-src") ?? "").filter(Boolean);
  const hasAddressElement = root.querySelectorAll("address").length > 0;
  const htmlEl = root.querySelector("html");
  const lang = htmlEl ? attr(htmlEl, "lang") : null;

  // Visible text: drop scripts, styles, templates and SVG before reading it.
  const body = root.querySelector("body") ?? root;
  for (const el of body.querySelectorAll("script, style, noscript, template, svg")) el.remove();
  const bodyText = textOf(body);
  const allWords = words(bodyText);
  // The opening words of the content itself: <main>, or the body without menus and footers.
  const main = body.querySelector("main") ?? body.querySelector("[role=main]");
  if (!main) for (const el of body.querySelectorAll("nav, header, footer, aside")) el.remove();
  const contentWords = words(textOf(main ?? body));

  return {
    title: root.querySelector("title") ? clean(root.querySelector("title")!.text) : null,
    metaDescription: metaBy("name", "description"),
    metaRobots: [metaBy("name", "robots"), metaBy("name", "googlebot")].filter(Boolean).join(", ") || null,
    canonical: hrefOf(linkEls.find((l) => relHas(l, "canonical"))),
    lang: lang ? lang.trim() : null,
    viewport: metaBy("name", "viewport"),
    headings,
    images,
    links,
    scripts,
    stylesheetsInHead,
    inlineScriptText: inlineScriptText.slice(0, 500_000),
    jsonLd,
    og,
    twitter,
    favicon: hrefOf(iconEl),
    appleTouchIcon: firstLink("apple-touch-icon"),
    manifest: firstLink("manifest"),
    wordCount: allWords.length,
    first100Words: contentWords.slice(0, 100).join(" "),
    bodyText: bodyText.slice(0, 200_000),
    iframes,
    forms: { count: forms.length, hasEmailOrMessage },
    telLinks,
    mailtoLinks,
    schemeLinks,
    mixedContent: [...new Set(mixedContent)].slice(0, 20),
    hasAddressElement,
    reviewMarkers,
  };
}
