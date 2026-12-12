"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { cn } from "@/lib/studio/cn";
import { RANGE_PRESETS } from "@/lib/studio/date-range";
import { StudioIcon } from "../icons";
import { LinkPending } from "./link-pending";
import { buttonClass } from "./primitives";

function useUpdateParams() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const update = (changes: Record<string, string | null | undefined>, opts: { resetPage?: boolean } = { resetPage: true }) => {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === undefined || value === "") next.delete(key);
      else next.set(key, value);
    }
    if (opts.resetPage) next.delete("page");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  return { params, update, pending };
}

/**
 * Tabs that link to sibling routes or query variants. A tab is active when
 * the path matches and every query key used by any tab has the same value
 * as in the tab's own link (absent keys must be absent), so unrelated
 * filters in the URL never light up several tabs at once.
 */
export function LinkTabs({ tabs, className }: { tabs: { label: string; href: string; count?: number; exact?: boolean }[]; className?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const parsed = tabs.map((tab) => {
    const [path, query] = tab.href.split("?");
    return { tab, path: path!, query: new URLSearchParams(query ?? "") };
  });
  const tabKeys = new Set(parsed.flatMap((p) => Array.from(p.query.keys())));
  return (
    <div className={cn("inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-zinc-200/70 bg-zinc-100/70 p-1", className)}>
      {parsed.map(({ tab, path, query }) => {
        const pathMatches = tab.exact === false ? pathname === path || pathname.startsWith(`${path}/`) : pathname === path;
        const active = pathMatches && Array.from(tabKeys).every((key) => (query.get(key) ?? null) === (params.get(key) ?? null));
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-[13px] font-medium transition-[background-color,color,box-shadow]",
              active
                ? "bg-white text-studio-ink shadow-[0_1px_2px_rgba(16,22,40,0.08),0_4px_10px_-6px_rgba(16,22,40,0.2)]"
                : "text-zinc-500 hover:bg-white/60 hover:text-zinc-800"
            )}
          >
            {tab.label}
            {typeof tab.count === "number" && (
              <span className={cn("rounded-full px-1.5 font-studio-mono text-[11px] tabular-nums", active ? "bg-studio-wash text-studio-ink" : "bg-zinc-200/70 text-zinc-600")}>
                {tab.count}
              </span>
            )}
            <LinkPending className="absolute right-1 top-1" />
          </Link>
        );
      })}
    </div>
  );
}

/** Debounced search box bound to a query parameter (default `q`). */
export function SearchInput({ param = "q", placeholder = "Search…", className }: { param?: string; placeholder?: string; className?: string }) {
  const { params, update, pending } = useUpdateParams();
  const [value, setValue] = useState(params.get(param) ?? "");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  return (
    <div className={cn("relative w-full sm:w-64", className)}>
      <StudioIcon name={pending ? "Loader2" : "Search"} className={cn("pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400", pending && "animate-spin")} />
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => {
          const next = e.target.value;
          setValue(next);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => update({ [param]: next.trim() || null }), 350);
        }}
        className="h-[38px] w-full rounded-xl border border-zinc-200 bg-white pl-9 pr-3 text-sm text-zinc-900 shadow-[0_1px_2px_rgba(16,22,40,0.04)] placeholder:text-zinc-400 transition-[border-color,box-shadow] hover:border-zinc-300 focus:border-studio focus:outline-none focus:ring-4 focus:ring-studio/15"
      />
    </div>
  );
}

