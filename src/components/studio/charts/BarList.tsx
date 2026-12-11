import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/studio/cn";
import { formatPercent, formatValue, type ValueFormat } from "@/lib/studio/format";
import { CHART_INK, SEQUENTIAL } from "./palette";

export interface BarListRow {
  key: string;
  label: ReactNode;
  value: number;
  /** Secondary metric shown in its own column (already formatted). */
  secondary?: ReactNode;
  href?: string;
  /** Plain-text label for the hover title. */
  title?: string;
}

/**
 * Ranked horizontal bars (top pages, sources, countries…). One magnitude per
 * row in a single hue; values are printed as text so the bar is never the
 * only carrier of the number. Rows are hover-titled for exact figures.
 */
export function BarList({
  rows,
  format = "number",
  valueLabel = "Sessions",
  secondaryLabel,
  showShare = true,
  emptyMessage = "No data for this period yet.",
  className,
  limit,
}: {
  rows: BarListRow[];
  format?: ValueFormat;
  valueLabel?: string;
  secondaryLabel?: string;
  showShare?: boolean;
  emptyMessage?: string;
  className?: string;
  limit?: number;
}) {
  const visible = typeof limit === "number" ? rows.slice(0, limit) : rows;
  if (visible.length === 0) {
    return <p className={cn("py-8 text-center text-xs text-zinc-500", className)}>{emptyMessage}</p>;
  }
  const max = Math.max(...visible.map((r) => r.value), 1);
  const total = rows.reduce((sum, r) => sum + r.value, 0);

  return (
    <div className={cn("text-sm", className)}>
      <div className="mb-1.5 flex items-center justify-between gap-3 text-[11px] font-medium uppercase tracking-wide text-zinc-500">
        <span>Name</span>
        <span className="flex gap-4">
          {secondaryLabel && <span className="w-16 text-right">{secondaryLabel}</span>}
          <span className="w-16 text-right">{valueLabel}</span>
        </span>
      </div>
      <ul className="space-y-[2px]">
        {visible.map((row) => {
          const width = Math.max(1.5, (row.value / max) * 100);
          const share = total > 0 ? row.value / total : null;
          const content = (
            <>
              <span
                aria-hidden
                className="absolute inset-y-0 left-0 rounded-[4px]"
                style={{ width: `${width}%`, background: SEQUENTIAL[150] }}
              />
              <span className="relative z-10 min-w-0 flex-1 truncate px-2 text-zinc-800">{row.label}</span>
              <span className="relative z-10 flex shrink-0 items-center gap-4 pr-2 tabular-nums">
                {secondaryLabel && <span className="w-16 text-right text-zinc-500">{row.secondary ?? "—"}</span>}
                <span className="w-16 text-right font-medium" style={{ color: CHART_INK.text }}>
                  {formatValue(row.value, format)}
                </span>
              </span>
            </>
          );
          const title = `${row.title ?? (typeof row.label === "string" ? row.label : row.key)}: ${formatValue(row.value, format)}${
            showShare && share !== null ? ` (${formatPercent(share)})` : ""
          }`;
          const classes = "relative flex h-8 items-center justify-between rounded-[4px] hover:bg-zinc-50";
          return (
            <li key={row.key}>
              {row.href ? (
                <Link href={row.href} title={title} className={cn(classes, "hover:ring-1 hover:ring-zinc-200")}>
                  {content}
                </Link>
              ) : (
                <div title={title} className={classes}>
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export interface ShareSegment {
  key: string;
  label: string;
  value: number;
  color: string;
}

/** Part-to-whole bar (e.g. device mix, new vs returning) with a value legend. */
export function ShareBar({ segments, format = "number", className }: { segments: ShareSegment[]; format?: ValueFormat; className?: string }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  if (total <= 0) return <p className={cn("py-4 text-center text-xs text-zinc-500", className)}>No data for this period yet.</p>;
  const shown = segments.filter((s) => s.value > 0);
  return (
    <div className={className}>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden" role="img" aria-label={shown.map((s) => `${s.label} ${formatPercent(s.value / total)}`).join(", ")}>
        {shown.map((s, i) => (
          <div
            key={s.key}
            title={`${s.label}: ${formatValue(s.value, format)} (${formatPercent(s.value / total)})`}
            className={cn("h-full", i === 0 && "rounded-l-[4px]", i === shown.length - 1 && "rounded-r-[4px]")}
            style={{ width: `${(s.value / total) * 100}%`, background: s.color }}
          />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-2">
        {segments.map((s) => (
          <li key={s.key} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-zinc-600">
              <span aria-hidden className="h-2.5 w-2.5 rounded-[3px]" style={{ background: s.color }} />
              {s.label}
            </span>
            <span className="tabular-nums text-zinc-900">
              {formatValue(s.value, format)} <span className="text-zinc-500">· {formatPercent(total ? s.value / total : 0)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
