import Script from "next/script";
import { GA_ID } from "@/lib/analytics/ga";

/**
 * Google Analytics 4 through gtag.js, loaded once the page has finished
 * loading (lazyOnload): afterInteractive would preload the ~185 KB script in
 * <head>, where it competes with the page's own content and delays LCP.
 *
 * The queue is created right away, so calls made before gtag.js arrives are
 * sent when it loads. page_view, scroll, outbound clicks, downloads and form
 * interactions come from the stream's enhanced measurement settings in GA4,
 * as they did inside Tag Manager. contact_click (method: email or phone) is
 * the event the Tag Manager container sent for mailto: and tel: link clicks;
 * the listener runs in the capture phase so a component that stops the click
 * from bubbling cannot hide it.
 */
export function GoogleAnalytics() {
  if (!GA_ID) return null;
  return (
    <>
      <Script id="ga-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          window.gtag = window.gtag || function gtag(){ window.dataLayer.push(arguments); };
          window.gtag('js', new Date());
          window.gtag('config', '${GA_ID}');
          document.addEventListener('click', function (event) {
            var link = event.target instanceof Element ? event.target.closest('a[href]') : null;
            var match = link && /^(mailto|tel):/i.exec(link.getAttribute('href') || '');
            if (match) {
              window.gtag('event', 'contact_click', { method: match[1].toLowerCase() === 'mailto' ? 'email' : 'phone' });
            }
          }, true);
        `}
      </Script>
      <Script id="ga" src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="lazyOnload" />
    </>
  );
}
