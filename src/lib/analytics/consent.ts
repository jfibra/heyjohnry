/**
 * Browser-side consent state for the site's analytics: the first-party
 * tracker and Google Analytics. Shared by both, the consent notice and the
 * privacy page. Its functions touch `window`: call them from client
 * components only (the server imports just the constants).
 *
 * The choice lives in localStorage and is mirrored into first-party cookies
 * with the same names (hj_analytics, hj_studio_exclude) that hold only the
 * choice, so the /whatsapp redirect can follow it on the server.
 */

import { GA_ID } from "./ga";

export type ConsentChoice = "granted" | "denied";
export type ConsentMode = "off" | "notice" | "opt_in";

export const CONSENT_KEY = "hj_analytics";
export const VISITOR_KEY = "hj_vid";
export const SESSION_KEY = "hj_sid";
export const STUDIO_EXCLUDE_KEY = "hj_studio_exclude";
export const CONSENT_EVENT = "hj-analytics-consent";

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

const COOKIE_MAX_AGE = 400 * 24 * 60 * 60; // the longest browsers keep a cookie

function readCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return null;
}

function writeCookie(name: string, value: string | null) {
  if (typeof document === "undefined" || readCookie(name) === value) return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie =
    value === null
      ? `${name}=; Max-Age=0; Path=/; SameSite=Lax${secure}`
      : `${name}=${value}; Max-Age=${COOKIE_MAX_AGE}; Path=/; SameSite=Lax${secure}`;
}

/** Copies the stored choice (and the Studio exclusion) into the cookies the server reads. */
export function syncConsentCookies() {
  writeCookie(CONSENT_KEY, readConsent());
  writeCookie(STUDIO_EXCLUDE_KEY, isStudioBrowser() ? "1" : null);
}

export function readConsent(): ConsentChoice | null {
  const value = storage()?.getItem(CONSENT_KEY);
  return value === "granted" || value === "denied" ? value : null;
}

export function writeConsent(choice: ConsentChoice) {
  const store = storage();
  if (!store) return;
  store.setItem(CONSENT_KEY, choice);
  if (choice === "denied") {
    store.removeItem(VISITOR_KEY);
    store.removeItem(SESSION_KEY);
    setGoogleAnalyticsDisabled(true);
    clearGoogleAnalyticsCookies();
  }
  syncConsentCookies();
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: choice }));
}

/** Re-render when the visitor's choice changes, in this tab or another. */
export function subscribeConsent(onChange: () => void) {
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/**
 * Google's documented opt-out for gtag.js: while window["ga-disable-<ID>"] is
 * true, Google Analytics sends nothing and writes no cookies, even if gtag.js
 * has already loaded on the page.
 */
export function setGoogleAnalyticsDisabled(disabled: boolean) {
  if (!GA_ID || typeof window === "undefined") return;
  (window as unknown as Record<string, unknown>)[`ga-disable-${GA_ID}`] = disabled;
}

/** Expires Google Analytics' cookies (_ga, _ga_<stream>, _gid, _gat…) on this site. */
function clearGoogleAnalyticsCookies() {
  if (typeof document === "undefined") return;
  const names = document.cookie
    .split(";")
    .map((cookie) => cookie.split("=")[0].trim())
    .filter((name) => /^_ga($|_)|^_gid$|^_gat/.test(name));
  if (!names.length) return;
  // GA sets them on the registrable domain (.heyjohnry.com); clear every
  // parent of this host plus the host-only cookie.
  const parts = window.location.hostname.split(".");
  const domains = [""];
  for (let i = 0; i < parts.length - 1; i++) domains.push(parts.slice(i).join("."));
  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; path=/${domain ? `; domain=.${domain}` : ""}`;
    }
  }
}

/** Global Privacy Control or Do Not Track. */
export function browserOptedOut(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean; msDoNotTrack?: string };
  return nav.globalPrivacyControl === true || nav.doNotTrack === "1" || nav.msDoNotTrack === "1";
}

export function isStudioBrowser(): boolean {
  return storage()?.getItem(STUDIO_EXCLUDE_KEY) === "1";
}

export function setStudioBrowser(excluded: boolean) {
  const store = storage();
  if (!store) return;
  if (excluded) store.setItem(STUDIO_EXCLUDE_KEY, "1");
  else store.removeItem(STUDIO_EXCLUDE_KEY);
  syncConsentCookies();
}

/** Whether analytics may run right now, given the site's consent settings. */
export function mayTrack(opts: { enabled: boolean; mode: ConsentMode; respectGpc: boolean }): boolean {
  if (!opts.enabled || isStudioBrowser()) return false;
  const consent = readConsent();
  if (consent === "denied") return false;
  if (opts.mode === "opt_in") return consent === "granted";
  if (opts.respectGpc && browserOptedOut()) return false;
  return true;
}

/** Whether the consent notice should be shown. */
export function needsNotice(opts: { enabled: boolean; mode: ConsentMode; respectGpc: boolean }): boolean {
  if (!opts.enabled || opts.mode === "off" || isStudioBrowser()) return false;
  if (readConsent() !== null) return false;
  if (opts.mode === "notice" && opts.respectGpc && browserOptedOut()) return false;
  return true;
}
