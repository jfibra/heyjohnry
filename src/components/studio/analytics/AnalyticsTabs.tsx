import Link from "next/link";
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
    <nav aria-label="Analytics sections" className="flex gap-1 overflow-x-auto border-b border-zinc-200">
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={tab.key === "live" ? tab.href : hrefWithRange(tab.href, range)}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "-mb-px flex items-center whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
              isActive ? "border-[#e40a2d] font-medium text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