/** Select bound to a query parameter. */
export function FilterSelect({
  param,
  options,
  allLabel = "All",
  label,
  className,
}: {
  param: string;
  options: { value: string; label: string }[];
  allLabel?: string;
  label: string;
  className?: string;
}) {
  const { params, update } = useUpdateParams();
  return (
    <select
      aria-label={label}
      value={params.get(param) ?? ""}
      onChange={(e) => update({ [param]: e.target.value || null })}
      className={cn(
        "h-[38px] rounded-xl border border-zinc-200 bg-white pl-3.5 pr-8 text-sm text-zinc-800 shadow-[0_1px_2px_rgba(16,22,40,0.04)] transition-[border-color,box-shadow] hover:border-zinc-300 focus:border-studio focus:outline-none focus:ring-4 focus:ring-studio/15",
        className
      )}
    >
      <option value="">{allLabel}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Today / Yesterday / 7 / 30 / 90 days / custom range, stored in the URL. */
export function DateRangeFilter({ defaultKey = "30d", className }: { defaultKey?: string; className?: string }) {
  const { params, update, pending } = useUpdateParams();
  const active = params.get("range") ?? defaultKey;
  const [customOpen, setCustomOpen] = useState(active === "custom");
  const [from, setFrom] = useState(params.get("from") ?? "");
  const [to, setTo] = useState(params.get("to") ?? "");

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      <div role="group" aria-label="Date range" className="inline-flex flex-wrap gap-0.5 rounded-xl border border-zinc-200/70 bg-zinc-100/70 p-1">
        {RANGE_PRESETS.map((preset) => (
          <button
            key={preset.key}
            type="button"
            aria-pressed={active === preset.key}
            onClick={() => {
              setCustomOpen(false);
              update({ range: preset.key === defaultKey ? null : preset.key, from: null, to: null });
            }}
            className={cn(
              "cursor-pointer rounded-lg px-3 py-1.5 text-xs font-medium transition-[background-color,color,box-shadow]",
              active === preset.key
                ? "bg-white text-studio-ink shadow-[0_1px_2px_rgba(16,22,40,0.08),0_4px_10px_-6px_rgba(16,22,40,0.2)]"
                : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
            )}
          >
            {preset.label.replace("Last ", "")}
          </button>
        ))}
        <button
          type="button"
          aria-pressed={active === "custom"}
          onClick={() => setCustomOpen((v) => !v)}
          className={cn(
            "flex cursor-pointer items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-[background-color,color,box-shadow]",
            active === "custom"
              ? "bg-white text-studio-ink shadow-[0_1px_2px_rgba(16,22,40,0.08),0_4px_10px_-6px_rgba(16,22,40,0.2)]"
              : "text-zinc-600 hover:bg-white/60 hover:text-zinc-900"
          )}
        >
          <StudioIcon name="Calendar" className="h-3.5 w-3.5" />
          Custom
        </button>
      </div>
      {customOpen && (
        <form
          className="flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (from && to) update({ range: "custom", from, to });
          }}
        >
          <input type="date" aria-label="From" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="h-8 rounded-lg border border-zinc-200 bg-white px-2 text-xs text-zinc-800 focus:border-studio focus:outline-none focus:ring-4 focus:ring-studio/15" />
          <span className="text-xs text-zinc-400">to</span>
          <input type="date" aria-label="To" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="h-8 rounded-lg border border-zinc-200 bg-white px-2 text-xs text-zinc-800 focus:border-studio focus:outline-none focus:ring-4 focus:ring-studio/15" />
          <button type="submit" disabled={!from || !to} className={buttonClass("secondary", "sm")}>
            Apply
          </button>
        </form>
      )}
      {pending && <StudioIcon name="Loader2" className="h-4 w-4 animate-spin text-zinc-400" />}
    </div>
  );
}

/** Live auto-refresh for real-time screens. */
export function AutoRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(true);
  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, seconds * 1000);
    return () => clearInterval(id);
  }, [enabled, seconds, router]);
  return (
    <button
      type="button"
      onClick={() => setEnabled((v) => !v)}
      className={buttonClass("secondary", "sm")}
      aria-pressed={enabled}
      title={enabled ? `Refreshing every ${seconds}s` : "Auto-refresh paused"}
    >
      <span className={cn("h-2 w-2 rounded-full", enabled ? "animate-pulse bg-studio" : "bg-zinc-300")} />
      {enabled ? "Live" : "Paused"}
    </button>
  );
}
