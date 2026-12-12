import Link from "next/link";
import { LinkPending } from "@/components/studio/ui/link-pending";
import { cn } from "@/lib/studio/cn";

/**
 * Server-rendered status tabs for the posts list. Unlike LinkTabs they keep
 * the current search/category filters and mark exactly one tab active.
 */
export function PostTabs({ tabs }: { tabs: { label: string; href: string; count: number; active: boolean }[] }) {
  return (
    <nav aria-label="Post status" className="inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-zinc-200/70 bg-zinc-100/70 p-1">
      {tabs.map((tab) => (
        <Link
          key={tab.label}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "relative flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-[background-color,color,box-shadow]",
            tab.active ? "bg-white text-studio-ink shadow-[0_1px_2px_rgba(16,22,40,0.08),0_4px_10px_-6px_rgba(16,22,40,0.2)]" : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
          )}
        >
          {tab.label}
          <span className={cn("rounded-full px-1.5 font-studio-mono text-[11px] tabular-nums", tab.active ? "bg-studio-wash text-studio-ink" : "bg-zinc-200/70 text-zinc-600")}>
            {tab.count}
          </span>
          <LinkPending className="absolute right-1 top-1" />
        </Link>
      ))}
    </nav>
  );
}
