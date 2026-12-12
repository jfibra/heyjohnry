"use client";

import { useCallback } from "react";
import { Analytics, type BeforeSendEvent } from "@vercel/analytics/next";
import { mayTrack, type ConsentMode } from "@/lib/analytics/consent";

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
 */
export function VercelAnalytics({ consentMode, respectGpc }: Props) {
  const beforeSend = useCallback(
    (event: BeforeSendEvent): BeforeSendEvent | null => {
      if (!mayTrack({ enabled: true, mode: consentMode, respectGpc })) return null;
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
  return <Analytics beforeSend={beforeSend} />;
}
