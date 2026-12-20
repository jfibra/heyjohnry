import type { AuditFacts } from "../facts.ts";
import type { LinkFact, PageFacts } from "../parse.ts";
import type { Check } from "../types.ts";
import { list, make } from "./shared.ts";

/** Script addresses and code, to look for analytics tags and chat widgets. */
export interface ScriptCorpus {
  srcs: string[];
  code: string;
}

const ANALYTICS: [string, RegExp][] = [
  ["Google Analytics 4", /googletagmanager\.com\/gtag\/js\?id=G-|["'`]G-[A-Z0-9]{6,12}["'`]|gtag\(\s*["']config["']\s*,\s*["']G-/],
  ["Google Tag Manager", /googletagmanager\.com\/gtm\.js|["'`]GTM-[A-Z0-9]{4,10}["'`]/],
  ["Universal Analytics (retired)", /google-analytics\.com\/analytics\.js|["'`]UA-\d{4,10}-\d{1,4}["'`]/],
  ["Google Ads tag", /["'`]AW-\d{6,12}["'`]/],
  ["Meta Pixel", /connect\.facebook\.net\/[\w_]+\/fbevents\.js|fbq\(\s*["']init["']/],
  ["TikTok Pixel", /analytics\.tiktok\.com/],
  ["LinkedIn Insight Tag", /snap\.licdn\.com|_linkedin_partner_id/],
  ["Microsoft Clarity", /clarity\.ms\/tag/],
  ["Microsoft Advertising UET", /bat\.bing\.com\/bat\.js/],
  ["Hotjar", /static\.hotjar\.com|hotjar\.com\/c\/hotjar-/],
  ["Plausible", /plausible\.io\/js/],
  ["Fathom", /cdn\.usefathom\.com/],
  ["Simple Analytics", /simpleanalyticscdn\.com/],
  ["Matomo", /matomo\.js|piwik\.js|_paq\.push/],
  ["Umami", /umami\.is\/script\.js|cloud\.umami\.is/],
  ["Cloudflare Web Analytics", /static\.cloudflareinsights\.com\/beacon/],
  ["Vercel Web Analytics", /\/_vercel\/insights\/script\.js|va\.vercel-scripts\.com/],
  ["Jetpack Stats", /stats\.wp\.com\/e-/],
];

export function detectAnalytics(corpus: ScriptCorpus): string[] {
  const haystack = `${corpus.srcs.join("\n")}\n${corpus.code}`;
  const found = ANALYTICS.filter(([, re]) => re.test(haystack)).map(([name]) => name);
  // GA4 through GTM still counts as GA4 only when we can see a G- id.
  return found;
}

const CHAT_LINKS: [string, RegExp][] = [
  ["WhatsApp", /^https?:\/\/(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|(www\.)?whatsapp\.com\/send)/i],
  ["Messenger", /^https?:\/\/(m\.me|(www\.)?messenger\.com)\//i],
  ["Viber", /^(viber:|https?:\/\/(invite\.viber\.com|viber\.me|vb\.me))/i],
  ["Telegram", /^https?:\/\/(t\.me|telegram\.me)\//i],
  ["LINE", /^https?:\/\/(line\.me|lin\.ee)\//i],
];

const CHAT_WIDGETS: [string, RegExp][] = [
  ["Messenger chat plugin", /xfbml\.customerchat|fb-customerchat/],
  ["Tawk.to", /embed\.tawk\.to/],
  ["Crisp", /client\.crisp\.chat/],
  ["Tidio", /code\.tidio\.co/],
  ["Intercom", /widget\.intercom\.io|js\.intercomcdn\.com/],
  ["LiveChat", /cdn\.livechatinc\.com/],
  ["Zendesk chat", /static\.zdassets\.com|zopim/],
  ["HubSpot chat", /js\.usemessages\.com|js\.hs-scripts\.com/],
  ["Drift", /js\.driftt\.com/],
  ["Freshchat", /wchat\.freshchat\.com|fw-cdn\.com/],
  ["WhatsApp widget", /wati\.io|elfsight.*whatsapp|getbutton\.io/],
];

export function detectChat(page: Pick<PageFacts, "links" | "schemeLinks">, corpus: ScriptCorpus): string[] {
  const names = new Set<string>();
  for (const href of [...page.links.map((l) => l.href), ...page.schemeLinks]) for (const [name, re] of CHAT_LINKS) if (re.test(href)) names.add(name);
  if (page.schemeLinks.some((h) => /^whatsapp:/i.test(h))) names.add("WhatsApp");
  if (page.schemeLinks.some((h) => /^fb-messenger:/i.test(h))) names.add("Messenger");
  // Links through the site's own redirect, such as /whatsapp or /messenger.
  for (const l of page.links) {
    if (!l.internal) continue;
    const path = l.href.replace(/^https?:\/\/[^/]+/, "").toLowerCase();
    const text = l.text.toLowerCase();
    if (/(^|\/)(whatsapp|wa)(\/|\?|$)/.test(path) || /whatsapp/.test(text)) names.add("WhatsApp");
    if (/(^|\/)messenger(\/|\?|$)/.test(path) || /\bmessenger\b/.test(text)) names.add("Messenger");
    if (/(^|\/)viber(\/|\?|$)/.test(path) || /\bviber\b/.test(text)) names.add("Viber");
  }
  const haystack = `${corpus.srcs.join("\n")}\n${corpus.code}`;
  for (const [name, re] of CHAT_WIDGETS) if (re.test(haystack)) names.add(name);
  return [...names];
}

const SOCIAL: [string, RegExp][] = [
  ["Facebook", /^https?:\/\/(www\.|m\.|web\.)?facebook\.com\/(?!sharer|share|dialog|plugins|tr\b|login|privacy|policies|help)[\w.-]+/i],
  ["Instagram", /^https?:\/\/(www\.)?instagram\.com\/(?!p\/|explore|accounts)[\w.]+/i],
  ["LinkedIn", /^https?:\/\/([a-z]{2,3}\.)?linkedin\.com\/(in|company|school)\/[\w%-]+/i],
  ["X (Twitter)", /^https?:\/\/(www\.)?(x|twitter)\.com\/(?!intent|share|home|i\/)\w+/i],
  ["TikTok", /^https?:\/\/(www\.)?tiktok\.com\/@[\w.]+/i],
  ["YouTube", /^https?:\/\/(www\.)?youtube\.com\/(@|channel\/|c\/|user\/)[\w-]+/i],
  ["Pinterest", /^https?:\/\/(www\.)?pinterest\.[a-z.]+\/(?!pin\/create)[\w-]+/i],
  ["GitHub", /^https?:\/\/(www\.)?github\.com\/[\w-]+\/?$/i],
  ["Threads", /^https?:\/\/(www\.)?threads\.(net|com)\/@[\w.]+/i],
];

export function socialProfiles(links: LinkFact[]): string[] {
  const names = new Set<string>();
  for (const l of links) for (const [name, re] of SOCIAL) if (re.test(l.href)) names.add(name);
  return [...names];
}

const pathOf = (href: string) => href.replace(/^https?:\/\/[^/]+/, "").toLowerCase();

export function findContactLink(links: LinkFact[], pageUrl: string): string | null {
  if (/contact|get-in-touch|kontak/i.test(pathOf(pageUrl))) return pageUrl;
  const hit = links.find((l) => l.internal && (/\/(contact|contact-us|get-in-touch|kontak|reach-us)(\/|\?|#|$)/i.test(pathOf(l.href)) || /^contact( us)?$/i.test(l.text.trim())));
  return hit?.href ?? null;
}

export function findPrivacyLink(links: LinkFact[]): string | null {
  const hit = links.find((l) => /privacy|data-protection|datenschutz/i.test(pathOf(l.href)) || /privacy/i.test(l.text));
  return hit?.href ?? null;
}

const MAPS = /(google\.[a-z.]+\/maps|maps\.google\.|goo\.gl\/maps|maps\.app\.goo\.gl|g\.page\/|waze\.com\/(ul|live-map)|openstreetmap\.org|apple\.com\/maps|maps\.apple\.com)/i;

export function findMaps(page: Pick<PageFacts, "iframes" | "links">): "embed" | "link" | null {
  if (page.iframes.some((src) => MAPS.test(src))) return "embed";
  if (page.links.some((l) => MAPS.test(l.href))) return "link";
  return null;
}

const REVIEW_HEADING = /testimonial|review|\bwhat\b.{0,40}\b(say|says|saying)\b|kind words|client stories|feedback|recommendation|sabi nila/i;
const REVIEW_WIDGETS = /elfsight|trustindex|trustpilot|birdeye|reviews\.io|embedsocial|widget\.reviews|grwapi|featurable|judge\.me|stamped\.io|yotpo|loox/i;
const REVIEW_TYPES = new Set(["Review", "AggregateRating", "UserReview", "EmployerAggregateRating"]);

export function findTestimonials(page: PageFacts, corpus: ScriptCorpus): string | null {
  const heading = page.headings.find((h) => REVIEW_HEADING.test(h.text));
  if (heading) return `a “${heading.text.slice(0, 60)}” section`;
  if (page.jsonLd.some((x) => x.types.some((t) => REVIEW_TYPES.has(t)))) return "review structured data";
  const widget = REVIEW_WIDGETS.exec(corpus.srcs.join(" "));
  if (widget) return `a ${widget[0]} reviews widget`;
  if (page.reviewMarkers.length) return `testimonial or review blocks (${page.reviewMarkers[0]})`;
  return null;
}

const LOCAL_TYPES = /LocalBusiness|Store|Restaurant|Dentist|Physician|MedicalClinic|Hospital|Hotel|LodgingBusiness|RealEstateAgent|LegalService|Attorney|AutoRepair|AutoDealer|BeautySalon|HairSalon|DaySpa|HealthClub|Bakery|CafeOrCoffeeShop|FoodEstablishment|ProfessionalService|HomeAndConstructionBusiness|Electrician|Plumber|HVACBusiness|AccountingService|FinancialService|InsuranceAgency|TravelAgency|ChildCare|EducationalOrganization|School|Pharmacy|VeterinaryCare|ShoppingCenter|AutomotiveBusiness|EntertainmentBusiness|SportsActivityLocation|EmergencyService|GovernmentOffice|EmploymentAgency|RecyclingCenter|SelfStorage|TouristInformationCenter|MovingCompany|Locksmith|RoofingContractor|GeneralContractor|HousePainter/;

export function findAddress(page: PageFacts): string | null {
  const local = page.jsonLd.flatMap((x) => x.types).find((t) => LOCAL_TYPES.test(t));
  if (local) return `${local} structured data`;
  if (page.jsonLd.some((x) => x.hasAddress)) return "an address in the structured data";
  if (page.hasAddressElement) return "an <address> on the page";
  return null;
}

/** The latest year written after ©, (c) or "Copyright". */
export function copyrightYear(text: string): number | null {
  const re = /(?:©|\(c\)|copyright)\s*(?:[^\d\n]{0,20})?((?:19|20)\d{2})(?:\s*[-–—]\s*((?:19|20)\d{2}))?/gi;
  let best: number | null = null;
  for (const m of text.matchAll(re)) {
    const year = Number(m[2] ?? m[1]);
    if (!best || year > best) best = year;
  }
  return best;
}

export function trustChecks(f: AuditFacts, corpus: ScriptCorpus): Check[] {
  const p = f.page;
  const out: Check[] = [];

  out.push(
    make("trust.phone", "trust", 2, "Clickable phone number", {
      status: p.telLinks.length ? "pass" : "warning",
      found: p.telLinks.length ? `Found ${p.telLinks[0].replace(/^tel:/i, "")}${p.telLinks.length > 1 ? ` and ${p.telLinks.length - 1} more` : ""}.` : "No tel: link on the page.",
      why: "Most visitors from the Philippines browse on phones; one tap to call turns them into leads.",
      fix: ['Link your number so phones can dial it: <a href="tel:+639171234567">0917 123 4567</a>.'],
    }),
  );

  const email = p.mailtoLinks.length > 0;
  const form = p.forms.hasEmailOrMessage;
  out.push(
    make("trust.email_or_form", "trust", 2, "Email link or contact form", {
      status: email || form ? "pass" : "warning",
      found:
        email || form
          ? `Found ${[email ? `an email link (${p.mailtoLinks[0].replace(/^mailto:/i, "").split("?")[0]})` : "", form ? "a contact form" : ""].filter(Boolean).join(" and ")}.`
          : "No email link or contact form on this page.",
      why: "Some people won't call; a form or email link catches them instead.",
      fix: ["Add a short contact form (name, email or phone, message) or a mailto: link with your business email."],
      platforms: { wordpress: "Use WPForms, Fluent Forms or Contact Form 7.", shopify: "Use the built-in Contact page template.", wix: "Add → Contact & Forms." },
    }),
  );

  const contact = findContactLink(p.links, f.finalUrl);
  out.push(
    make("trust.contact_page", "trust", 2, "Link to a contact page", {
      status: contact ? "pass" : "warning",
      found: contact ? (contact === f.finalUrl ? "This is the contact page." : `Links to ${contact.replace(/^https?:\/\/[^/]+/, "") || "/"}.`) : "No link to a contact page.",
      why: "Visitors look for “Contact” in the menu or footer when they're ready to buy.",
      fix: ["Add a Contact page with your phone, email, address and hours, and link it in the menu and footer."],
    }),
  );

  const address = findAddress(p);
  out.push(
    make("trust.address", "trust", 2, "Business address or LocalBusiness schema", {
      status: address ? "pass" : "warning",
      found: address ? `Found ${address}.` : "No address or LocalBusiness structured data.",
      why: "An address builds trust and helps you show up in local searches and Google Maps.",
      fix: ["Show your address (or service area) in the footer or contact page.", "Add LocalBusiness JSON-LD with the same name, address and phone as your Google Business Profile."],
    }),
  );

  const maps = findMaps(p);
  out.push(
    make("trust.maps", "trust", 1, "Google Maps embed or link", {
      status: maps ? "pass" : "warning",
      found: maps === "embed" ? "A map is embedded." : maps === "link" ? "Links to a map." : "No map embed or map link.",
      why: "If customers visit you, a map link gets them there with one tap.",
      fix: ["Link to your Google Business Profile or embed its map on the contact page (skip this if you only work online)."],
    }),
  );

  out.push(
    make("trust.chat", "trust", 2, "Chat link (Messenger, WhatsApp or Viber)", {
      status: f.chat.length ? "pass" : "warning",
      found: f.chat.length ? `Found ${list(f.chat)}.` : "No Messenger, WhatsApp or Viber link.",
      why: "In the Philippines many customers prefer to message rather than call or email.",
      fix: ["Add a Messenger (m.me/yourpage), WhatsApp (wa.me/63…) or Viber link next to your phone number."],
    }),
  );

  out.push(
    make("trust.analytics", "trust", 2, "Analytics", {
      status: f.analytics.length === 0 ? "warning" : f.analytics.length === 1 && f.analytics[0].startsWith("Universal") ? "warning" : "pass",
      found: f.analytics.length ? `Found ${list(f.analytics)}.` : "No analytics tag found (GA4, Tag Manager, Meta Pixel or similar).",
      why: "Without analytics you can't tell which pages and ads bring customers.",
      fix: ["Install Google Analytics 4 (free) directly or through Google Tag Manager, and mark form sends and calls as key events."],
      platforms: { wordpress: "Use Google's Site Kit plugin.", shopify: "Install the Google & YouTube app.", wix: "Marketing Integrations → Google Analytics." },
    }),
  );

  const privacy = findPrivacyLink(p.links);
  out.push(
    make("trust.privacy", "trust", 2, "Link to a privacy policy", {
      status: privacy ? "pass" : "warning",
      found: privacy ? `Links to ${privacy.replace(/^https?:\/\/[^/]+/, "") || privacy}.` : "No link to a privacy policy.",
      why: "The Data Privacy Act of 2012 requires telling people how you use their data, and visitors look for it before sending details.",
      fix: ["Publish a privacy policy that says what you collect, why and how to contact you, and link it in the footer."],
    }),
  );

  const social = socialProfiles(p.links);
  out.push(
    make("trust.social", "trust", 1, "Links to social profiles", {
      status: social.length ? "pass" : "warning",
      found: social.length ? `Found ${list(social)}.` : "No links to Facebook, Instagram, LinkedIn or other profiles.",
      why: "Active social profiles show visitors there's a real, current business behind the site.",
      fix: ["Link your main profiles (Facebook page, Instagram, LinkedIn) in the footer."],
    }),
  );

  const reviews = findTestimonials(p, corpus);
  out.push(
    make("trust.testimonials", "trust", 2, "Testimonials or reviews", {
      status: reviews ? "pass" : "warning",
      found: reviews ? `Found ${reviews}.` : "No testimonials or reviews on the page.",
      why: "Real customer words are often what convinces a visitor to get in touch.",
      fix: ["Add 3–5 short testimonials from real customers with their name and photo (with their permission), or embed your Google reviews."],
    }),
  );

  const year = copyrightYear(p.bodyText);
  const current = f.now.getFullYear();
  out.push(
    make("trust.copyright", "trust", 1, "Copyright year", {
      status: year === null ? "info" : year >= current ? "pass" : "warning",
      found: year === null ? "No copyright line found." : `© ${year}${year < current ? ` (it's ${current} now)` : ""}.`,
      why: "An old year makes the site look abandoned.",
      fix: ["Update the year in the footer, or make it update itself (most themes have a {year} setting)."],
    }),
  );
  return out;
}
