import { AnalyticsTracker } from "@/components/analytics/AnalyticsTracker";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { getPublicSettings } from "@/lib/content/public";

/**
 * Bare layout for the bio-link page (/links): no site header or footer, but
 * the same Google Analytics stream and first-party analytics as the website,
 * so visits from Instagram and TikTok bios are measured.
 */
export default async function BioLayout({ children }: { children: React.ReactNode }) {
  const analytics = await getPublicSettings("analytics");
  return (
    <>
      <GoogleAnalytics consentMode={analytics.consent_mode} respectGpc={analytics.respect_gpc} />
      <main className="flex-1">{children}</main>
      <AnalyticsTracker
        enabled={analytics.enabled}
        consentMode={analytics.consent_mode}
        respectGpc={analytics.respect_gpc}
      />
    </>
  );
}
