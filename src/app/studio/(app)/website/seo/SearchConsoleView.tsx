import type { SupabaseClient } from "@supabase/supabase-js";
import { readSetting } from "@/lib/settings/server";
import { siteConfig } from "@/data/siteConfig";
import { ButtonLink, Card, CardBody, CardHeader, EmptyState, KeyValue, Notice } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";

export async function SearchConsoleView({ supabase }: { supabase: SupabaseClient }) {
  const integrations = await readSetting("integrations", supabase);
  const property = integrations.search_console?.property?.trim() || null;
  const sitemapUrl = `${siteConfig.url.replace(/\/$/, "")}/sitemap.xml`;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <div className="space-y-6">
        <Notice tone="warning" title="Google Search Console is not connected">
          Search performance (clicks, impressions, average position and queries) will appear here once a connection is set up. Until then nothing
          is shown or estimated.
        </Notice>

        <Card>
          <CardHeader title="Search performance" description="Clicks, impressions, CTR and position from Google." />
          <EmptyState icon="LineChart" title="No Search Console data" description="Connect Search Console to see real search metrics for heyjohnry.com." />
        </Card>

        <Card>
          <CardHeader title="Setup" description="What's needed before the connection can be switched on." />
          <CardBody>
            <ol className="list-decimal space-y-3 pl-5 text-sm text-zinc-700">
              <li>
                <span className="font-medium text-zinc-900">Verify the property in Google Search Console.</span> A Domain property (
                <code className="rounded bg-zinc-100 px-1">sc-domain:heyjohnry.com</code>) verified with a DNS TXT record covers every subdomain and
                protocol.
              </li>
              <li>
                <span className="font-medium text-zinc-900">Submit the sitemap</span> under Indexing → Sitemaps:{" "}
                <code className="break-all rounded bg-zinc-100 px-1">{sitemapUrl}</code>. It already includes published projects, posts and tools and
                respects the noindex / sitemap settings on the Pages tab.
              </li>
              <li>
                <span className="font-medium text-zinc-900">Grant read access for the API.</span> Create a Google Cloud service account, enable the
                Search Console API, and add the service account&apos;s email as a <em>Restricted</em> user of the property (or use OAuth with the
                owner account later).
              </li>
              <li>
                <span className="font-medium text-zinc-900">Keep the key server-side.</span> The service-account key belongs in a server environment
                variable of the website deployment — never in the browser or in the database.
              </li>
              <li>
                <span className="font-medium text-zinc-900">Record the property</span> in Settings → Integrations so Studio knows which property to
                query.
              </li>
            </ol>
          </CardBody>
        </Card>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader title="Connection" />
          <CardBody>
            <KeyValue
              className="sm:grid-cols-1"
              items={[
                { label: "Status", value: <span className="text-amber-700">Not connected</span> },
                { label: "Property", value: property ? <code className="break-all text-[13px]">{property}</code> : <span className="text-zinc-400">Not set</span> },
                { label: "Sitemap", value: <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="text-[#e40a2d] hover:underline">/sitemap.xml</a> },
              ]}
            />
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink href="/studio/settings" size="sm">
                <StudioIcon name="Settings" className="h-4 w-4" /> Integration settings
              </ButtonLink>
              <ButtonLink href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer" size="sm" variant="ghost">
                <StudioIcon name="ExternalLink" className="h-4 w-4" /> Open Search Console
              </ButtonLink>
            </div>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
