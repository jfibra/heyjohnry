import { NextRequest, NextResponse } from "next/server";
import { getShortLinkBySlug, incrementShortLinkClick } from "@/lib/shortLinks";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;

  if (!slug) {
    return NextResponse.redirect(new URL("/tools/link-shortener", request.url));
  }

  const link = await getShortLinkBySlug(slug);

  if (!link || !link.destination_url) {
    return NextResponse.redirect(
      new URL(`/tools/link-shortener?error=not_found&slug=${slug}`, request.url)
    );
  }

  // Increment click count asynchronously
  incrementShortLinkClick(slug).catch((err) =>
    console.warn("Error incrementing click count:", err)
  );

  return NextResponse.redirect(new URL(link.destination_url), { status: 307 });
}
