import Link from "next/link";
import { LinkPending } from "@/components/studio/ui/link-pending";
import { cn } from "@/lib/studio/cn";
import type { DateRange } from "@/lib/studio/date-range";
import { hrefWithRange } from "@/lib/studio/queries/analytics";

const TABS = [
  { key: "overview", label: "Overview", href: "/studio/analytics" },
  { key: "live", label: "Live", href: "/studio/analytics/live" },
  { key: "sources", label: "Sources", href: "/studio/analytics/sources" },
  { key: "geo", label: "Geography", href: "/studio/analytics/geo" },
  { key: "devices", label: "Devices", href: "/studio/analytics/devices" },
  { key: "pages", label: "Pages", href: "/studio/analytics/pages" },
  { key: "events", label: "Events", href: "/studio/analytics/events" },
  { key: "sessions", label: "Journeys", href: "/studio/analytics/sessions" },
] as const;

export type AnalyticsTabKey = (typeof TABS)[number]["key"];

/** Analytics sub-navigation; links keep the selected date range. */
export function AnalyticsTabs({ active, range }: { active: AnalyticsTabKey; range: Pick<DateRange, "key" | "fromDate" | "toDate"> | null }) {
  return (
    <nav aria-label="Analytics sections" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-zinc-200/70 bg-zinc-100/70 p-1">
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={tab.key === "live" ? tab.href : hrefWithRange(tab.href, range)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "relative flex h-8 items-center whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-[background-color,color,box-shadow]",
              isActive ? "bg-white text-studio-ink shadow-[0_1px_2px_rgba(16,22,40,0.08),0_4px_10px_-6px_rgba(16,22,40,0.2)]" : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
            )}
          >
            {tab.label}
            <LinkPending className="absolute right-1 top-1" />
          </Link>
        );
      })}
    </nav>
  );
}
