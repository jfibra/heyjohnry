"use client";

import { useEffect, useSyncExternalStore } from "react";
import { GA_ID } from "@/lib/analytics/ga";
import {
  mayTrack,
  setGoogleAnalyticsDisabled,
  subscribeConsent,
  type ConsentMode,
} from "@/lib/analytics/consent";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

interface Props {
  consentMode: ConsentMode;
  respectGpc: boolean;
}

let started = false;

/**
 * Queues the GA config and loads gtag.js (~185 KB) on the visitor's first
 * scroll, tap, click or key press, or 3 seconds after the page has loaded,
 * whichever comes first. Loaded with the page (even with lazyOnload, right at
 * the load event), its download overlapped the hero image and made
 * Lighthouse's LCP estimate on the homepage noticeably worse. Calls queued
 * before it arrives, including the page_view from config, are sent when it
 * loads. A visit that ends within ~3 s of load with no interaction is not seen
 * by GA (the first-party analytics in AnalyticsTracker still counts it).
 */
function startGoogleAnalytics(id: string) {
  if (started) return;
  started = true;
  const dataLayer = (window.dataLayer = window.dataLayer || []);
  window.gtag =
    window.gtag ||
    function gtag() {
      // gtag.js expects the arguments object itself, not an array copy.
      // eslint-disable-next-line prefer-rest-params
      dataLayer.push(arguments);
    };
  window.gtag("js", new Date());
  window.gtag("config", id);

  // contact_click (method: email or phone) is the event the old Tag Manager
  // container sent for mailto: and tel: links. Capture phase, so a component
  // that stops the click from bubbling cannot hide it.
  document.addEventListener(
    "click",
    (event) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      const match = link && /^(mailto|tel):/i.exec(link.getAttribute("href") || "");
      if (match) {
        window.gtag?.("event", "contact_click", { method: match[1].toLowerCase() === "mailto" ? "email" : "phone" });
      }
    },
    true,
  );

  const triggers = ["scroll", "pointerdown", "keydown", "touchstart"];
  let loaded = false;
  const load = () => {
    if (loaded) return;
    loaded = true;
    triggers.forEach((name) => window.removeEventListener(name, load, true));
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
    document.head.appendChild(script);
  };
  triggers.forEach((name) => window.addEventListener(name, load, { capture: true, passive: true }));
  const later = () => setTimeout(load, 3000);
  if (document.readyState === "complete") later();
  else window.addEventListener("load", later, { once: true });
}

/**
 * Google Analytics 4 through gtag.js, on public pages only. It follows the
 * visitor's analytics choice like the first-party tracker: nothing is queued
 * or loaded after "Opt out", in opt-in mode before "Allow", with GPC / Do Not
 * Track when Studio respects them, or in a Studio-excluded browser. Opting out
 * on a page where gtag.js is already running sets Google's ga-disable flag
 * (no more hits) and removes the _ga cookies (see writeConsent). It does not
 * depend on Studio's "Collect analytics" switch, which controls the
 * first-party tracker; NEXT_PUBLIC_GA_ID="" turns GA off.
 *
 * page_view, scroll, outbound clicks, downloads and form interactions come
 * from the stream's enhanced measurement settings in GA4.
 */
export function GoogleAnalytics({ consentMode, respectGpc }: Props) {
  const allowed = useSyncExternalStore(
    subscribeConsent,
    () => mayTrack({ enabled: true, mode: consentMode, respectGpc }),
    () => false,
  );

  useEffect(() => {
    if (!GA_ID) return;
    setGoogleAnalyticsDisabled(!allowed);
    if (allowed) startGoogleAnalytics(GA_ID);
  }, [allowed]);

  return null;
}
