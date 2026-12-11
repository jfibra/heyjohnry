import type { Metadata } from "next";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { resolveDateRange } from "@/lib/studio/date-range";
import { formatPercent, safeRatio } from "@/lib/studio/format";
import type { BreakdownRow } from "@/lib/studio/types";
import { fetchBreakdown, getAnalyticsContext, settle, type Loaded } from "@/lib/studio/queries/analytics";
import { StudioIcon } from "@/components/studio/icons";
import { Card, CardBody, CardHeader, DateRangeFilter, EmptyState, PageHeader } from "@/components/studio/ui";
import { BarList, ShareBar } from "@/components/studio/charts";
import { AnalyticsTabs } from "@/components/studio/analytics/AnalyticsTabs";
import { BreakdownTable } from "@/components/studio/analytics/BreakdownTable";
import { deviceIcon, deviceLabel, deviceSegments } from "@/components/studio/analytics/labels";
import { NO_TRAFFIC_HINT, TrackingOffNotice, Widget } from "@/components/studio/analytics/parts";

export const metadata: Metadata = { title: "Devices & browsers" };

const LANGUAGE_NAMES = (() => {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" });
  } catch {
    return null;
  }
})();

function languageName(code: string): string {
  if (!code || code === "Unknown") return "Unknown";
  try {
    const name = LANGUAGE_NAMES?.of(code);
    return name && name !== code ? `${name} (${code})` : code;
  } catch {
    return code;
  }
}

function RankCard({
  title,
  description,
  result,
  label = (key: string) => key,
}: {
  title: string;
  description: string;
  result: Loaded<BreakdownRow[]>;
  label?: (key: string) => string;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader title={title} description={description} />
      <Widget result={result}>
        {(rows) =>
          rows.length === 0 ? (
            <EmptyState icon="MonitorSmartphone" title="No data for this period" description={NO_TRAFFIC_HINT} className="py-10" />
          ) : (
            <CardBody>
              <BarList
                rows={rows.map((r) => ({ key: r.key, label: label(r.key), value: r.sessions, secondary: formatPercent(safeRatio(r.engaged_sessions, r.sessions)) }))}
                valueLabel="Sessions"
                secondaryLabel="Engaged"
              />
            </CardBody>
          )
        }
      </Widget>
    </Card>
  );
}

export default async function DevicesPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const ctx = await getAnalyticsContext(supabase);
  const range = resolveDateRange(sp, "30d", ctx.tz);
  const { from, to } = range;

  const [devices, browsers, systems, screens, languages] = await Promise.all([
    settle("Device types", fetchBreakdown(supabase, from, to, "device", 10)),
    settle("Browsers", fetchBreakdown(supabase, from, to, "browser", 12)),
    settle("Operating systems", fetchBreakdown(supabase, from, to, "os", 12)),
    settle("Screen sizes", fetchBreakdown(supabase, from, to, "screen", 10)),
    settle("Languages", fetchBreakdown(supabase, from, to, "language", 12)),
  ]);

  return (
    <>
      <PageHeader title="Devices & browsers" description={`What visitors use to browse the website · ${range.label}`} actions={<DateRangeFilter defaultKey="30d" />}>
        <AnalyticsTabs active="devices" range={range} />
      </PageHeader>

      <TrackingOffNotice enabled={ctx.settings.enabled} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="min-w-0 lg:col-span-2">
          <CardHeader title="Device type" description="Share of sessions, with engagement and conversions" />
          <Widget result={devices}>
            {(rows) =>
              rows.length === 0 ? (
                <EmptyState icon="MonitorSmartphone" title="No sessions in this period" description={NO_TRAFFIC_HINT} />
              ) : (
                <>
                  <CardBody className="border-b border-zinc-100">
                    <ShareBar segments={deviceSegments(rows)} />
                  </CardBody>
                  <BreakdownTable
                    rows={rows}
                    dimensionLabel="Device"
                    renderKey={(key) => (
                      <span className="inline-flex items-center gap-1.5">
                        <StudioIcon name={deviceIcon(key)} className="h-3.5 w-3.5 text-zinc-500" />
                        {deviceLabel(key)}
                      </span>
                    )}
                    showPageviews
                    caption="Sessions by device type"
                  />
                </>
              )
            }
          </Widget>
        </Card>

        <RankCard title="Browsers" description="Sessions by browser" result={browsers} />
        <RankCard title="Operating systems" description="Sessions by operating system" result={systems} />
        <RankCard title="Screen sizes" description="Device screen width (CSS pixels)" result={screens} />
        <RankCard title="Languages" description="Preferred browser language" result={languages} label={languageName} />
      </div>
    </>
  );
}
