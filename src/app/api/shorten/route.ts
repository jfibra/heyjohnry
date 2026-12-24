import { NextRequest, NextResponse } from "next/server";
import {
  SaveFailedError,
  SlugTakenError,
  createShortLink,
  getShortLinkBySlug,
  slugExists,
} from "@/lib/shortLinks";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import { SLUG_MAX, SLUG_MIN, parseDestination, randomSlug, validateCustomSlug, withUtmSource } from "@/lib/shortlinks/rules";
import { vetDestination } from "@/lib/shortlinks/destination";
import { checkWebRisk } from "@/lib/shortlinks/web-risk";
import { checkAndEnforceDomainPolicy, checkDomainBlocklist } from "@/lib/shortlinks/domain-policy";
import { readGateCookieFromHeaders } from "@/lib/gate/cookie";
import { siteConfig } from "@/data/siteConfig";

const NO_STORE = { "Cache-Control": "no-store" };
const fail = (status: number, error: string, headers: Record<string, string> = {}) =>
  NextResponse.json({ error }, { status, headers: { ...NO_STORE, ...headers } });

/**
 * Click count for a short link: GET /api/shorten?slug=my-name. Only what the
 * redirect already reveals (the destination) plus the counter and creation
 * date are returned.
 */
export async function GET(request: NextRequest) {
  const limit = await rateLimit(clientKey(request.headers, "shorten-stats"), 60, 10 * 60 * 1000);
  if (!limit.ok) {
    return fail(429, "Too many lookups. Please wait a few minutes and try again.", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }
  const slug = (request.nextUrl.searchParams.get("slug") ?? "").trim().toLowerCase();
  if (slug.length < SLUG_MIN || slug.length > SLUG_MAX || !/^[a-z0-9_-]+$/.test(slug)) {
    return fail(400, "Enter the name after /s/ in your short link.");
  }
  const link = await getShortLinkBySlug(slug);
  if (!link) return fail(404, `No short link named '${slug}' was found.`);
  return NextResponse.json(
    { slug: link.slug, clicks: link.click_count ?? 0, created_at: link.created_at },
    { headers: NO_STORE }
  );
}

/**
 * Creates a short link: POST { url, customSlug? }.
 *
 * 400 bad input · 409 name taken or reserved · 422 destination not allowed
 * (private network, another shortener, this site's short links, too many
 * redirects, flagged by Google Web Risk) · 429 too many links · 503 not saved.
 */
export async function POST(request: NextRequest) {
  const limit = await rateLimit(clientKey(request.headers, "shorten"), 8, 10 * 60 * 1000);
  if (!limit.ok) {
    return fail(429, "Too many links created. Please wait a few minutes and try again.", {
      "Retry-After": String(limit.retryAfterSeconds),
    });
  }

  let body: { url?: unknown; customSlug?: unknown; addUtmSource?: unknown; source?: unknown };
  try {
    body = await request.json();
  } catch {
    return fail(400, "Send the link as JSON: { \"url\": \"https://…\" }.");
  }
  if (!body || typeof body !== "object") return fail(400, "Enter the URL you want to shorten.");

  const parsed = parseDestination(body.url);
  if (!parsed.ok) return fail(parsed.status, parsed.error);
  if (body.addUtmSource !== undefined && typeof body.addUtmSource !== "boolean") {
    return fail(400, "addUtmSource must be true or false.");
  }
  // Opt-in only. The destination is otherwise saved exactly as entered.
  const destination = body.addUtmSource === true ? withUtmSource(parsed.url) : parsed.url;

  // Custom name: validated as typed, never silently changed.
  let slug: string | null = null;
  if (body.customSlug !== undefined && body.customSlug !== null && body.customSlug !== "") {
    const custom = validateCustomSlug(body.customSlug);
    if (!custom.ok) return fail(custom.status, custom.error);
    if (await slugExists(custom.slug)) {
      return fail(409, `The custom name '${custom.slug}' is already taken. Please try another.`);
    }
    slug = custom.slug;
  }

  // Blocklist check BEFORE any network request so blocked domains can't hide behind a redirect
  const preBlock = await checkDomainBlocklist([destination]);
  if (!preBlock.ok) return fail(preBlock.status, preBlock.error);

  const vetted = await vetDestination(destination);
  if (!vetted.ok) return fail(vetted.status, vetted.error);

  // Enforce blocklist + per-domain 24h cap across initial URL, every intermediate hop, and final destination
  const policyCheck = await checkAndEnforceDomainPolicy(vetted.hops);
  if (!policyCheck.ok) return fail(policyCheck.status, policyCheck.error);

  const risk = await checkWebRisk([vetted.url.href, vetted.finalUrl.href]);
  if (risk.status === "unsafe") return fail(422, "This link was flagged as unsafe by Google Web Risk.");

  const gateCookie = readGateCookieFromHeaders(request.headers);
  const source: "link" | "qr" | "bulk" =
    body.source === "qr" || body.source === "bulk" ? body.source : "link";

  // A random name is retried if it happens to be taken.
  let link;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      link = await createShortLink({
        slug: slug ?? randomSlug(),
        destinationUrl: vetted.url.href,
        riskStatus: risk.status,
        creatorLeadId: gateCookie?.leadId ?? null,
        creatorEmail: gateCookie?.email ?? null,
        source,
      });
      break;
    } catch (err) {
      if (err instanceof SlugTakenError) {
        if (slug) return fail(409, `The custom name '${slug}' is already taken. Please try another.`);
        continue;
      }
      if (err instanceof SaveFailedError) return fail(503, "The link couldn't be saved. Please try again in a minute.");
      throw err;
    }
  }
  if (!link) return fail(503, "The link couldn't be saved. Please try again in a minute.");

  const site = siteConfig.url.replace(/\/$/, "");
  return NextResponse.json(
    {
      slug: link.slug,
      short_url: `${site}/s/${link.slug}`,
      destination_url: link.destination_url,
      created_at: link.created_at,
      stats_url: link.stats_key ? `${site}/s/${link.slug}/stats?key=${link.stats_key}` : null,
    },
    { status: 201, headers: NO_STORE }
  );
}
