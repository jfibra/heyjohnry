import type { AuditFacts } from "../facts.ts";
import type { Check } from "../types.ts";
import { significant, topPhrases, words } from "../parse.ts";
import { hostOf, list, make, plural, quote, shortUrl } from "./shared.ts";

const SEP = /\s+[|–—·•:-]\s+|\s+-\s+/;

/** The title's main phrase: its first part (before " | " or " - "), without stop words, up to 3 words. */
export function mainPhrase(title: string, domain: string): string[] {
  const first = title.split(SEP)[0] ?? title;
  const brand = new Set(words(domain.replace(/\.[a-z.]+$/i, "")));
  return significant(words(first)).filter((w) => !brand.has(w)).slice(0, 3);
}

const containsAll = (text: string, phrase: string[]) => {
  const set = new Set(words(text));
  return phrase.length > 0 && phrase.every((w) => set.has(w));
};

export function seoChecks(f: AuditFacts, mode: "full" | "meta"): Check[] {
  const p = f.page;
  const out: Check[] = [];
  const add = (c: Check) => out.push(c);
  const domain = hostOf(f.finalUrl);

  // Status code
  if (mode === "full") {
    add(
      make("seo.status", "seo", 5, "Page status code", {
        status: f.status >= 200 && f.status < 300 ? "pass" : "critical",
        found: f.hops.length > 1 ? `Status ${f.status} after ${plural(f.hops.length - 1, "redirect")} (ends at ${shortUrl(f.finalUrl)}).` : `Status ${f.status}.`,
        why: "Search engines only index pages that answer with status 200.",
        fix: ["Make sure the address loads the page directly with status 200, not an error or a long redirect chain."],
      }),
    );
  }

  // Title
  const title = p.title ?? "";
  add(
    make("seo.title", "seo", 3, "Page title length (30–60 characters)", {
      status: !title ? "critical" : title.length < 30 || title.length > 60 ? "warning" : "pass",
      found: title ? `${quote(title)} (${title.length} characters).` : "No <title> tag.",
      why: "The title is the blue headline in Google results; too short wastes the space, too long gets cut off.",
      fix: [
        "Write a title of 30–60 characters that starts with what the page offers and the place you serve, e.g. “Dental Clinic in Cebu City | Smile Co.”",
        "Give every page its own title.",
      ],
      platforms: {
        wordpress: "Set the SEO title in your SEO plugin's box under the editor (Yoast SEO or Rank Math).",
        shopify: "Edit the page or product → Search engine listing → Page title. For the homepage: Online Store → Preferences.",
        wix: "Pages → ⋯ next to the page → SEO basics → Title tag.",
      },
    }),
  );

  // Description
  const desc = p.metaDescription ?? "";
  add(
    make("seo.description", "seo", 3, "Meta description length (70–160 characters)", {
      status: !desc ? "critical" : desc.length < 70 || desc.length > 160 ? "warning" : "pass",
      found: desc ? `${quote(desc, 160)} (${desc.length} characters).` : "No meta description.",
      why: "Google often shows it under the title; a clear one gets more people to click.",
      fix: [
        "Write 70–160 characters that say what the visitor gets and include a reason to click (free quote, open today, prices).",
        "Use a different description on each page.",
      ],
      platforms: {
        wordpress: "Fill in the meta description in Yoast SEO or Rank Math under the editor.",
        shopify: "Search engine listing → Meta description on the page; Online Store → Preferences for the homepage.",
        wix: "Pages → ⋯ → SEO basics → Meta description.",
      },
    }),
  );

  // Indexable
  const xRobots = f.headers["x-robots-tag"] ?? "";
  const noindex = /noindex|none/i.test(`${p.metaRobots ?? ""} ${xRobots}`);
  add(
    make("seo.indexable", "seo", 5, "Search engine indexing", {
      status: noindex ? "critical" : "pass",
      found: noindex
        ? `Found “noindex” in ${p.metaRobots && /noindex|none/i.test(p.metaRobots) ? "the robots meta tag" : "the X-Robots-Tag header"}.`
        : "No noindex tag or header.",
      why: "A noindex tag removes the page from Google completely.",
      fix: ["Remove the noindex robots meta tag (or X-Robots-Tag header) from pages you want found."],
      platforms: {
        wordpress: "Untick Settings → Reading → “Discourage search engines from indexing this site”, and check the page's SEO plugin settings.",
        shopify: "A password-protected store isn't indexed: remove the password under Online Store → Preferences.",
        wix: "Pages → ⋯ → SEO basics → turn on “Let search engines index this page”.",
      },
    }),
  );

  // Canonical
  const canonical = p.canonical;
  const canonicalElsewhere = canonical && canonical.replace(/\/$/, "") !== f.finalUrl.replace(/\/$/, "").replace(/[?#].*$/, "");
  add(
    make("seo.canonical", "seo", 2, "Canonical tag", {
      status: !canonical ? "warning" : canonicalElsewhere ? "warning" : "pass",
      found: !canonical ? "No canonical tag." : canonicalElsewhere ? `It points to another address: ${shortUrl(canonical)}.` : `${shortUrl(canonical)}.`,
      why: "The canonical tag tells Google which address to rank when the same page loads under several addresses.",
      fix: [
        `Add <link rel="canonical" href="${f.finalUrl.replace(/[?#].*$/, "")}"> to the page's <head>.`,
        "Point it to the page itself unless the page is a copy of another one.",
      ],
      platforms: { wordpress: "Yoast SEO and Rank Math add it automatically; check the Advanced tab if it points elsewhere." },
    }),
  );

  if (mode === "full") {
    // H1
    const h1s = p.headings.filter((h) => h.level === 1);
    add(
      make("seo.h1", "seo", 3, "H1 heading (exactly one)", {
        status: h1s.length === 1 ? "pass" : h1s.length === 0 ? "critical" : "warning",
        found: h1s.length === 0 ? "No H1 heading." : h1s.length === 1 ? quote(h1s[0].text || "(empty)") : `${h1s.length} H1 headings: ${list(h1s.map((h) => quote(h.text, 50)), 3)}.`,
        why: "The H1 is the page's main headline; one clear H1 tells visitors and Google what the page is about.",
        fix: ["Use one H1 that names what the page offers.", "Turn other H1s into H2 or H3 subheadings."],
        platforms: { wordpress: "The page title is usually the H1; don't add another Heading 1 block.", wix: "Set the main headline's text style to Heading 1 and others to Heading 2–3." },
      }),
    );

    // Heading order
    let skips = 0;
    for (let i = 1; i < p.headings.length; i++) if (p.headings[i].level > p.headings[i - 1].level + 1) skips++;
    add(
      make("seo.heading_order", "seo", 1, "Heading order", {
        status: p.headings.length === 0 ? "warning" : skips === 0 ? "pass" : "warning",
        found: p.headings.length === 0 ? "No headings at all." : skips === 0 ? `${plural(p.headings.length, "heading")}, none skip a level.` : `${plural(skips, "heading")} skip a level (e.g. H2 followed by H4).`,
        why: "Headings in order (H1, then H2, then H3) make the page easy to scan for people, screen readers and search engines.",
        fix: ["Don't jump levels: under an H2 use H3, not H4.", "Choose heading levels for structure and style the text separately."],
      }),
    );

    // robots.txt
    const robotsBlocks = f.robots.allowsGooglebot === false;
    add(
      make("seo.robots_txt", "seo", 3, "robots.txt", {
        status: robotsBlocks ? "critical" : f.robots.found ? "pass" : "warning",
        found: robotsBlocks ? "robots.txt blocks Googlebot from this page." : f.robots.found ? `Found${f.robots.sitemaps.length ? `, and it lists ${plural(f.robots.sitemaps.length, "sitemap")}` : ""}; the page is allowed.` : "No robots.txt file (the server returned an error).",
        why: "robots.txt tells search engines what they may crawl; a wrong rule can hide the whole site.",
        fix: robotsBlocks
          ? ["Remove the Disallow rule that matches this page.", "Keep blocks only for private areas such as /admin or /cart."]
          : ["Add a robots.txt at the root of the domain that allows crawling and links your sitemap (Sitemap: https://…/sitemap.xml)."],
        platforms: { shopify: "Shopify creates robots.txt for you; edit robots.txt.liquid only if needed.", wix: "Wix creates robots.txt; edit it under SEO settings → robots.txt editor." },
      }),
    );

    // Sitemap
    const sm = f.sitemap;
    add(
      make("seo.sitemap", "seo", 2, "XML sitemap", {
        status: !sm.url ? "warning" : sm.containsPage === false ? "warning" : "pass",
        found: !sm.url ? "No sitemap at /sitemap.xml or in robots.txt." : sm.containsPage === false ? `${shortUrl(sm.url)} (${plural(sm.urls, "address", "addresses")}) doesn't list this page.` : `${shortUrl(sm.url)}${sm.urls ? ` with ${plural(sm.urls, "address", "addresses")}` : ""}${sm.containsPage ? ", including this page" : ""}.`,
        why: "A sitemap helps Google find every page, especially new ones with few links.",
        fix: ["Create /sitemap.xml listing every page you want in Google.", "Add a Sitemap: line to robots.txt and submit it in Google Search Console."],
        platforms: {
          wordpress: "WordPress makes /wp-sitemap.xml; SEO plugins make /sitemap_index.xml. Submit it in Search Console.",
          shopify: "Shopify makes /sitemap.xml automatically; submit it in Search Console.",
          wix: "Wix makes /sitemap.xml automatically once the site is published and indexable.",
        },
      }),
    );

    // Alt text
    // No alt attribute is the problem. An empty alt="" marks an image as decorative on purpose,
    // unless every image on the page has one, which usually means none were written.
    const imgs = p.images.filter((i) => i.src);
    const missing = imgs.filter((i) => i.alt === null).length;
    const empty = imgs.filter((i) => i.alt === "").length;
    const allEmpty = imgs.length >= 3 && empty === imgs.length;
    const decorative = empty > 0 ? ` (${empty} marked decorative with alt="")` : "";
    add(
      make("seo.alt", "seo", 2, "Image alt text", {
        status: imgs.length === 0 || (missing === 0 && !allEmpty) ? "pass" : missing > imgs.length / 2 ? "critical" : "warning",
        found:
          imgs.length === 0
            ? "No images."
            : allEmpty
              ? `All ${plural(imgs.length, "image")} have an empty alt="", so none of them is described.`
              : missing === 0
                ? `All ${plural(imgs.length, "image")} have alt text${decorative}.`
                : `${missing} of ${plural(imgs.length, "image")} have no alt attribute${decorative}.`,
        why: "Alt text describes images to blind visitors and to Google Images.",
        fix: ["Describe each meaningful image in a few words, e.g. alt=\"Grilled liempo platter\".", "Leave alt=\"\" only on purely decorative images."],
        platforms: {
          wordpress: "Media → Library → open the image → Alternative Text.",
          shopify: "Open the product or page image → Add alt text.",
          wix: "Click the image → Settings → “What's in the image? Tell Google”.",
        },
      }),
    );

    // Links
    const internal = p.links.filter((l) => l.internal).length;
    const external = p.links.length - internal;
    add(
      make("seo.links", "seo", 1, "Internal links", {
        status: internal === 0 ? "warning" : "pass",
        found: `${plural(internal, "internal link")} and ${plural(external, "external link")}.`,
        why: "Internal links help visitors and Google reach your other pages.",
        fix: ["Link to your main pages (services, contact, about) from the menu and the text."],
      }),
    );

    // Broken links
    if (f.brokenLinks) {
      const b = f.brokenLinks;
      add(
        make("seo.broken_links", "seo", 2, "Broken links", {
          status: b.broken.length === 0 ? "pass" : b.broken.length >= 3 ? "critical" : "warning",
          found: b.broken.length === 0
            ? `Checked ${plural(b.checked, "link")}; none are broken${b.unverified ? ` (${b.unverified} couldn't be checked: the sites refuse automated checks)` : ""}.`
            : `${plural(b.broken.length, "broken link")} out of ${b.checked} checked: ${list(b.broken.map((x) => `${shortUrl(x.url, 60)} (${x.status})`), 4)}.`,
          why: "Broken links frustrate visitors and waste the attention search engines give your site.",
          fix: ["Update each broken link to the right address, or remove it.", "When you move a page, redirect the old address to the new one (301)."],
        }),
      );
    }

    // Structured data
    const ld = p.jsonLd;
    const invalid = ld.filter((x) => !x.valid);
    const types = [...new Set(ld.flatMap((x) => x.types))];
    add(
      make("seo.structured_data", "seo", 2, "Structured data (JSON-LD)", {
        status: invalid.length ? "critical" : ld.length === 0 ? "warning" : "pass",
        found: invalid.length ? `${plural(invalid.length, "JSON-LD block")} can't be read: ${invalid[0].error}.` : ld.length === 0 ? "No JSON-LD structured data." : `Types: ${list(types, 8) || "none named"}.`,
        why: "Structured data tells Google exactly what your business, products or articles are, and can earn richer results.",
        fix: invalid.length
          ? ["Fix the JSON syntax (a missing comma or quote is typical) and test it in Google's Rich Results Test."]
          : ["Add JSON-LD for your business (LocalBusiness or Organization) with name, address, phone and opening hours.", "Test it in Google's Rich Results Test."],
        platforms: {
          wordpress: "Yoast SEO and Rank Math add Organization and Article markup; set your business details in their settings.",
          shopify: "Most themes add Product markup; add business details with a schema app or in theme.liquid.",
          wix: "SEO settings add some markup; add more under Pages → SEO basics → Advanced SEO → Structured data markup.",
        },
      }),
    );
  }

  // Open Graph
  const ogMissing = ["title", "description", "image"].filter((k) => !p.og[k]);
  add(
    make("seo.open_graph", "seo", 2, "Open Graph tags for Facebook and LinkedIn", {
      status: ogMissing.length === 0 ? "pass" : ogMissing.includes("image") || ogMissing.length >= 2 ? "warning" : "warning",
      found: ogMissing.length === 0 ? `og:title, og:description and og:image are set.` : `Missing: ${ogMissing.map((k) => `og:${k}`).join(", ")}.`,
      why: "These tags decide the picture, title and text people see when your link is shared on Facebook, LinkedIn or Messenger.",
      fix: ["Add og:title, og:description and og:image (1200 × 630 pixels) to the page's <head>.", "Make the image in our free OG image generator: /tools/og-image-generator."],
      platforms: {
        wordpress: "Yoast SEO / Rank Math → Social tab on each page.",
        shopify: "Online Store → Preferences → Social sharing image; products use their first image.",
        wix: "Pages → ⋯ → Social share.",
      },
    }),
  );

  // Twitter card
  const tw = p.twitter;
  add(
    make("seo.twitter", "seo", 1, "X (Twitter) card tags", {
      status: tw.card ? "pass" : "warning",
      found: tw.card ? `twitter:card is “${tw.card}”${tw.image || p.og.image ? " with an image" : ""}.` : "No twitter:card tag (X falls back to Open Graph for text, but shows a small card).",
      why: "With twitter:card set to summary_large_image, links shared on X show a large image.",
      fix: ['Add <meta name="twitter:card" content="summary_large_image">; X reuses your Open Graph title, description and image.'],
    }),
  );

  // Favicon
  add(
    make("seo.favicon", "seo", 1, "Favicon", {
      status: p.favicon ? "pass" : "warning",
      found: p.favicon ? shortUrl(p.favicon) : "No <link rel=\"icon\"> tag.",
      why: "Google shows the favicon next to your result on phones, and browsers show it in tabs.",
      fix: ["Add a square icon (at least 48 × 48) with <link rel=\"icon\" href=\"/favicon.ico\">.", "Make one with our favicon generator: /tools/favicon-generator."],
      platforms: { wordpress: "Appearance → Customize → Site Identity → Site Icon.", shopify: "Online Store → Themes → Customize → Theme settings → Favicon.", wix: "Settings → Favicon." },
    }),
  );

  // Lang
  add(
    make("seo.lang", "seo", 1, "Page language", {
      status: p.lang ? "pass" : "warning",
      found: p.lang ? `<html lang="${p.lang}">.` : "No lang attribute on <html>.",
      why: "The lang attribute tells browsers, screen readers and search engines which language the page is in.",
      fix: ['Add lang to the <html> tag, e.g. <html lang="en"> (or "fil" for Filipino).'],
    }),
  );

  if (mode === "meta") return out;

  // Word count
  add(
    make("seo.word_count", "seo", 2, "Amount of text (300+ words)", {
      status: p.wordCount >= 300 ? "pass" : "warning",
      found: `${plural(p.wordCount, "word")} of visible text.`,
      why: "Pages with too little text give Google little to rank and visitors little reason to trust you.",
      fix: ["Explain what you offer, who it's for, where you serve, prices or how to get a quote, and answer common questions."],
    }),
  );

  // Keyword focus
  const phrase = title ? mainPhrase(title, domain) : [];
  const h1Text = p.headings.filter((h) => h.level === 1).map((h) => h.text).join(" ");
  const inH1 = containsAll(h1Text, phrase);
  const inIntro = containsAll(p.first100Words, phrase);
  const top = topPhrases(p.bodyText, 5);
  add(
    make("seo.keyword_focus", "seo", 2, "Main phrase in the H1 and first 100 words", {
      status: phrase.length === 0 ? "warning" : inH1 && inIntro ? "pass" : "warning",
      found:
        (phrase.length ? `Main phrase from the title: “${phrase.join(" ")}”. In the H1: ${inH1 ? "yes" : "no"}. In the first 100 words: ${inIntro ? "yes" : "no"}.` : "No title to take a main phrase from.") +
        (top.length ? ` Most used phrases: ${top.map((t) => `${t.phrase} (${t.count})`).join(", ")}.` : ""),
      why: "When the title, main heading and opening lines agree, Google and visitors understand the page's topic at once.",
      fix: ["Use the words people search for (e.g. “aircon cleaning Cebu”) in the title, the H1 and the first paragraph.", "Write naturally; don't repeat the phrase over and over."],
    }),
  );

  // URL
  let path = "/";
  try {
    path = decodeURI(new URL(f.finalUrl).pathname + new URL(f.finalUrl).search);
  } catch {
    // keep "/"
  }
  const issues: string[] = [];
  if (path.length > 75) issues.push(`it's ${path.length} characters long`);
  if (/[A-Z]/.test(path)) issues.push("it has capital letters");
  if (/_/.test(path)) issues.push("it uses underscores");
  if (/\?.+/.test(path)) issues.push("it has a query string");
  if (/\d{5,}|[a-f0-9]{16,}/i.test(path)) issues.push("it has long numbers or IDs");
  add(
    make("seo.url", "seo", 1, "URL length and readability", {
      status: issues.length === 0 ? "pass" : "warning",
      found: issues.length ? `${shortUrl(f.finalUrl)}: ${issues.join(", ")}.` : `${shortUrl(f.finalUrl)} is short and readable.`,
      why: "Short addresses with real words are easier to share and show people what the page is about.",
      fix: ["Use lowercase words separated by hyphens, e.g. /services/aircon-cleaning.", "Redirect (301) the old address if you change it."],
    }),
  );

  // Redirects
  const probes = [f.httpRedirect, f.wwwRedirect].filter((x): x is NonNullable<typeof x> => !!x && !x.error);
  const bad = probes.filter((x) => !x.ok || x.hops > 1);
  add(
    make("seo.redirects", "seo", 2, "http:// and www redirects", {
      status: probes.length === 0 ? "info" : bad.length === 0 ? "pass" : bad.some((x) => !x.ok) ? "critical" : "warning",
      found: probes.length === 0
        ? "Couldn't test the other versions of the address."
        : probes
            .map((x) => `${shortUrl(x.from, 40)} → ${x.ok ? (x.hops === 1 ? "redirects in one step" : `${plural(x.hops, "redirect")}`) : x.endsAt ? `ends at ${shortUrl(x.endsAt, 40)}` : "doesn't redirect"}`)
            .join("; ") + ".",
      why: "Every version of your address (http, https, www, no www) should lead to one HTTPS address in a single redirect, so links and rankings aren't split.",
      fix: ["Redirect http:// and the www (or non-www) version straight to your main HTTPS address with a 301.", "Avoid chains like http → https → www."],
      platforms: { shopify: "Domains → set your primary domain; Shopify redirects the others.", wix: "Wix redirects to your primary domain once it's connected." },
    }),
  );

  return out;
}
