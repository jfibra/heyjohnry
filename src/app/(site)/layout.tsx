import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PageTransition } from "@/components/mystory/MotionPrimitives";
import {
  CustomCursor,
  ScrollToTopBar,
  QuickChatWidget,
} from "@/components/mystory/FloatingExtras";
import { AnalyticsTracker } from "@/components/analytics/AnalyticsTracker";
import { getPublicSettings } from "@/lib/content/public";
import {
  buildNextMetadata,
  buildNextViewport,
  getOrganizationJsonLd,
  getPageStructuredData,
  resolveSeo,
} from "@/lib/mydailykit";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata("/");
}

export async function generateViewport(): Promise<Viewport> {
  return buildNextViewport("/");
}

/** Public website chrome: navigation, footer, tag manager and first-party analytics. */
export default async function SiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [rootSeo, analytics] = await Promise.all([
    resolveSeo("/"),
    getPublicSettings("analytics"),
  ]);
  const jsonLdItems = [
    getOrganizationJsonLd(rootSeo),
    ...getPageStructuredData("/", rootSeo),
  ];

  return (
    <>
      {/* Google Tag Manager & Google Analytics (gtag / dataLayer) */}
      <Script id="gtm-datalayer-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){window.dataLayer.push(arguments);}
          gtag('js', new Date());
          window.dataLayer.push({'gtm.start': new Date().getTime(), event: 'gtm.js'});
        `}
      </Script>
      <Script
        id="gtm-5rmg9kqc"
        src="https://www.googletagmanager.com/gtm.js?id=GTM-5RMG9KQC"
        strategy="afterInteractive"
      />
      <Script
        id="gtm-p3d6lcrq"
        src="https://www.googletagmanager.com/gtm.js?id=GTM-P3D6LCRQ"
        strategy="afterInteractive"
      />
      <noscript>
        <iframe
          src="https://www.googletagmanager.com/ns.html?id=GTM-5RMG9KQC"
          height="0"
          width="0"
          style={{ display: "none", visibility: "hidden" }}
        />
        <iframe
          src="https://www.googletagmanager.com/ns.html?id=GTM-P3D6LCRQ"
          height="0"
          width="0"
          style={{ display: "none", visibility: "hidden" }}
        />
      </noscript>
      {jsonLdItems.map((schema, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      <CustomCursor />
      <Navbar />
      <main className="flex-1 relative z-10">
        <PageTransition>{children}</PageTransition>
      </main>
      <Footer />
      <ScrollToTopBar />
      <QuickChatWidget />
      <AnalyticsTracker
        enabled={analytics.enabled}
        consentMode={analytics.consent_mode}
        respectGpc={analytics.respect_gpc}
      />
    </>
  );
}
