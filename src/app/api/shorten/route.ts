import { NextRequest, NextResponse } from "next/server";
import { createShortLink, getShortLinkBySlug } from "@/lib/shortLinks";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";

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

    // Generate random slug if customSlug is not provided
    let slug = customSlug
      ? customSlug.toLowerCase().trim().replace(/[^a-z0-9-_]/g, "")
      : Math.random().toString(36).substring(2, 8);

    if (!slug || slug.length < 2) {
      slug = Math.random().toString(36).substring(2, 8);
    }

    // Check if custom slug is already taken
    if (customSlug) {
      const existing = await getShortLinkBySlug(slug);
      if (existing) {
        return NextResponse.json(
          { error: `The custom slug '${slug}' is already in use. Please try another.` },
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
