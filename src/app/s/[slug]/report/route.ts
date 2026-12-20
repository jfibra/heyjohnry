import { NextResponse, type NextRequest } from "next/server";
import { REPORT_REASONS, type ReportReason } from "@/config/link-shortener";
import { findShortLink, reportShortLink, SaveFailedError, type ShortLink } from "@/lib/shortLinks";
import { describeHost, notFoundPage, reportPage } from "@/lib/shortlinks/pages";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";

const PAGE_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

/** Links that can be reported: live ones, and unsafe ones still showing a warning. */
async function reportable(slugParam: string): Promise<ShortLink | null> {
  const slug = slugParam.toLowerCase();
  if (!/^[a-z0-9_-]{1,64}$/.test(slug)) return null;
  const link = await findShortLink(slug);
  if (!link) return null;
  return link.active || link.risk_status === "unsafe" ? link : null;
}

function host(link: ShortLink): string | null {
  try {
    return describeHost(new URL(link.destination_url)).unicode;
  } catch {
    return null;
  }
}

/** HTML for the form; JSON `{ error }` for clients that ask for JSON. */
function refuse(request: NextRequest, link: ShortLink, status: number, error: string) {
  if (request.headers.get("accept")?.includes("application/json")) {
    return NextResponse.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
  }
  return new Response(reportPage({ slug: link.slug, host: host(link), state: { kind: "form", error } }), {
    status,
    headers: PAGE_HEADERS,
  });
}

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const link = await reportable((await context.params).slug);
  if (!link) return new Response(notFoundPage(), { status: 404, headers: PAGE_HEADERS });
  const sent = request.nextUrl.searchParams.get("sent") === "1";
  return new Response(reportPage({ slug: link.slug, host: host(link), state: sent ? { kind: "sent" } : { kind: "form" } }), {
    status: 200,
    headers: PAGE_HEADERS,
  });
}

/**
 * A report from the form. Anonymous: only the reason and the date are
 * stored. The REPORT_THRESHOLD-th report turns the link off pending review.
 */
export async function POST(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const link = await reportable((await context.params).slug);
  if (!link) {
    if (request.headers.get("accept")?.includes("application/json")) {
      return NextResponse.json({ error: "No active short link has that name." }, { status: 404 });
    }
    return new Response(notFoundPage(), { status: 404, headers: PAGE_HEADERS });
  }

  // Only from this site's own form: another site can't make its visitors
  // send reports (each report counts towards turning a link off).
  const fetchSite = request.headers.get("sec-fetch-site");
  const origin = request.headers.get("origin");
  let crossSite = Boolean(fetchSite && fetchSite !== "same-origin");
  try {
    if (origin && new URL(origin).host !== request.nextUrl.host) crossSite = true;
  } catch {
    crossSite = true;
  }
  if (crossSite) return refuse(request, link, 403, "Reports can only be sent from this page.");

  let reason: string | null = null;
  try {
    const form = await request.formData();
    const value = form.get("reason");
    reason = typeof value === "string" ? value : null;
  } catch {
    return refuse(request, link, 400, "Send the report from the form on this page.");
  }
  if (!reason || !Object.hasOwn(REPORT_REASONS, reason)) {
    return refuse(request, link, 400, "Choose what's wrong with the link.");
  }

  const overall = await rateLimit(clientKey(request.headers, "link-report"), 10, 60 * 60 * 1000);
  if (!overall.ok) return refuse(request, link, 429, "Too many reports from your connection. Please try again later.");
  const once = await rateLimit(clientKey(request.headers, `link-report:${link.id}`), 1, 24 * 60 * 60 * 1000);
  if (!once.ok) return refuse(request, link, 409, "You've already reported this link. Thank you.");

  try {
    await reportShortLink(link, reason as ReportReason);
  } catch (err) {
    if (err instanceof SaveFailedError) return refuse(request, link, 503, "Reports can't be saved right now. Please try again later.");
    throw err;
  }
  return NextResponse.redirect(new URL(`/s/${encodeURIComponent(link.slug)}/report?sent=1`, request.url), 303);
}
