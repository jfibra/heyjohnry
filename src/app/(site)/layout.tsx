import type { Metadata, Viewport } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PageTransition } from "@/components/mystory/MotionPrimitives";
import {
  CustomCursor,
  ScrollToTopBar,
  QuickChatWidget,
} from "@/components/mystory/FloatingExtras";
import { AnalyticsTracker } from "@/components/analytics/AnalyticsTracker";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { SOCIAL_URLS } from "@/config/social";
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

/** Public website chrome: navigation, footer, Google Analytics and first-party analytics (both follow the visitor's analytics choice). */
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
      <GoogleAnalytics consentMode={analytics.consent_mode} respectGpc={analytics.respect_gpc} />
      {/* rel="me" lets LinkedIn, X and others verify heyjohnry.com (React hoists these into <head>). */}
      {SOCIAL_URLS.map((url) => (
        <link key={url} rel="me" href={url} />
      ))}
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
