import "server-only";
import { after, type NextRequest } from "next/server";
import { whatsappUrl } from "@/lib/contact";
import { sendWhatsAppClick, whatsAppClick } from "@/lib/analytics/whatsapp-click";

const HEADERS = {
  // Each click is counted: never cache the redirect.
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex",
};

function redirect(request: NextRequest): Response {
  const location = whatsappUrl(request.nextUrl.searchParams.get("text"));
  return new Response(null, { status: 302, headers: { Location: location, ...HEADERS } });
}

/**
 * /whatsapp (and /wa): a 302 to a WhatsApp chat with Johnry, opened with
 * "Hi Johnry, I found you on heyjohnry.com" or the link's own ?text= (up to
 * 500 characters). ?from=/page credits the click to that page. GA4's
 * whatsapp_click is sent after the redirect has gone out (after()), so it
 * never slows it down.
 */
export function handleWhatsApp(request: NextRequest): Response {
  const response = redirect(request);
  const click = whatsAppClick(request);
  if (click) after(() => sendWhatsAppClick(click));
  return response;
}

/** HEAD: the same redirect, never counted. */
export function handleWhatsAppHead(request: NextRequest): Response {
  return redirect(request);
}
