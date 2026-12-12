/**
 * The Google Analytics 4 web stream loaded on public pages through gtag.js.
 * NEXT_PUBLIC_GA_ID (inlined at build time, so a change needs a redeploy)
 * overrides the heyjohnry.com stream below; set it to an empty string to load
 * no analytics. A malformed value also loads nothing.
 *
 * GA4 used to run inside a Tag Manager container (GTM-P3D6LCRQ) that held
 * only this stream and one event, contact_click, which GoogleAnalytics.tsx
 * now sends itself.
 */
const HEYJOHNRY_STREAM = "G-SDRPJ7S980";

const raw = (process.env.NEXT_PUBLIC_GA_ID ?? HEYJOHNRY_STREAM).trim();

export const GA_ID: string | null = /^G-[A-Z0-9]+$/.test(raw) ? raw : null;
