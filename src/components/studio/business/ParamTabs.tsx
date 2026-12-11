"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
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
    <nav aria-label={label} className={cn("flex gap-1 overflow-x-auto border-b border-zinc-200", className)}>
      {tabs.map((tab) => {
        const active = (tab.value ?? null) === current;
        return (
          <Link
            key={tab.value ?? "all"}
            href={hrefFor(tab.value)}
            aria-current={active ? "page" : undefined}
            scroll={false}
            className={cn(
              "-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors",
              active ? "border-[#e40a2d] font-medium text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800"
            )}
          >
            {tab.label}
            {typeof tab.count === "number" && (
              <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", active ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600")}>{tab.count}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
