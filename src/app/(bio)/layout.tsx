import { AnalyticsTracker } from "@/components/analytics/AnalyticsTracker";
import { GoogleTagManager } from "@/components/analytics/GoogleTagManager";
import { getPublicSettings } from "@/lib/content/public";

/**
 * Bare layout for the bio-link page (/links): no site header or footer, but
 * the same Tag Manager container and first-party analytics as the website,
 * so visits from Instagram and TikTok bios are measured. Tag Manager loads
 * after the page (lazyOnload) so its 185 KB script does not hold back LCP on
 * this one-screen page; the first-party tracker still records every click.
 */
export default async function BioLayout({ children }: { children: React.ReactNode }) {
  const analytics = await getPublicSettings("analytics");
  return (
    <>
      <GoogleTagManager strategy="lazyOnload" />
      <main className="flex-1">{children}</main>
      <AnalyticsTracker
        enabled={analytics.enabled}
        consentMode={analytics.consent_mode}
        respectGpc={analytics.respect_gpc}
      />
    </>
  );
}
