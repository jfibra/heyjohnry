import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { resolveDateRange } from "@/lib/studio/date-range";
import { countryName, formatNumber } from "@/lib/studio/format";
import { fetchBreakdown, getAnalyticsContext, settle } from "@/lib/studio/queries/analytics";
import { Card, CardBody, CardHeader, DateRangeFilter, EmptyState, PageHeader } from "@/components/studio/ui";
import { BarList } from "@/components/studio/charts";
import { AnalyticsTabs } from "@/components/studio/analytics/AnalyticsTabs";
import { BreakdownTable } from "@/components/studio/analytics/BreakdownTable";
import { Country, regionParts } from "@/components/studio/analytics/labels";
import { NO_TRAFFIC_HINT, PrivacyNote, TrackingOffNotice, Widget } from "@/components/studio/analytics/parts";

export const metadata: Metadata = { title: "Geographic" };

export default async function GeoPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const ctx = await getAnalyticsContext(supabase);
  const range = resolveDateRange(sp, "30d", ctx.tz);

  const [countries, regions] = await Promise.all([
    settle("Countries", fetchBreakdown(supabase, range.from, range.to, "country", 50)),
    settle("Regions", fetchBreakdown(supabase, range.from, range.to, "region", 50)),
  ]);

  return (
    <>
      <PageHeader title="Geographic" description={`Where visitors are browsing from · ${range.label}`} actions={<DateRangeFilter defaultKey="30d" />}>
        <AnalyticsTabs active="geo" range={range} />
      </PageHeader>

      <TrackingOffNotice enabled={ctx.settings.enabled} />

      <div className="mb-4">
        <PrivacyNote icon="MapPin">
          Location is approximate — country and region as reported by the hosting edge network for each request. IP addresses are never stored and
          individual visitors cannot be located.
        </PrivacyNote>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card className="min-w-0">
          <CardHeader title="Top countries" description="Share of sessions" />
          <Widget result={countries}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState icon="Globe2" title="No location data yet" description={NO_TRAFFIC_HINT} className="py-10" />
              ) : (
                <CardBody>
                  <BarList
                    rows={rows.slice(0, 12).map((r) => ({ key: r.key, label: <Country code={r.key} />, title: countryName(r.key), value: r.sessions, secondary: formatNumber(r.visitors) }))}
                    valueLabel="Sessions"
                    secondaryLabel="Visitors"
                  />
                </CardBody>
              )
            }
          </Widget>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Countries" description="Sessions, engagement and conversions by country" />
          <Widget result={countries}>
            {(rows) => (
              <BreakdownTable
                rows={rows}
                dimensionLabel="Country"
                renderKey={(key) => <Country code={key} />}
                showPageviews
                emptyIcon="Globe2"
                emptyTitle="No location data yet"
                emptyDescription={NO_TRAFFIC_HINT}
                caption="Sessions by country"
              />
            )}
          </Widget>
        </Card>

        <Card className="min-w-0 lg:col-span-2">
          <CardHeader title="Regions" description="State / province level, when the edge network provides it" />
          <Widget result={regions}>
            {(rows) => (
              <BreakdownTable
                rows={rows}
                dimensionLabel="Region"
                renderKey={(key) => {
                  const { country, region } = regionParts(key);
                  return <Country code={country} region={region} />;
                }}
                showPageviews
                emptyIcon="MapPin"
                emptyTitle="No region data yet"
                emptyDescription={NO_TRAFFIC_HINT}
                caption="Sessions by region"
              />
            )}
          </Widget>
        </Card>
      </div>
    </>
  );
}
