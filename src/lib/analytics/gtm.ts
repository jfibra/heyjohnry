/**
 * The single Google Tag Manager container loaded on public pages, read from
 * NEXT_PUBLIC_GTM_ID (inlined at build time, so a change needs a redeploy).
 * GA4 is configured inside that container, never loaded separately with gtag.
 * A missing or malformed value loads no container.
 */
const raw = process.env.NEXT_PUBLIC_GTM_ID?.trim() ?? "";

export const GTM_ID: string | null = /^GTM-[A-Z0-9]+$/.test(raw) ? raw : null;
