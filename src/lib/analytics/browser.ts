/**
 * Tiny bridge so site components can record events without importing the
 * tracker bundle. Calls are no-ops until the tracker has loaded (and when the
 * visitor has opted out).
 */
import type { EventOptions, Tracker } from "./tracker";

declare global {
  interface Window {
    __hjAnalytics?: Pick<Tracker, "event" | "ids">;
  }
}

export function track(name: string, opts?: EventOptions) {
  if (typeof window === "undefined") return;
  window.__hjAnalytics?.event(name, opts);
}

/** Anonymous visit ids, attached to contact form submissions when available. */
export function analyticsIds(): { visitorId: string; sessionId: string } | null {
  if (typeof window === "undefined") return null;
  return window.__hjAnalytics?.ids() ?? null;
}
