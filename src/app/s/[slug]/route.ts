import { NextRequest, NextResponse } from "next/server";
import { getShortLinkBySlug, incrementShortLinkClick } from "@/lib/shortLinks";
import { checkDestination } from "@/lib/shortlinks/rules";

const NOINDEX = { "X-Robots-Tag": "noindex, nofollow" };

function toShortener(request: NextRequest, slug: string, error: "not_found" | "blocked") {
  const url = new URL("/tools/link-shortener", request.url);
  url.searchParams.set("error", error);
  url.searchParams.set("slug", slug);
  return NextResponse.redirect(url, { headers: NOINDEX });
}

/**
 * /s/<name>: sends the visitor to the link's destination and counts the
 * click. Links that are inactive, expired, flagged as unsafe, or that point
 * at another short link (a loop or a chain) are never followed.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { slug } = await context.params;
  if (!slug) return NextResponse.redirect(new URL("/tools/link-shortener", request.url), { headers: NOINDEX });

  const link = await getShortLinkBySlug(slug);
  if (!link?.destination_url) return toShortener(request, slug, "not_found");

  let destination: URL;
  try {
    destination = new URL(link.destination_url);
  } catch {
    return toShortener(request, slug, "blocked");
  }
  // Links saved before the safety rules existed are checked again here.
  if (link.risk_status === "unsafe" || !checkDestination(destination).ok) {
    return toShortener(request, slug, "blocked");
  }

  incrementShortLinkClick(slug).catch((err) => console.warn("Error incrementing click count:", err));
  return NextResponse.redirect(destination, { status: 307, headers: NOINDEX });
}
