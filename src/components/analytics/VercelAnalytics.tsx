"use client";

import { useCallback, useEffect, useRef } from "react";
import { useParams, usePathname } from "next/navigation";
import { computeRoute, pageview } from "@vercel/analytics";
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { CONSENT_EVENT, mayTrack, type ConsentMode } from "@/lib/analytics/consent";

interface Props {
  consentMode: ConsentMode;
  respectGpc: boolean;
}

/**
 * Vercel Web Analytics: a ~4.5 KB script and page-view beacons on this origin
 * (Vercel serves them under a project-specific path), no cookies. It follows
 * the same choice as the first-party analytics: each page view is checked
 * against the visitor's consent when it is sent, so "Opt out", opt-in mode,
 * GPC / Do Not Track (when respected) and the Studio owner's excluded browser
 * all stop it. Query strings other than UTM campaign tags are removed from the
 * URL before it leaves the browser. Rendered by AnalyticsTracker only while
 * analytics is enabled in Studio, so never in Studio itself.
 *
 * A page viewed while analytics is off is dropped; if the visitor then allows
 * analytics on that page (e.g. on /privacy), it is counted then, as GA and the
 * first-party tracker do.
 */
export function VercelAnalytics({ consentMode, respectGpc }: Props) {
  const pathname = usePathname();
  const params = useParams();
  const droppedPath = useRef<string | null>(null);

  const beforeSend = useCallback(
    (event: BeforeSendEvent): BeforeSendEvent | null => {
      if (!mayTrack({ enabled: true, mode: consentMode, respectGpc })) {
        if (event.type === "pageview") droppedPath.current = new URL(event.url, window.location.origin).pathname;
        return null;
      }
      const url = new URL(event.url, window.location.origin);
      if (url.pathname === "/studio" || url.pathname.startsWith("/studio/")) return null;
      for (const key of [...url.searchParams.keys()]) {
        if (!key.startsWith("utm_")) url.searchParams.delete(key);
      }
      url.hash = "";
      return { ...event, url: url.toString() };
    },
    [consentMode, respectGpc],
  );

  useEffect(() => {
    const onConsent = (event: Event) => {
      if ((event as CustomEvent).detail !== "granted" || droppedPath.current !== pathname) return;
      droppedPath.current = null;
      const defined = Object.entries(params ?? {}).filter((entry): entry is [string, string | string[]] => entry[1] !== undefined);
      pageview({ path: pathname, route: computeRoute(pathname, Object.fromEntries(defined)) });
    };
    window.addEventListener(CONSENT_EVENT, onConsent);
    return () => window.removeEventListener(CONSENT_EVENT, onConsent);
  }, [pathname, params]);

  return <Analytics beforeSend={beforeSend} />;
}
