import Link from "next/link";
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
    <nav aria-label={label} className="flex gap-1 overflow-x-auto border-b border-zinc-200">
      {tabs.map((tab) => (
        <Link
          key={tab.href + tab.label}
          href={tab.href}
          scroll={false}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
            tab.active ? "border-[#e40a2d] font-medium text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"
          )}
        >
          {tab.label}
          {typeof tab.count === "number" && (
            <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", tab.active ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600")}>
              {tab.count.toLocaleString()}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** Two-option segmented control rendered as links. */
export function Segmented({ label, options }: { label: string; options: { label: string; href: string; icon: StudioIconName; active: boolean }[] }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 shadow-sm">
      {options.map((o) => (
        <Link
          key={o.href}
          href={o.href}
          scroll={false}
          aria-current={o.active ? "page" : undefined}
          className={cn(
            "flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
            o.active ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
          )}
        >
          <StudioIcon name={o.icon} className="h-3.5 w-3.5" />
          {o.label}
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
        "inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-sm shadow-sm transition-colors",
        pressed ? "border-amber-300 bg-amber-50 font-medium text-amber-800" : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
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
          options={LEAD_SOURCES.map((s) => ({ value: s, label: LEAD_SOURCE_LABELS[s] }))}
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
            allTime ? "border-zinc-900 bg-zinc-900 text-white" : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-100"
          )}
        >
          All time
        </Link>
        <DateRangeFilter defaultKey="all" />
      </div>
    </div>
  );
}
