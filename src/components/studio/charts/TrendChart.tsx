"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { formatValue, type ValueFormat } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { CHART_INK, seriesColor } from "./palette";

export interface ChartSeries {
  key: string;
  label: string;
  /** Explicit colour (entity colour); defaults to the series slot. */
  color?: string;
}

export type ChartDatum = { label: string; tooltipLabel?: string } & Record<string, number | string | null | undefined>;

interface Props {
  data: ChartDatum[];
  series: ChartSeries[];
  kind?: "line" | "area" | "bar";
  stacked?: boolean;
  height?: number;
  format?: ValueFormat;
  /** ISO 4217 code used when format is "currency" (default USD). Amounts are never converted. */
  currency?: string;
  /** Accessible summary of the chart. */
  ariaLabel: string;
  className?: string;
  emptyMessage?: string;
}

function ChartTooltip({ active, payload, label, format, currency, series }: TooltipContentProps<number, string> & { format: ValueFormat; currency: string; series: ChartSeries[] }) {
  if (!active || !payload?.length) return null;
  const datum = payload[0]?.payload as ChartDatum | undefined;
  return (
    <div className="min-w-36 rounded-xl border border-zinc-200/80 bg-white/95 px-3 py-2 text-xs shadow-[0_18px_40px_-18px_rgba(16,22,40,0.35)] backdrop-blur">
      <p className="mb-1.5 font-medium text-zinc-900">{datum?.tooltipLabel ?? label}</p>
      <ul className="space-y-1">
        {series.map((s, i) => {
          const entry = payload.find((p) => p.dataKey === s.key);
          if (!entry) return null;
          return (
            <li key={s.key} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-zinc-600">
                <span aria-hidden className="h-2 w-2 rounded-full" style={{ background: s.color ?? seriesColor(i) }} />
                {s.label}
              </span>
              <span className="font-medium tabular-nums text-zinc-900">{formatValue(Number(entry.value), format, currency)}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Time-series / category chart following the Studio chart rules: thin 2px
 * lines, rounded bar ends on the baseline, recessive grid, crosshair tooltip,
 * a legend for 2+ series, and a table view for every chart.
 */
export function TrendChart({
  data,
  series,
  kind = "line",
  stacked = false,
  height = 260,
  format = "number",
  currency = "USD",
  ariaLabel,
  className,
  emptyMessage = "No data for this period yet.",
}: Props) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const hasData = data.some((d) => series.some((s) => Number(d[s.key] ?? 0) !== 0));
  const tickFormatter = (v: number) => formatValue(v, format === "number" ? "compact" : format, currency);
  const interval = data.length > 16 ? Math.ceil(data.length / 8) - 1 : 0;

  const axes = (
    <>
      <CartesianGrid vertical={false} stroke={CHART_INK.grid} strokeDasharray="0" />
      <XAxis
        dataKey="label"
        tickLine={false}
        axisLine={{ stroke: CHART_INK.axis }}
        tick={{ fill: CHART_INK.muted, fontSize: 11 }}
        interval={interval}
        minTickGap={8}
        dy={4}
      />
      <YAxis
        tickLine={false}
        axisLine={false}
        tick={{ fill: CHART_INK.muted, fontSize: 11 }}
        tickFormatter={tickFormatter}
        width={48}
        allowDecimals={format !== "number"}
      />
      <Tooltip
        content={(props) => <ChartTooltip {...(props as TooltipContentProps<number, string>)} format={format} currency={currency} series={series} />}
        cursor={kind === "bar" ? { fill: "rgba(24,24,27,0.04)" } : { stroke: CHART_INK.muted, strokeWidth: 1, strokeDasharray: "3 3" }}
        isAnimationActive={false}
      />
    </>
  );

  return (
    <div className={cn("w-full", className)}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        {series.length >= 2 ? (
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-600" aria-label="Legend">
            {series.map((s, i) => (
              <li key={s.key} className="flex items-center gap-1.5">
                <span aria-hidden className={cn("inline-block", kind === "bar" ? "h-2.5 w-2.5 rounded-[3px]" : "h-0.5 w-3 rounded")} style={{ background: s.color ?? seriesColor(i) }} />
                {s.label}
              </li>
            ))}
          </ul>
        ) : (
          <span />
        )}
        {hasData && (
          <button
            type="button"
            onClick={() => setView((v) => (v === "chart" ? "table" : "chart"))}
            className="cursor-pointer text-[11px] font-medium text-zinc-500 hover:text-zinc-900"
          >
            {view === "chart" ? "View as table" : "View as chart"}
          </button>
        )}
      </div>

      {!hasData ? (
        <div className="flex items-center justify-center rounded-lg border border-dashed border-zinc-200 text-xs text-zinc-500" style={{ height }}>
          {emptyMessage}
        </div>
      ) : view === "table" ? (
        <div className="overflow-auto rounded-lg border border-zinc-200" style={{ maxHeight: height + 40 }}>
          <table className="w-full text-left text-xs">
            <caption className="sr-only">{ariaLabel}</caption>
            <thead className="sticky top-0 bg-zinc-50 text-zinc-500">
              <tr>
                <th scope="col" className="px-3 py-2 font-medium">Period</th>
                {series.map((s) => (
                  <th key={s.key} scope="col" className="px-3 py-2 text-right font-medium">{s.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {data.map((d, i) => (
                <tr key={`${d.label}-${i}`}>
                  <td className="px-3 py-1.5 text-zinc-700">{d.tooltipLabel ?? d.label}</td>
                  {series.map((s) => (
                    <td key={s.key} className="px-3 py-1.5 text-right tabular-nums text-zinc-900">{formatValue(Number(d[s.key] ?? 0), format, currency)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div role="img" aria-label={ariaLabel} style={{ height }}>
          <ResponsiveContainer width="100%" height="100%">
            {kind === "bar" ? (
              <BarChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }} barCategoryGap={data.length > 20 ? 2 : "18%"} barGap={2}>
                {axes}
                {series.map((s, i) => (
                  <Bar
                    key={s.key}
                    dataKey={s.key}
                    name={s.label}
                    fill={s.color ?? seriesColor(i)}
                    stackId={stacked ? "stack" : undefined}
                    radius={stacked ? (i === series.length - 1 ? [4, 4, 0, 0] : 0) : [4, 4, 0, 0]}
                    stroke={stacked ? CHART_INK.surface : undefined}
                    strokeWidth={stacked ? 1 : 0}
                    maxBarSize={36}
                    isAnimationActive={false}
                  />
                ))}
              </BarChart>
            ) : kind === "area" ? (
              <AreaChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                {axes}
                {series.map((s, i) => {
                  const color = s.color ?? seriesColor(i);
                  return (
                    <Area
                      key={s.key}
                      type="monotone"
                      dataKey={s.key}
                      name={s.label}
                      stroke={color}
                      strokeWidth={2}
                      fill={color}
                      fillOpacity={series.length > 1 ? 0.08 : 0.12}
                      stackId={stacked ? "stack" : undefined}
                      dot={false}
                      activeDot={{ r: 4, strokeWidth: 2, stroke: CHART_INK.surface, fill: color }}
                      isAnimationActive={false}
                    />
                  );
                })}
              </AreaChart>
            ) : (
              <LineChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                {axes}
                {series.map((s, i) => {
                  const color = s.color ?? seriesColor(i);
                  return (
                    <Line
                      key={s.key}
                      type="monotone"
                      dataKey={s.key}
                      name={s.label}
                      stroke={color}
                      strokeWidth={2}
                      dot={data.length <= 2 ? { r: 4, strokeWidth: 2, stroke: CHART_INK.surface, fill: color } : false}
                      activeDot={{ r: 4, strokeWidth: 2, stroke: CHART_INK.surface, fill: color }}
                      isAnimationActive={false}
                    />
                  );
                })}
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
