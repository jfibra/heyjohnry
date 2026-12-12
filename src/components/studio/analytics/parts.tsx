import Link from "next/link";
import type { ReactNode } from "react";
import { LinkPending } from "@/components/studio/ui/link-pending";
import { cn } from "@/lib/studio/cn";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";
import { Notice } from "@/components/studio/ui";
import type { Loaded } from "@/lib/studio/queries/analytics";

/** Inline error for one widget; the rest of the page keeps working. */
export function WidgetError({ message, className }: { message: string; className?: string }) {
  return (
    <div role="alert" className={cn("m-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50/70 px-3 py-2.5 text-xs text-red-800", className)}>
      <StudioIcon name="AlertTriangle" className="mt-px h-3.5 w-3.5 shrink-0" />
      <span>
        {message} Refresh to try again — the failure was recorded in{" "}
        <Link href="/studio/developer/errors" className="font-medium underline underline-offset-2">
          Error Logs
        </Link>
        .
      </span>
    </div>
  );
}

/** Renders a loaded widget, or its inline error. */
export function Widget<T>({ result, children, className }: { result: Loaded<T>; children: (data: T) => ReactNode; className?: string }) {
  if (!result.ok) return <WidgetError message={result.error} className={className} />;
  return <>{children(result.data)}</>;
}

/** Server-rendered segmented links (filters that must not share state with LinkTabs). */
export function SegmentLinks({ items, label }: { items: { label: string; href: string; active: boolean; count?: number }[]; label: string }) {
  return (
    <nav aria-label={label} className="inline-flex flex-wrap gap-0.5 rounded-xl border border-zinc-200/70 bg-zinc-100/70 p-1">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          scroll={false}
          className={cn(
            "relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-[background-color,color,box-shadow]",
            item.active ? "bg-white text-studio-ink shadow-[0_1px_2px_rgba(16,22,40,0.08),0_4px_10px_-6px_rgba(16,22,40,0.2)]" : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
          )}
        >
          {item.label}
          {typeof item.count === "number" && <span className="font-studio-mono tabular-nums opacity-80">{item.count.toLocaleString("en-US")}</span>}
          <LinkPending className="absolute right-1 top-1" />
        </Link>
      ))}
    </nav>
  );
}

/** Shown on analytics screens when tracking is switched off in Settings. */
export function TrackingOffNotice({ enabled }: { enabled: boolean }) {
  if (enabled) return null;
  return (
    <Notice tone="warning" title="Website tracking is turned off" className="mb-6">
      No new visits are being recorded. Existing data is still shown. Turn tracking back on in{" "}
      <Link href="/studio/settings" className="font-medium underline underline-offset-2">
        Settings
      </Link>
      .
    </Notice>
  );
}

/** Small privacy footnote for anonymous analytics screens. */
export function PrivacyNote({ children, icon = "ShieldCheck" }: { children: ReactNode; icon?: StudioIconName }) {
  return (
    <p className="flex items-start gap-1.5 text-xs text-zinc-500">
      <StudioIcon name={icon} className="mt-px h-3.5 w-3.5 shrink-0 text-zinc-400" />
      <span>{children}</span>
    </p>
  );
}

/** "How data arrives" copy reused by empty analytics widgets. */
export const NO_TRAFFIC_HINT = "Data appears here as soon as visitors browse the public website with tracking enabled.";
