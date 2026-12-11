import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { resolveDateRange } from "@/lib/studio/date-range";
import { fetchBreakdown, getAnalyticsContext, settle } from "@/lib/studio/queries/analytics";
import { Card, CardBody, CardHeader, DateRangeFilter, EmptyState, PageHeader } from "@/components/studio/ui";
import { ShareBar } from "@/components/studio/charts";
import { AnalyticsTabs } from "@/components/studio/analytics/AnalyticsTabs";
import { BreakdownTable } from "@/components/studio/analytics/BreakdownTable";
import { Channel, PathText, channelSegments } from "@/components/studio/analytics/labels";
import { NO_TRAFFIC_HINT, PrivacyNote, TrackingOffNotice, Widget } from "@/components/studio/analytics/parts";

export const metadata: Metadata = { title: "Traffic sources" };

const UTM_HINT = "Tag links you share with utm_source, utm_medium and utm_campaign (e.g. ?utm_source=linkedin&utm_medium=social) and they will be reported here.";

export default async function TrafficSourcesPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const ctx = await getAnalyticsContext(supabase);
  const range = resolveDateRange(sp, "30d", ctx.tz);
  const { from, to } = range;

  const [channels, referrers, utmSource, utmMedium, utmCampaign, landing] = await Promise.all([
    settle("Channels", fetchBreakdown(supabase, from, to, "channel", 20)),
    settle("Referrers", fetchBreakdown(supabase, from, to, "referrer", 25)),
    settle("UTM sources", fetchBreakdown(supabase, from, to, "utm_source", 15)),
    settle("UTM mediums", fetchBreakdown(supabase, from, to, "utm_medium", 15)),
    settle("UTM campaigns", fetchBreakdown(supabase, from, to, "utm_campaign", 15)),
    settle("Landing pages", fetchBreakdown(supabase, from, to, "landing_path", 20)),
  ]);

  return (
    <>
      <PageHeader title="Traffic sources" description={`Where visitors come from · ${range.label}`} actions={<DateRangeFilter defaultKey="30d" />}>
        <AnalyticsTabs active="sources" range={range} />
      </PageHeader>

      <TrackingOffNotice enabled={ctx.settings.enabled} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader title="Channels" description="Sessions by acquisition channel, with engagement and conversions" />
          <Widget result={channels}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState icon="Share2" title="No sessions in this period" description={NO_TRAFFIC_HINT} />
              ) : (
                <>
                  <CardBody className="border-b border-zinc-100">
                    <ShareBar segments={channelSegments(rows)} className="lg:[&_ul]:grid-cols-4" />
                  </CardBody>
                  <BreakdownTable rows={rows} dimensionLabel="Channel" renderKey={(key) => <Channel channel={key} />} showPageviews caption="Sessions by channel" />
                </>
              )
            }
          </Widget>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Referrers" description="Websites that sent visitors (domain only)" />
          <Widget result={referrers}>
            {(rows) => (
              <BreakdownTable
                rows={rows}
                dimensionLabel="Domain"
                renderKey={(key) => <span className={key === "(direct)" ? "text-zinc-500" : "block truncate"}>{key === "(direct)" ? "Direct / none" : key}</span>}
                emptyIcon="Link2"
                emptyTitle="No referrals in this period"
                emptyDescription="When another website links to yours and someone clicks through, its domain shows up here."
                caption="Sessions by referring domain"
              />
            )}
          </Widget>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="Landing pages" description="First page of each session" />
          <Widget result={landing}>
            {(rows) => (
              <BreakdownTable
                rows={rows}
                dimensionLabel="Page"
                renderKey={(key) => <PathText path={key} />}
                emptyIcon="FileText"
                emptyTitle="No sessions in this period"
                emptyDescription={NO_TRAFFIC_HINT}
                caption="Sessions by landing page"
              />
            )}
          </Widget>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="UTM source" description="utm_source of tagged links" />
          <Widget result={utmSource}>
            {(rows) => <BreakdownTable rows={rows} dimensionLabel="Source" emptyIcon="Tag" emptyTitle="No tagged visits" emptyDescription={UTM_HINT} caption="Sessions by UTM source" />}
          </Widget>
        </Card>

        <Card className="min-w-0">
          <CardHeader title="UTM medium" description="utm_medium of tagged links" />
          <Widget result={utmMedium}>
            {(rows) => <BreakdownTable rows={rows} dimensionLabel="Medium" emptyIcon="Tag" emptyTitle="No tagged visits" emptyDescription={UTM_HINT} caption="Sessions by UTM medium" />}
          </Widget>
        </Card>

        <Card className="min-w-0 lg:col-span-2">
          <CardHeader title="UTM campaigns" description="utm_campaign of tagged links" />
          <Widget result={utmCampaign}>
            {(rows) => (
              <BreakdownTable rows={rows} dimensionLabel="Campaign" showPageviews emptyIcon="Tag" emptyTitle="No campaign traffic" emptyDescription={UTM_HINT} caption="Sessions by UTM campaign" />
            )}
          </Widget>
        </Card>
      </div>

      <div className="mt-6">
        <PrivacyNote icon="Info">Each session is attributed once, from the referrer and UTM tags of the first page viewed. Engaged = sessions with 10s+ of visible time, 2+ pages or a conversion.</PrivacyNote>
      </div>
    </>
  );
}
