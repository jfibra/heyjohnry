import { after, NextResponse, type NextRequest } from "next/server";
import { CLICK_CHECK_TIMEOUT_MS } from "@/config/link-shortener";
import { GA_ID } from "@/lib/analytics/ga";
import { getPublicSettings } from "@/lib/content/public";
import { findShortLink, recordShortLinkClick, saveRiskCheck } from "@/lib/shortLinks";
import { clickInfo, clickSource, isAutomated } from "@/lib/shortlinks/clicks";
import { notFoundPage, redirectPage, unsafePage, type GaConfig } from "@/lib/shortlinks/pages";
import { planVisit, resolveVisit, type VisitPlan } from "@/lib/shortlinks/visit";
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

// Click-time Web Risk checks that couldn't complete, per server instance.
const failedChecks = new Map<string, number>();

async function gaConfig(): Promise<GaConfig | null> {
  if (!GA_ID) return null;
  const analytics = await getPublicSettings("analytics");
  return { id: GA_ID, mode: analytics.consent_mode, respectGpc: analytics.respect_gpc };
}

async function findLink(slugParam: string) {
  const slug = slugParam.toLowerCase();
  return SLUG_PATTERN.test(slug) ? findShortLink(slug) : null;
}

/**
 * /s/<name>. People get a 3-second redirect page that shows where the link
 * goes (with Go now and Cancel); the click is counted after the page is
 * sent. Link-preview fetchers and crawlers are redirected straight away, so
 * chat apps show the destination's preview, and aren't counted. Links that
 * Google Web Risk lists get a warning page instead; unknown, turned-off and
 * expired links get a "not found" page. The rules are in resolveVisit.
 */
export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const link = await findLink((await context.params).slug);
  const outcome = await resolveVisit(link, {
    now: new Date(),
    automated: isAutomated(request.headers.get("user-agent"), request.headers),
    checkWebRisk: (url) => checkWebRisk([url], { timeoutMs: CLICK_CHECK_TIMEOUT_MS }),
    saveCheck: async (status) => {
      if (!link) return;
      // A safe result is saved after the page is sent; an unsafe one before the warning.
      if (status === "safe") after(() => saveRiskCheck(link, "safe"));
      else await saveRiskCheck(link, "unsafe");
    },
    failedChecks,
  });

  switch (outcome.kind) {
    case "not-found":
      return html(notFoundPage(), 404);
    case "unsafe":
      return html(unsafePage({ slug: link!.slug, destination: outcome.destination }), 410);
    case "preview":
      return NextResponse.redirect(outcome.destination, { status: 307, headers: { "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex, nofollow" } });
    case "redirect-page": {
      const info = clickInfo(request);
      after(() => recordShortLinkClick(link!, info));
      return html(
        redirectPage({
          slug: link!.slug,
          destination: outcome.destination,
          source: clickSource(request.nextUrl.searchParams),
          ga: await gaConfig(),
        }),
        200,
      );
    }
  }
}

/** Status only: no click is counted and nothing is checked. */
export async function HEAD(_request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  const link = await findLink((await context.params).slug);
  const visit: VisitPlan = planVisit(link, new Date());
  const status = !link || visit.kind === "gone" ? 404 : visit.kind === "unsafe" ? 410 : 200;
  return new Response(null, { status, headers: PAGE_HEADERS });
}
