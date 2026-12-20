import { after, NextResponse, type NextRequest } from "next/server";
import { GA_ID } from "@/lib/analytics/ga";
import { getPublicSettings } from "@/lib/content/public";
import { findShortLink, recordShortLinkClick, saveRiskCheck } from "@/lib/shortLinks";
import { clickInfo, clickSource, isAutomated } from "@/lib/shortlinks/clicks";
import { notFoundPage, redirectPage, unsafePage, type GaConfig } from "@/lib/shortlinks/pages";
import { planVisit, type VisitPlan } from "@/lib/shortlinks/visit";
import { checkWebRisk } from "@/lib/shortlinks/web-risk";

// Slugs are 2-50 characters today; older links may be a little different.
const SLUG_PATTERN = /^[a-z0-9_-]{1,64}$/;

const PAGE_HEADERS = {
  "Content-Type": "text/html; charset=utf-8",
  // Every view counts a click: never cache it anywhere.
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
};

const html = (body: string, status: number) => new Response(body, { status, headers: PAGE_HEADERS });

// Click-time Web Risk checks that couldn't complete (no key, timeout, API
// error) are retried after a while rather than on every click.
const RETRY_FAILED_CHECK_MS = 10 * 60 * 1000;
const failedChecks = new Map<string, number>();

async function gaConfig(): Promise<GaConfig | null> {
  if (!GA_ID) return null;
  const analytics = await getPublicSettings("analytics");
  return { id: GA_ID, mode: analytics.consent_mode, respectGpc: analytics.respect_gpc };
}

async function plan(slugParam: string) {
  const slug = slugParam.toLowerCase();
  if (!SLUG_PATTERN.test(slug)) return { link: null, plan: { kind: "gone" } as VisitPlan };
  const link = await findShortLink(slug);
  return { link, plan: planVisit(link, new Date()) };
}

/**
 * /s/<name>. People get a 3-second redirect page that shows where the link
 * goes (with Go now and Cancel); the click is counted after the page is
 * sent. Link-preview fetchers and crawlers are redirected straight away, so
 * chat apps show the destination's preview, and aren't counted. Links that
 * Google Web Risk lists get a warning page instead; unknown, turned-off and
 * expired links get a "not found" page.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { link, plan: visit } = await plan((await context.params).slug);
  if (!link || visit.kind === "gone") return html(notFoundPage(), 404);
  if (visit.kind === "unsafe") return html(unsafePage({ slug: link.slug, destination: visit.destination }), 410);

  if (isAutomated(request.headers.get("user-agent"), request.headers)) {
    return NextResponse.redirect(visit.destination, { status: 307, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } });
  }

  // Re-check the destination with Google Web Risk once its last check is a day old.
  if (visit.recheck && Date.now() - (failedChecks.get(link.id) ?? 0) > RETRY_FAILED_CHECK_MS) {
    const result = await checkWebRisk([visit.destination.href], { timeoutMs: 1500 });
    if (result.status === "unsafe") {
      await saveRiskCheck(link, "unsafe");
      return html(unsafePage({ slug: link.slug, destination: visit.destination.href }), 410);
    }
    if (result.status === "safe") {
      failedChecks.delete(link.id);
      after(() => saveRiskCheck(link, "safe"));
    } else {
      if (failedChecks.size > 5000) failedChecks.clear();
      failedChecks.set(link.id, Date.now());
    }
  }

  const info = clickInfo(request);
  after(() => recordShortLinkClick(link, info));

  return html(
    redirectPage({
      slug: link.slug,
      destination: visit.destination,
      source: clickSource(request.nextUrl.searchParams),
      ga: await gaConfig(),
    }),
    200,
  );
}

/** Status only: no click is counted and nothing is checked. */
export async function HEAD(_request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const { link, plan: visit } = await plan((await context.params).slug);
  const status = !link || visit.kind === "gone" ? 404 : visit.kind === "unsafe" ? 410 : 200;
  return new Response(null, { status, headers: PAGE_HEADERS });
}
