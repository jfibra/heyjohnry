import { NextRequest, NextResponse } from "next/server";
import { createShortLink, getShortLinkBySlug } from "@/lib/shortLinks";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";

/** Custom names: a–z, 0–9, "-" and "_", 2 to 50 characters (same rule as the form). */
const SLUG_MAX = 50;
const normalizeSlug = (value: string) => value.toLowerCase().trim().replace(/[^a-z0-9-_]/g, "");

/**
 * Click count for a short link: GET /api/shorten?slug=my-name. Only what the
 * redirect already reveals (the destination) plus the counter and creation
 * date are returned.
 */
export async function GET(request: NextRequest) {
  const limit = rateLimit(clientKey(request.headers, "shorten-stats"), 60, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many lookups. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds), "Cache-Control": "no-store" } }
    );
  }
  const slug = normalizeSlug(request.nextUrl.searchParams.get("slug") ?? "");
  if (slug.length < 2 || slug.length > SLUG_MAX) {
    return NextResponse.json({ error: "Enter the name after /s/ in your short link." }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  const link = await getShortLinkBySlug(slug);
  if (!link || link.active === false) {
    return NextResponse.json({ error: `No short link named '${slug}' was found.` }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(
    {
      slug: link.slug,
      clicks: link.click_count ?? 0,
      created_at: link.created_at,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const limit = rateLimit(clientKey(request.headers, "shorten"), 20, 10 * 60 * 1000);
  if (!limit.ok) {
    return NextResponse.json(
      { error: "Too many links created. Please wait a few minutes and try again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }
  try {
    const body = await request.json();
    const { url, customSlug } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { error: "A valid destination URL is required." },
        { status: 400 }
      );
    }

    if (customSlug !== undefined && typeof customSlug !== "string") {
      return NextResponse.json({ error: "The custom name must be text." }, { status: 400 });
    }
    if (customSlug && normalizeSlug(customSlug).length > SLUG_MAX) {
      return NextResponse.json(
        { error: `Custom names can be up to ${SLUG_MAX} characters.` },
        { status: 400 }
      );
    }

    // Generate random slug if customSlug is not provided
    let slug = customSlug
      ? normalizeSlug(customSlug)
      : Math.random().toString(36).substring(2, 8);

    if (!slug || slug.length < 2) {
      slug = Math.random().toString(36).substring(2, 8);
    }

    // Check if custom slug is already taken
    if (customSlug) {
      const existing = await getShortLinkBySlug(slug);
      if (existing) {
        return NextResponse.json(
          { error: `The custom name '${slug}' is already taken. Please try another.` },
          { status: 409 }
        );
      }
    }

    const shortLink = await createShortLink(slug, url);

    const origin =
      request.headers.get("origin") ||
      request.headers.get("host") ||
      "https://heyjohnry.com";

    const fullShortUrl = `${origin.startsWith("http") ? origin : `https://${origin}`}/s/${shortLink.slug}`;

    return NextResponse.json({
      success: true,
      shortLink: {
        ...shortLink,
        shortUrl: fullShortUrl,
      },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to shorten link.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
