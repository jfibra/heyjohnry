import Link from "next/link";
import { cn } from "@/lib/studio/cn";

/**
 * Server-rendered status tabs for the posts list. Unlike LinkTabs they keep
 * the current search/category filters and mark exactly one tab active.
 */
export function PostTabs({ tabs }: { tabs: { label: string; href: string; count: number; active: boolean }[] }) {
  return (
    <nav aria-label="Post status" className="flex gap-1 overflow-x-auto border-b border-zinc-200">
      {tabs.map((tab) => (
        <Link
          key={tab.label}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
            tab.active ? "border-[#e40a2d] font-medium text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"
          )}
        >
          {tab.label}
          <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", tab.active ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600")}>
            {tab.count}
          </span>
        </Link>
      ))}
    </nav>
  );
}
