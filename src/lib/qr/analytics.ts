/**
 * QR code generator events, sent to GA4 (gtag only exists when the visitor's
 * analytics choice allows it) and to the site's own analytics (a no-op after
 * an opt-out). Never the code's content, the image or its file name.
 */
import { track } from "@/lib/analytics/browser";

type Params = Record<string, string | number | boolean>;

export function qrEvent(name: string, params: Params) {
  if (typeof window === "undefined") return;
  window.gtag?.("event", name, params);
  track(name, { category: "qr_code_generator", props: params });
}

const SESSION_KEY = "hj_qr_events";
const sentThisPage = new Set<string>();

/** Sends an event at most once per key per browser session (e.g. once per style setting). */
export function qrEventOnce(key: string, name: string, params: Params) {
  if (typeof window === "undefined" || sentThisPage.has(key)) return;
  sentThisPage.add(key);
  try {
    const seen = new Set<string>(JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? "[]"));
    if (seen.has(key)) return;
    seen.add(key);
    sessionStorage.setItem(SESSION_KEY, JSON.stringify([...seen].slice(-200)));
  } catch {
    // Storage blocked: once per page view instead.
  }
  qrEvent(name, params);
}
