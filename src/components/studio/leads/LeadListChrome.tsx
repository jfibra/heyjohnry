import Link from "next/link";
import { LinkPending } from "@/components/studio/ui/link-pending";
import { cn } from "@/lib/studio/cn";
import { StudioIcon, type StudioIconName } from "@/components/studio/icons";
import { DateRangeFilter, FilterSelect, SearchInput } from "@/components/studio/ui/filters";
import { LEAD_SOURCES } from "@/lib/studio/types";
import { LEAD_SOURCE_LABELS } from "./labels";

/**
 * Tabs whose active state is decided on the server, so links can carry the
 * other filters without every tab matching (LinkTabs compares query subsets).
 */
export function QueryTabs({ tabs, label }: { label: string; tabs: { label: string; href: string; count?: number; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-zinc-200/70 bg-zinc-100/70 p-1">
      {tabs.map((tab) => (
        <Link
          key={tab.href + tab.label}
          href={tab.href}
          scroll={false}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "relative flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-[background-color,color,box-shadow]",
            tab.active ? "bg-white text-studio-ink shadow-[0_1px_2px_rgba(16,22,40,0.08),0_4px_10px_-6px_rgba(16,22,40,0.2)]" : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
          )}
        >
          {tab.label}
          {typeof tab.count === "number" && (
            <span className={cn("rounded-full px-1.5 font-studio-mono text-[11px] tabular-nums", tab.active ? "bg-studio-wash text-studio-ink" : "bg-zinc-200/70 text-zinc-600")}>
              {tab.count.toLocaleString()}
            </span>
          )}
          <LinkPending className="absolute right-1 top-1" />
        </Link>
      ))}
    </nav>
  );
}

/** Two-option segmented control rendered as links. */
export function Segmented({ label, options }: { label: string; options: { label: string; href: string; icon: StudioIconName; active: boolean }[] }) {
  return (
    <div role="group" aria-label={label} className="inline-flex gap-0.5 rounded-xl border border-zinc-200/70 bg-zinc-100/70 p-1">
      {options.map((o) => (
        <Link
          key={o.href}
          href={o.href}
          scroll={false}
          aria-current={o.active ? "page" : undefined}
          className={cn(
            "relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-[background-color,color,box-shadow]",
            o.active ? "bg-white text-studio-ink shadow-[0_1px_2px_rgba(16,22,40,0.08),0_4px_10px_-6px_rgba(16,22,40,0.2)]" : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
          )}
        >
          <StudioIcon name={o.icon} className="h-3.5 w-3.5" />
          {o.label}
          <LinkPending className="absolute right-1 top-1" />
        </Link>
      ))}
    </div>
  );
}

/** A link that behaves like a toggle button (state lives in the URL). */
export function ToggleLink({ href, pressed, icon, children }: { href: string; pressed: boolean; icon: StudioIconName; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      scroll={false}
      className={cn(
        "inline-flex h-[38px] items-center gap-1.5 rounded-xl border px-3.5 text-sm shadow-[0_1px_2px_rgba(16,22,40,0.04)] transition-colors",
        pressed ? "border-amber-300 bg-amber-50 font-medium text-amber-800" : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:bg-zinc-50"
      )}
    >
      <StudioIcon name={icon} className={cn("h-4 w-4", pressed && "fill-amber-400 text-amber-500")} />
      {children}
      <span className="sr-only">{pressed ? "(on)" : "(off)"}</span>
    </Link>
  );
}

export function LeadFilterBar({
  showSort,
  priorityHref,
  priority,
  allTimeHref,
  allTime,
}: {
  showSort: boolean;
  priorityHref: string;
  priority: boolean;
  allTimeHref: string;
  allTime: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-zinc-100 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <SearchInput placeholder="Search name, email, company or message" className="sm:w-80" />
        <FilterSelect
          param="source"
          label="Source"
          allLabel="All sources"
          options={[
            { value: "tool", label: "Tool (all gated tools)" },
            ...LEAD_SOURCES.map((s) => ({ value: s, label: LEAD_SOURCE_LABELS[s] })),
          ]}
        />
        {showSort && (
          <FilterSelect
            param="sort"
            label="Sort"
            allLabel="Newest first"
            options={[
              { value: "oldest", label: "Oldest first" },
              { value: "follow_up", label: "Follow-up date" },
            ]}
          />
        )}
        <ToggleLink href={priorityHref} pressed={priority} icon="Star">
          Priority only
        </ToggleLink>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-zinc-500">Received</span>
        <Link
          href={allTimeHref}
          scroll={false}
          aria-current={allTime ? "true" : undefined}
          className={cn(
            "rounded-md border px-2.5 py-1 text-xs font-medium shadow-sm transition-colors",
            allTime ? "border-studio-soft bg-studio-wash text-studio-ink" : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100"
          )}
        >
          All time
        </Link>
        <DateRangeFilter defaultKey="all" />
      </div>
    </div>
  );
}
