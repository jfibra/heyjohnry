import { cn } from "@/lib/studio/cn";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";

export type PillTone = "ok" | "warn" | "error" | "off" | "info";

const TONES: Record<PillTone, { icon: StudioIconName; className: string }> = {
  ok: { icon: "CheckCircle2", className: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  warn: { icon: "AlertTriangle", className: "bg-amber-50 text-amber-800 ring-amber-200" },
  error: { icon: "XCircle", className: "bg-red-50 text-red-700 ring-red-200" },
  off: { icon: "Minus", className: "bg-zinc-100 text-zinc-600 ring-zinc-200" },
  info: { icon: "Info", className: "bg-blue-50 text-blue-700 ring-blue-200" },
};

/** State indicator: always icon + text label, never colour alone. */
export function StatusPill({ tone, label, className }: { tone: PillTone; label: string; className?: string }) {
  const t = TONES[tone];
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset", t.className, className)}>
      <StudioIcon name={t.icon} className="h-3.5 w-3.5" />
      {label}
    </span>
  );
}

export const CHECK_STATUS: Record<"up" | "degraded" | "down", { tone: PillTone; label: string }> = {
  up: { tone: "ok", label: "Up" },
  degraded: { tone: "warn", label: "Degraded" },
  down: { tone: "error", label: "Down" },
};

export function CheckStatusPill({ status, className }: { status: string | null | undefined; className?: string }) {
  const s = status && status in CHECK_STATUS ? CHECK_STATUS[status as keyof typeof CHECK_STATUS] : { tone: "off" as const, label: "No data" };
  return <StatusPill tone={s.tone} label={s.label} className={className} />;
}
