"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import {
  CONSENT_EVENT,
  mayTrack,
  needsNotice,
  writeConsent,
  type ConsentMode,
} from "@/lib/analytics/consent";
import type { Tracker } from "@/lib/analytics/tracker";
import { VercelAnalytics } from "./VercelAnalytics";

interface Props {
  enabled: boolean;
  consentMode: ConsentMode;
  respectGpc: boolean;
}

type Vital = { name: string; value: number; rating?: string };

function subscribeConsent(onChange: () => void) {
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

// Web vitals can fire before the tracker has loaded; keep them until it does.
const pendingVitals: Vital[] = [];

function whenIdle(fn: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(fn, { timeout: 4000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 1500);
  return () => clearTimeout(id);
}

/**
 * Mounts the first-party analytics tracker and Vercel Web Analytics on public
 * pages (never in Studio) and shows the consent notice configured in
 * Studio → Settings → Analytics.
 */
export function AnalyticsTracker({ enabled, consentMode, respectGpc }: Props) {
  const pathname = usePathname();
  const trackerRef = useRef<Tracker | null>(null);
  const opts = { enabled, mode: consentMode, respectGpc };
  const allowed = useSyncExternalStore(subscribeConsent, () => mayTrack(opts), () => false);
  const showNotice = useSyncExternalStore(subscribeConsent, () => needsNotice(opts), () => false);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    const cancelIdle = whenIdle(() => {
      import("@/lib/analytics/tracker").then(({ getTracker }) => {
        if (cancelled) return;
        const tracker = getTracker();
        trackerRef.current = tracker;
        window.__hjAnalytics = tracker;
        tracker.start();
        tracker.pageview(window.location.pathname);
        pendingVitals.splice(0).forEach((metric) => tracker.vital(metric));
      });
    });
    return () => {
      cancelled = true;
      cancelIdle();
      if (trackerRef.current) {
        import("@/lib/analytics/tracker").then(({ stopTracker }) => stopTracker());
        trackerRef.current = null;
        delete window.__hjAnalytics;
      }
    };
  }, [allowed]);

  useEffect(() => {
    trackerRef.current?.pageview(pathname);
  }, [pathname]);

  useReportWebVitals((metric) => {
    if (!["LCP", "INP", "CLS", "FCP", "TTFB"].includes(metric.name)) return;
    const vital = { name: metric.name, value: metric.value, rating: metric.rating };
    if (trackerRef.current) trackerRef.current.vital(vital);
    else if (pendingVitals.length < 10) pendingVitals.push(vital);
  });

  const optIn = consentMode === "opt_in";
  // One stable tree whether or not the notice shows: if <VercelAnalytics> moved
  // when the notice closed, React would remount it and record the page twice.
  return (
    <>
      {enabled && <VercelAnalytics consentMode={consentMode} respectGpc={respectGpc} />}
      {showNotice && (
        <div
          role="region"
          aria-label="Analytics notice"
          className="fixed inset-x-3 bottom-3 z-[60] sm:left-5 sm:right-auto sm:bottom-5 sm:max-w-sm rounded-2xl border border-white/10 bg-[#141414]/95 backdrop-blur p-4 text-sm text-[#b4b8bb] shadow-2xl"
        >
          <p className="leading-relaxed">
            {optIn
              ? "May I count your visit? I use privacy-friendly, first-party analytics with no cookies or ad tracking."
              : "This site counts visits with privacy-friendly, first-party analytics. No cookies, no ad tracking, no IP addresses stored."}{" "}
            <Link href="/privacy" className="text-white underline underline-offset-2 hover:text-[#e40a2d]">
              Privacy policy
            </Link>
          </p>
          <div className="mt-3 flex gap-2 font-display text-xs uppercase tracking-wider">
            <button
              type="button"
              onClick={() => writeConsent("granted")}
              className="rounded-full bg-[#e40a2d] px-4 py-2 text-white hover:bg-[#c50826] transition-colors cursor-pointer"
            >
              {optIn ? "Allow" : "OK"}
            </button>
            <button
              type="button"
              onClick={() => writeConsent("denied")}
              className="rounded-full border border-white/15 px-4 py-2 text-white hover:border-[#e40a2d] transition-colors cursor-pointer"
            >
              {optIn ? "No thanks" : "Opt out"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
