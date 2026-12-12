import { AnalyticsTracker } from "@/components/analytics/AnalyticsTracker";
import { GoogleTagManager } from "@/components/analytics/GoogleTagManager";
import { getPublicSettings } from "@/lib/content/public";

/**
 * Bare layout for the bio-link page (/links): no site header or footer, but
 * the same Tag Manager container and first-party analytics as the website,
 * so visits from Instagram and TikTok bios are measured.
 */
export default async function BioLayout({ children }: { children: React.ReactNode }) {
  const analytics = await getPublicSettings("analytics");
  return (
    <>
      <GoogleTagManager />
      <main className="flex-1">{children}</main>
      <AnalyticsTracker
        enabled={analytics.enabled}
        consentMode={analytics.consent_mode}
        respectGpc={analytics.respect_gpc}
      />
    </>
  );
}
