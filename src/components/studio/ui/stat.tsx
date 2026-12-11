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
      <div className="flex items-center justify-between gap-2">
        <p className="truncate text-xs font-medium text-zinc-500">{label}</p>
        {icon && <StudioIcon name={icon} className="h-4 w-4 shrink-0 text-zinc-400" />}
      </div>
      <p className="mt-2 font-[family-name:var(--font-outfit)] text-2xl font-semibold tabular-nums tracking-tight text-zinc-900">{value}</p>
      <div className="mt-1 flex min-h-4 flex-wrap items-center gap-x-2 text-[11px]">
        {change !== null ? <Delta change={change} invert={invert} /> : typeof previous === "number" && previous === 0 && current ? <span className="text-zinc-500">New this period</span> : null}
        {hint && <span className="text-zinc-500">{hint}</span>}
      </div>
    </>
  );
  const classes = cn("block rounded-xl border border-zinc-200 bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.04)]", href && "transition-colors hover:border-zinc-300", className);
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
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-medium",
        good === null ? "text-zinc-500" : good ? "text-[#087a1a]" : "text-[#c2302f]"
      )}
    >
      <StudioIcon name={flat ? "Minus" : change > 0 ? "ArrowUpRight" : "ArrowDownRight"} className="h-3 w-3" />
      {pct}
      <span className="font-normal text-zinc-500">{suffix}</span>
    </span>
  );
}
