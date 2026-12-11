import { cn } from "@/lib/studio/cn";
import { CHANNEL_LABELS, countryFlag, countryName, humanize } from "@/lib/studio/format";
import { ENTITY_COLORS, SERIES } from "@/components/studio/charts";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";

/** Neutral swatch for "Unknown" / "Other" buckets (not a status or series colour). */
export const UNKNOWN_COLOR = "#a1a1aa";

/** Fixed colours per traffic metric so a metric keeps its colour across charts. */
export const METRIC_COLORS = {
  sessions: SERIES[0],
  pageviews: SERIES[1],
  visitors: SERIES[2],
} as const;

export const CHANNEL_ORDER = ["direct", "organic_search", "social", "referral", "campaign", "email", "internal"] as const;

export function channelLabel(key: string | null | undefined): string {
  if (!key) return "Unknown";
  return CHANNEL_LABELS[key] ?? humanize(key);
}

const DEVICE_LABELS: Record<string, string> = { desktop: "Desktop", mobile: "Mobile", tablet: "Tablet", unknown: "Unknown" };
const DEVICE_ICONS: Record<string, StudioIconName> = { desktop: "Monitor", mobile: "Smartphone", tablet: "Tablet" };

export function deviceLabel(key: string | null | undefined): string {
  if (!key) return "Unknown";
  return DEVICE_LABELS[key] ?? humanize(key);
}

export function deviceIcon(key: string | null | undefined): StudioIconName {
  return (key && DEVICE_ICONS[key]) || "MonitorSmartphone";
}

/** Entity colour for a channel / device / visitor type, neutral for unknowns. */
export function entityColor(key: string): string {
  return ENTITY_COLORS[key] ?? UNKNOWN_COLOR;
}

/** Flag + country name. Location is country/region level from the hosting edge. */
export function Country({ code, region, className }: { code: string | null | undefined; region?: string | null; className?: string }) {
  const name = countryName(code);
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)} title={region ? `${region}, ${name}` : name}>
      <span aria-hidden className="shrink-0 text-[15px] leading-none">
        {countryFlag(code)}
      </span>
      <span className="truncate">
        {name}
        {region && <span className="text-zinc-500"> · {region}</span>}
      </span>
    </span>
  );
}

/** Splits a "PH · Metro Manila" region breakdown key. */
export function regionParts(key: string): { country: string; region: string } {
  const [country, ...rest] = key.split(" · ");
  return { country: country ?? "??", region: rest.join(" · ") || "Unknown" };
}

export function Channel({ channel, referrer, className }: { channel: string | null | undefined; referrer?: string | null; className?: string }) {
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)}>
      <span aria-hidden className="h-2 w-2 shrink-0 rounded-[3px]" style={{ background: entityColor(channel ?? "") }} />
      <span className="truncate">
        {channelLabel(channel)}
        {referrer && <span className="text-zinc-500"> · {referrer}</span>}
      </span>
    </span>
  );
}

export function Device({ type, browser, os, className }: { type: string | null | undefined; browser?: string | null; os?: string | null; className?: string }) {
  const detail = [browser, os].filter(Boolean).join(" · ");
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-1.5", className)} title={[deviceLabel(type), detail].filter(Boolean).join(" — ")}>
      <StudioIcon name={deviceIcon(type)} className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
      <span className="truncate">
        {deviceLabel(type)}
        {detail && <span className="text-zinc-500"> · {detail}</span>}
      </span>
    </span>
  );
}

/** A site path in monospace, truncated with the full value on hover. */
export function PathText({ path, className }: { path: string | null | undefined; className?: string }) {
  if (!path) return <span className={cn("text-zinc-400", className)}>—</span>;
  return (
    <span className={cn("block truncate font-mono text-[12px] text-zinc-700", className)} title={path}>
      {path}
    </span>
  );
}

/** Only same-site absolute paths are linked to the public website. */
export function isSitePath(path: string | null | undefined): path is string {
  return !!path && path.startsWith("/") && !path.startsWith("//") && !path.includes("\\");
}

const DEVICE_ORDER = ["desktop", "mobile", "tablet"] as const;

/** Known entities first in their fixed order, then anything else by size. */
function ordered<T extends { key: string }>(rows: T[], order: readonly string[]): T[] {
  const known = order.map((k) => rows.find((r) => r.key === k)).filter((r): r is T => !!r);
  return [...known, ...rows.filter((r) => !order.includes(r.key))];
}

/** ShareBar segments for channels (entity colours, fixed order). */
export function channelSegments(rows: { key: string; sessions: number }[]) {
  return ordered(rows, CHANNEL_ORDER).map((r) => ({ key: r.key, label: channelLabel(r.key), value: r.sessions, color: entityColor(r.key) }));
}

/** ShareBar segments for device types (entity colours, fixed order). */
export function deviceSegments(rows: { key: string; sessions: number }[]) {
  return ordered(rows, DEVICE_ORDER).map((r) => ({ key: r.key, label: deviceLabel(r.key), value: r.sessions, color: entityColor(r.key) }));
}
