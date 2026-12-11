/**
 * Browser-side consent state for first-party analytics. Shared by the
 * tracker, the consent notice and the privacy page. Safe to import from
 * client components only (touches `window`).
 */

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
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: choice }));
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
