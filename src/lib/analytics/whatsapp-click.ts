import "server-only";
import type { NextRequest } from "next/server";
import { GA_ID } from "./ga";
import { CONSENT_KEY, STUDIO_EXCLUDE_KEY } from "./consent";
import {
  gaClientId,
  gaSessionId,
  measurementBody,
  measurementUrl,
  newClientId,
  parseCookies,
  serverMayTrack,
  sessionCookieName,
  userLocation,
} from "./measurement-protocol";
import { getPublicSettings } from "@/lib/content/public";
import { sourcePage, WHATSAPP } from "@/lib/contact";
import { deviceType, isAutomated } from "@/lib/shortlinks/clicks";

/** What the whatsapp_click event needs from the request, read before the redirect is sent. */
export interface WhatsAppClick {
  source: string;
  origin: string;
  cookies: Map<string, string>;
  gpc: string | null;
  dnt: string | null;
  device: { category?: string; language?: string };
  location: ReturnType<typeof userLocation>;
}

/** The page the click came from: ?from=, else this site's page in Referer, else "direct". */
export function clickSource(request: NextRequest): string {
  const from = sourcePage(request.nextUrl.searchParams.get("from"));
  if (from !== "direct") return from;
  const referer = request.headers.get("referer");
  if (!referer) return "direct";
  try {
    const url = new URL(referer);
    return url.host === request.nextUrl.host ? sourcePage(url.pathname) : "direct";
  } catch {
    return "direct";
  }
}

/** null for link-preview fetchers, crawlers and speculative loads: they aren't clicks. */
export function whatsAppClick(request: NextRequest): WhatsAppClick | null {
  const ua = request.headers.get("user-agent");
  if (isAutomated(ua, request.headers)) return null;
  const category = deviceType(ua);
  const language = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?/.exec(request.headers.get("accept-language") ?? "")?.[0];
  return {
    source: clickSource(request),
    origin: request.nextUrl.origin,
    cookies: parseCookies(request.headers.get("cookie")),
    gpc: request.headers.get("sec-gpc"),
    dnt: request.headers.get("dnt"),
    device: { ...(category !== "other" ? { category } : {}), ...(language ? { language: language.toLowerCase() } : {}) },
    location: userLocation({
      country: request.headers.get("x-vercel-ip-country"),
      region: request.headers.get("x-vercel-ip-country-region"),
      city: request.headers.get("x-vercel-ip-city"),
    }),
  };
}

/**
 * Sends GA4 the whatsapp_click event (Measurement Protocol), after the
 * redirect has gone out. Only on the production deployment, only with
 * GA4_API_SECRET set (GA4 Admin → Data streams → the heyjohnry.com stream →
 * Measurement Protocol API secrets), and only when the visitor's analytics
 * choice and the site's consent settings would let gtag.js send it.
 */
export async function sendWhatsAppClick(click: WhatsAppClick): Promise<void> {
  const secret = process.env.GA4_API_SECRET?.trim();
  if (!GA_ID || !secret || process.env.VERCEL_ENV !== "production") return;

  const analytics = await getPublicSettings("analytics");
  const allowed = serverMayTrack({
    mode: analytics.consent_mode,
    respectGpc: analytics.respect_gpc,
    consent: click.cookies.get(CONSENT_KEY),
    studioExcluded: click.cookies.get(STUDIO_EXCLUDE_KEY),
    gpc: click.gpc,
    dnt: click.dnt,
  });
  if (!allowed) return;

  const body = measurementBody({
    clientId: gaClientId(click.cookies.get("_ga")) ?? newClientId(),
    sessionId: gaSessionId(click.cookies.get(sessionCookieName(GA_ID))),
    name: "whatsapp_click",
    params: {
      source_page: click.source,
      page_location: `${click.origin}${click.source === "direct" ? WHATSAPP.path : click.source}`,
      link_url: `https://wa.me/${WHATSAPP.waId}`,
    },
    location: click.location,
    device: click.device,
  });

  try {
    await fetch(measurementUrl(GA_ID, secret), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Analytics is best effort: the visitor is already on their way to WhatsApp.
  }
}
