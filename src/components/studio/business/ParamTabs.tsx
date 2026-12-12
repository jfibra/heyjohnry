"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LinkPending } from "@/components/studio/ui/link-pending";
import { cn } from "@/lib/studio/cn";

/**
 * Tabs bound to one query parameter (e.g. ?status=sent). Unlike LinkTabs,
 * the "all" tab (value null) is only active when the parameter is absent.
 * Other query parameters except page are preserved.
 */
export function ParamTabs({
  param,
  tabs,
  label = "Filter",
  className,
}: {
  param: string;
  label?: string;
  tabs: { label: string; value: string | null; count?: number }[];
  className?: string;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const current = params.get(param);
  const hrefFor = (value: string | null) => {
    const next = new URLSearchParams(params.toString());
    next.delete("page");
    if (value) next.set(param, value);
    else next.delete(param);
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  };
  return (
    <nav aria-label={label} className={cn("inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-zinc-200/70 bg-zinc-100/70 p-1", className)}>
      {tabs.map((tab) => {
        const active = (tab.value ?? null) === current;
        return (
          <Link
            key={tab.value ?? "all"}
            href={hrefFor(tab.value)}
            aria-current={active ? "page" : undefined}
            scroll={false}
            className={cn(
              "relative flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-[background-color,color,box-shadow]",
              active ? "bg-white text-studio-ink shadow-[0_1px_2px_rgba(16,22,40,0.08),0_4px_10px_-6px_rgba(16,22,40,0.2)]" : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
            )}
          >
            {tab.label}
            {typeof tab.count === "number" && (
              <span className={cn("rounded-full px-1.5 font-studio-mono text-[11px] tabular-nums", active ? "bg-studio-wash text-studio-ink" : "bg-zinc-200/70 text-zinc-600")}>{tab.count}</span>
            )}
            <LinkPending className="absolute right-1 top-1" />
          </Link>
        );
      })}
    </nav>
  );
}
