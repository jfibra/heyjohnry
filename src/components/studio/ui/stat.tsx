import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/studio/cn";
import { percentChange } from "@/lib/studio/format";
import { StudioIcon, type StudioIconName } from "../icons";

/**
 * KPI tile: one headline number, an optional comparison with the previous
 * period (arrow + sign + label, never colour alone) and an optional hint.
 */
export function StatCard({
  label,
  value,
  current,
  previous,
  invert = false,
  hint,
  icon,
  href,
  className,
}: {
  label: string;
  value: ReactNode;
  /** Raw numbers for the period comparison. */
  current?: number;
  previous?: number;
  /** Lower is better (e.g. bounce rate, errors). */
  invert?: boolean;
  hint?: ReactNode;
  icon?: StudioIconName;
  href?: string;
  className?: string;
}) {
  const change = typeof current === "number" && typeof previous === "number" ? percentChange(current, previous) : null;
  const body = (
    <>
      <div className="flex items-start gap-3.5">
        {icon && (
          <span className="studio-stat-icon flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
            <StudioIcon name={icon} className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-zinc-500">{label}</p>
          <p className="mt-1 font-studio-display text-[26px] font-semibold leading-tight tabular-nums tracking-[-0.02em] text-zinc-900">{value}</p>
        </div>
      </div>
      <div className="mt-3 flex min-h-5 flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
        {change !== null ? <Delta change={change} invert={invert} /> : typeof previous === "number" && previous === 0 && current ? <span className="text-zinc-500">New this period</span> : null}
        {hint && <span className="text-zinc-500">{hint}</span>}
      </div>
    </>
  );
  const classes = cn(
    "studio-card studio-stat block p-[18px]",
    href && "transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-[0_22px_48px_-24px_rgba(16,22,40,0.3),0_2px_10px_rgba(16,22,40,0.06)]",
    className
  );
  return href ? (
    <Link href={href} className={classes}>
      {body}
    </Link>
  ) : (
    <div className={classes}>{body}</div>
  );
}

export function Delta({ change, invert = false, suffix = "vs prev." }: { change: number; invert?: boolean; suffix?: string }) {
  const flat = Math.abs(change) < 0.005;
  const good = flat ? null : invert ? change < 0 : change > 0;
  const pct = `${change > 0 ? "+" : change < 0 ? "−" : ""}${Math.abs(change * 100).toFixed(Math.abs(change) < 0.1 ? 1 : 0)}%`;
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={cn(
          "inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-studio-mono font-semibold",
          good === null ? "bg-zinc-100 text-zinc-600" : good ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
        )}
      >
        <StudioIcon name={flat ? "Minus" : change > 0 ? "ArrowUpRight" : "ArrowDownRight"} className="h-3 w-3" />
        {pct}
      </span>
      <span className="text-zinc-500">{suffix}</span>
    </span>
  );
}
