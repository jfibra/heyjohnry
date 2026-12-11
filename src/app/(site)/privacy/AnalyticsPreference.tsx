"use client";

import { useSyncExternalStore } from "react";
import { CONSENT_EVENT, browserOptedOut, readConsent, writeConsent, type ConsentChoice } from "@/lib/analytics/consent";

function subscribe(onChange: () => void) {
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Lets a visitor see and change their analytics choice on this device. */
export function AnalyticsPreference({ respectGpc }: { respectGpc: boolean }) {
  const choice = useSyncExternalStore<ConsentChoice | null | "unknown">(subscribe, readConsent, () => "unknown");
  const signal = useSyncExternalStore(subscribe, browserOptedOut, () => false);

  if (choice === "unknown") return null;
  const optedOut = choice === "denied";

  return (
    <div className="rounded-[20px] border border-white/10 bg-[#141414] p-6 space-y-4">
      <p className="text-white font-display uppercase tracking-wider text-sm">Your choice on this device</p>
      <p className="text-sm">
        {optedOut
          ? "Analytics is turned off for this browser. Nothing is recorded about your visits."
          : signal && respectGpc
            ? "Your browser sends a Global Privacy Control / Do Not Track signal, so analytics is off unless you turn it on here."
            : choice === "granted"
              ? "You allowed privacy-friendly analytics for this browser."
              : "Privacy-friendly analytics is on for this browser."}
      </p>
      <div className="flex flex-wrap gap-3 font-display text-xs uppercase tracking-widest">
        <button
          type="button"
          onClick={() => writeConsent("denied")}
          disabled={optedOut}
          className="rounded-full border border-white/15 px-5 py-2.5 text-white hover:border-[#e40a2d] disabled:opacity-40 transition-colors cursor-pointer"
        >
          Turn analytics off
        </button>
        <button
          type="button"
          onClick={() => writeConsent("granted")}
          disabled={choice === "granted"}
          className="rounded-full bg-[#e40a2d] px-5 py-2.5 text-white hover:bg-[#c50826] disabled:opacity-40 transition-colors cursor-pointer"
        >
          Allow analytics
        </button>
      </div>
    </div>
  );
}
