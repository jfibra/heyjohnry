import Link from "next/link";
import { cn } from "@/lib/studio/cn";
import { StudioIcon } from "../icons";

type SearchParams = Record<string, string | string[] | undefined>;

export function pageFromParams(sp: SearchParams, param = "page"): number {
  const raw = Array.isArray(sp[param]) ? sp[param]![0] : sp[param];
  const n = Number(raw);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : 1;
}

function hrefFor(basePath: string, sp: SearchParams, page: number, param: string) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (key === param || value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) next.append(key, v);
  }
  if (page > 1) next.set(param, String(page));
  const qs = next.toString();
  return qs ? `${basePath}?${qs}` : basePath;
}

/** Server-rendered pagination preserving the current filters. */
export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  searchParams,
  param = "page",
  className,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  searchParams: SearchParams;
  param?: string;
  className?: string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  const link = "inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-300 hover:text-studio-ink";
  const disabled = "pointer-events-none opacity-40";
  return (
    <div className={cn("flex items-center justify-between gap-3 border-t border-zinc-100 px-4 py-3 text-xs text-zinc-500", className)}>
      <span className="tabular-nums">
        {start.toLocaleString()}–{end.toLocaleString()} of {total.toLocaleString()}
      </span>
      <div className="flex items-center gap-2">
        <Link aria-disabled={page <= 1} className={cn(link, page <= 1 && disabled)} href={hrefFor(basePath, searchParams, page - 1, param)} scroll={false}>
          <StudioIcon name="ChevronLeft" className="h-3.5 w-3.5" /> Prev
        </Link>
        <span className="tabular-nums">
          {page} / {pages}
        </span>
        <Link aria-disabled={page >= pages} className={cn(link, page >= pages && disabled)} href={hrefFor(basePath, searchParams, page + 1, param)} scroll={false}>
          Next <StudioIcon name="ChevronRight" className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
