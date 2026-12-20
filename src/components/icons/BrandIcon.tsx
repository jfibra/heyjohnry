import React from "react";
import { BRAND_SPRITE_VERSION } from "./sprite-version";

/** URL of the brand-mark sprite; the version changes whenever an icon does, so it can be cached for a year. */
export const BRAND_SPRITE_URL = `/icons/brands.svg?v=${BRAND_SPRITE_VERSION}`;

/**
 * A social or tech-stack mark from public/icons/brands.svg (see
 * sprite-source.ts). Drawn with currentColor, decorative: give the link or
 * button around it its accessible name.
 */
export function BrandIcon({ id, className }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" className={className}>
      <use href={`${BRAND_SPRITE_URL}#${id}`} />
    </svg>
  );
}
