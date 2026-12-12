import Script from "next/script";
import { GTM_ID } from "@/lib/analytics/gtm";

/**
 * Google Tag Manager: one container (NEXT_PUBLIC_GTM_ID). GA4 runs inside it.
 * `afterInteractive` preloads gtm.js in <head>; `lazyOnload` fetches it once
 * the page has loaded, for light pages where that preload delays LCP.
 */
export function GoogleTagManager({
  strategy = "afterInteractive",
}: {
  strategy?: "afterInteractive" | "lazyOnload";
}) {
  if (!GTM_ID) return null;
  return (
    <>
      <Script id="gtm-datalayer-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
        `}
      </Script>
      <Script id="gtm" src={`https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`} strategy={strategy} />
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
