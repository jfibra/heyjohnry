"use client";

import { useSyncExternalStore } from "react";

/**
 * Subscribes to a CSS media query. Renders `false` on the server and during
 * hydration, then the real value, so markup never mismatches.
 */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
