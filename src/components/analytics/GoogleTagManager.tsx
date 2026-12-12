import Script from "next/script";
import { GTM_ID } from "@/lib/analytics/gtm";

/**
 * Google Tag Manager: one container (NEXT_PUBLIC_GTM_ID). GA4 runs inside it.
 * gtm.js (~185 KB) loads once the page has finished loading (lazyOnload):
 * afterInteractive would preload it in <head>, where it competes with the
 * page's own content and delays LCP. dataLayer is created right away, so
 * anything pushed before Tag Manager arrives is processed when it loads.
 */
export function GoogleTagManager() {
  if (!GTM_ID) return null;
  return (
    <>
      <Script id="gtm-datalayer-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
        `}
      </Script>
      <Script id="gtm" src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} strategy="lazyOnload" />
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
          height="0"
          width="0"
          style={{ display: "none", visibility: "hidden" }}
        />
      </noscript>
    </>
  );
}
