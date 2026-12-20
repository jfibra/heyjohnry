"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useReportWebVitals } from "next/web-vitals";
import {
  mayTrack,
  needsNotice,
  readConsent,
  subscribeConsent,
  syncConsentCookies,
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

// Web vitals can fire before the tracker has loaded; keep them until it does.
const pendingVitals: Vital[] = [];
let activeTracker: Tracker | null = null;

// useReportWebVitals subscribes again whenever its callback changes (and on
// remount) without unsubscribing, and web-vitals then reports this page load's
// FCP, TTFB… once more: an inline callback re-reported every vital after each
// render, and after a client-side navigation under the new page's path. So the
// callback is one stable function and each metric value is sent once per
// page load.
const reportedVitals = new Set<string>();
const VITALS = ["LCP", "INP", "CLS", "FCP", "TTFB"];

function reportVital(metric: Vital) {
  if (!VITALS.includes(metric.name)) return;
  const key = `${metric.name}:${metric.value}`;
  if (reportedVitals.has(key)) return;
  reportedVitals.add(key);
  const vital = { name: metric.name, value: metric.value, rating: metric.rating };
  if (activeTracker) activeTracker.vital(vital);
  else if (pendingVitals.length < 10) pendingVitals.push(vital);
}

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
        activeTracker = tracker;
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
        // After "Opt out" nothing more is sent, not even what was still queued;
        // an unmount (e.g. leaving for /links) sends it as usual.
        const optedOut = readConsent() === "denied";
        import("@/lib/analytics/tracker").then(({ stopTracker }) => stopTracker(optedOut));
        trackerRef.current = null;
        activeTracker = null;
        delete window.__hjAnalytics;
      }
    };
  }, [allowed]);

  useEffect(() => {
    trackerRef.current?.pageview(pathname);
  }, [pathname]);

  // Choices made before the cookies existed reach the server too (see consent.ts).
  useEffect(() => {
    syncConsentCookies();
  }, []);

  useReportWebVitals(reportVital);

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
              ? "May I count your visit? I use privacy-friendly analytics (my own and Vercel's) and Google Analytics, which sets cookies."
              : "This site counts visits with privacy-friendly analytics (its own and Vercel's) and Google Analytics, which sets cookies."}{" "}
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
