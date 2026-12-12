import Script from "next/script";
import { GA_ID } from "@/lib/analytics/ga";

/**
 * Google Analytics 4 through gtag.js (~185 KB). The queue is created right
 * away; the script itself is added on the visitor's first scroll, tap, click
 * or key press, or 3 seconds after the page has loaded, whichever comes
 * first. Loaded with the page (even with lazyOnload, right at the load
 * event), its download overlapped the hero image and made Lighthouse's LCP
 * estimate on the homepage noticeably worse. Calls queued before it arrives,
 * including the page_view from config, are sent when it loads. A visit that
 * ends within ~3 s of load with no interaction is not seen by GA (the
 * first-party analytics in AnalyticsTracker still counts it).
 *
 * page_view, scroll, outbound clicks, downloads and form interactions come
 * from the stream's enhanced measurement settings in GA4, as they did inside
 * Tag Manager. contact_click (method: email or phone) is the event the Tag
 * Manager container sent for mailto: and tel: link clicks; the listener runs
 * in the capture phase so a component that stops the click from bubbling
 * cannot hide it.
 */
export function GoogleAnalytics() {
  if (!GA_ID) return null;
  const src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  return (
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
        (function () {
          var done = false;
          var events = ['scroll', 'pointerdown', 'keydown', 'touchstart'];
          function load() {
            if (done) return;
            done = true;
            events.forEach(function (name) { window.removeEventListener(name, load, true); });
            var script = document.createElement('script');
            script.async = true;
            script.src = '${src}';
            document.head.appendChild(script);
          }
          events.forEach(function (name) { window.addEventListener(name, load, { capture: true, passive: true }); });
          function later() { setTimeout(load, 3000); }
          if (document.readyState === 'complete') later();
          else window.addEventListener('load', later, { once: true });
        })();
      `}
    </Script>
  );
}
