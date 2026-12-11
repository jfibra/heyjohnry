import { cn } from "@/lib/studio/cn";
import { formatNumber, formatPercent, formatValue, safeRatio } from "@/lib/studio/format";
import type { WebVitalRow } from "@/lib/studio/types";
import { STATUS } from "@/components/studio/charts";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";
import { EmptyState } from "@/components/studio/ui";

type Rating = "good" | "needs_improvement" | "poor";

/** Google's Core Web Vitals thresholds (good ≤ first, poor > second). */
const METRICS: Record<string, { name: string; good: number; poor: number; unit: "ms" | "score" }> = {
  LCP: { name: "Largest Contentful Paint", good: 2500, poor: 4000, unit: "ms" },
  INP: { name: "Interaction to Next Paint", good: 200, poor: 500, unit: "ms" },
  CLS: { name: "Cumulative Layout Shift", good: 0.1, poor: 0.25, unit: "score" },
  FCP: { name: "First Contentful Paint", good: 1800, poor: 3000, unit: "ms" },
  TTFB: { name: "Time to First Byte", good: 800, poor: 1800, unit: "ms" },
};
const ORDER = ["LCP", "INP", "CLS", "FCP", "TTFB"];

const RATINGS: Record<Rating, { label: string; icon: StudioIconName; color: string; text: string }> = {
  good: { label: "Good", icon: "CheckCircle2", color: STATUS.good, text: "text-[#087a1a]" },
  needs_improvement: { label: "Needs improvement", icon: "AlertTriangle", color: STATUS.warning, text: "text-amber-800" },
  poor: { label: "Poor", icon: "XCircle", color: STATUS.critical, text: "text-[#c2302f]" },
};

function rate(metric: string, p75: number): Rating | null {
  const t = METRICS[metric];
  if (!t) return null;
  if (p75 <= t.good) return "good";
  if (p75 <= t.poor) return "needs_improvement";
  return "poor";
}

function formatMetric(metric: string, value: number): string {
  return METRICS[metric]?.unit === "score" ? formatValue(value, "decimal") : formatValue(value, "ms");
}

export function RatingBadge({ rating }: { rating: Rating }) {
  const r = RATINGS[rating];
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap text-xs font-medium", r.text)}>
      <StudioIcon name={r.icon} className="h-3.5 w-3.5" style={{ color: r.color }} />
      {r.label}
    </span>
  );
}

/** Core Web Vitals from real visits: p75 per metric plus the good / NI / poor split. */
export function WebVitalsList({ rows }: { rows: WebVitalRow[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon="Gauge"
        title="No Core Web Vitals yet"
        description="Real-user measurements (LCP, INP, CLS, FCP, TTFB) are recorded automatically as visitors load pages on the public website."
        className="py-10"
      />
    );
  }
  const sorted = [...rows].sort((a, b) => {
    const ia = ORDER.indexOf(a.metric);
    const ib = ORDER.indexOf(b.metric);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.metric.localeCompare(b.metric);
  });

  return (
    <ul className="divide-y divide-zinc-100">
      {sorted.map((row) => {
        const meta = METRICS[row.metric];
        const rating = rate(row.metric, row.p75);
        const rated = row.good + row.needs_improvement + row.poor;
        const parts = (["good", "needs_improvement", "poor"] as const).map((key) => ({ key, value: row[key], share: safeRatio(row[key], rated) }));
        return (
          <li key={row.metric} className="grid gap-3 px-5 py-3.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] sm:items-center">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-zinc-900">{row.metric}</p>
                <p className="truncate text-xs text-zinc-500">{meta?.name ?? "Custom metric"}</p>
              </div>
              <div className="text-right">
                <p className="text-base font-semibold tabular-nums text-zinc-900" title="75th percentile">
                  {formatMetric(row.metric, row.p75)}
                </p>
                {rating ? <RatingBadge rating={rating} /> : <span className="text-xs text-zinc-500">p75</span>}
              </div>
            </div>
            <div className="min-w-0">
              {rated > 0 ? (
                <>
                  <div
                    className="flex h-2 w-full gap-[2px] overflow-hidden"
                    role="img"
                    aria-label={parts.map((p) => `${RATINGS[p.key].label} ${formatPercent(p.share)}`).join(", ")}
                  >
                    {parts
                      .filter((p) => p.value > 0)
                      .map((p, i, shown) => (
                        <div
                          key={p.key}
                          className={cn("h-full", i === 0 && "rounded-l-[3px]", i === shown.length - 1 && "rounded-r-[3px]")}
                          style={{ width: `${(p.value / rated) * 100}%`, background: RATINGS[p.key].color }}
                          title={`${RATINGS[p.key].label}: ${formatNumber(p.value)} (${formatPercent(p.share)})`}
                        />
                      ))}
                  </div>
                  <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-zinc-600">
                    {parts.map((p) => (
                      <li key={p.key} className="flex items-center gap-1 tabular-nums">
                        <StudioIcon name={RATINGS[p.key].icon} className="h-3 w-3" style={{ color: RATINGS[p.key].color }} />
                        {RATINGS[p.key].label} {formatPercent(p.share)}
                      </li>
                    ))}
                    <li className="text-zinc-500 tabular-nums">{formatNumber(row.samples)} samples</li>
                  </ul>
                </>
              ) : (
                <p className="text-xs text-zinc-500">{formatNumber(row.samples)} samples (no ratings reported)</p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export const VITALS_FOOTNOTE =
  "75th percentile of real visits. Good at or below / poor above: LCP 2.5s / 4s · INP 200ms / 500ms · CLS 0.1 / 0.25 · FCP 1.8s / 3s · TTFB 800ms / 1.8s. In between needs improvement.";
