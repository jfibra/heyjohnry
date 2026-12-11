import Link from "next/link";
import { formatDate } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { Card, CardHeader, StatusBadge } from "@/components/studio/ui/primitives";
import { StudioIcon } from "@/components/studio/icons";
import type { ProjectWithClient } from "@/lib/studio/queries/business";
import { PROJECT_STATUS_LABELS, STATUS_ACCENT } from "@/components/studio/business/constants";
import { dayNumber, monthLabel, shiftMonth } from "@/components/studio/business/dates";

const MAX_MONTHS = 24;

/**
 * Gantt-style view: one bar per project from start date to deadline across
 * months (HTML/CSS), with a today marker. Projects missing either date are
 * listed below the chart.
 */
export function ProjectTimeline({ projects, today }: { projects: ProjectWithClient[]; today: string }) {
  const visible = projects.filter((p) => p.status !== "cancelled");
  const dated = visible
    .filter((p): p is ProjectWithClient & { start_date: string; deadline: string } => Boolean(p.start_date && p.deadline))
    .sort((a, b) => a.start_date.localeCompare(b.start_date));
  const undated = visible.filter((p) => !p.start_date || !p.deadline);

  if (visible.length === 0) {
    return (
      <Card>
        <p className="px-5 py-10 text-center text-sm text-zinc-500">No active or completed projects to show on the timeline.</p>
      </Card>
    );
  }

  // Month window: earliest start → latest deadline (always including today), capped around today.
  const todayMonth = today.slice(0, 7);
  let first = todayMonth;
  let last = todayMonth;
  for (const p of dated) {
    if (p.start_date.slice(0, 7) < first) first = p.start_date.slice(0, 7);
    if (p.deadline.slice(0, 7) > last) last = p.deadline.slice(0, 7);
  }
  const months: string[] = [];
  for (let m = first; m <= last && months.length < 240; m = shiftMonth(m, 1)) months.push(m);
  let windowMonths = months;
  let clipped = false;
  if (months.length > MAX_MONTHS) {
    clipped = true;
    const start = shiftMonth(todayMonth, -6);
    windowMonths = Array.from({ length: MAX_MONTHS }, (_, i) => shiftMonth(start, i));
  }
  const windowStart = dayNumber(`${windowMonths[0]}-01`);
  const windowEnd = dayNumber(`${shiftMonth(windowMonths[windowMonths.length - 1]!, 1)}-01`);
  const span = windowEnd - windowStart;
  const pct = (day: number) => ((Math.min(Math.max(day, windowStart), windowEnd) - windowStart) / span) * 100;
  const todayPct = pct(dayNumber(today));
  const showYear = windowMonths.some((m) => m.slice(0, 4) !== todayMonth.slice(0, 4));

  return (
    <div className="space-y-6">
      {dated.length > 0 && (
        <Card>
          <CardHeader
            title="Timeline"
            description={`Start date → deadline for ${dated.length} project${dated.length === 1 ? "" : "s"}${clipped ? " · showing 6 months back to 18 months ahead" : ""}. Cancelled projects are hidden.`}
          />
          <div className="overflow-x-auto">
            <div className="min-w-[760px] px-5 py-4">
              {/* Month header */}
              <div className="flex">
                <div className="w-52 shrink-0" />
                <div className="relative h-6 flex-1 border-b border-zinc-200">
                  {windowMonths.map((m, i) => (
                    <span
                      key={m}
                      className="absolute top-0 whitespace-nowrap pl-1 text-[11px] text-zinc-500"
                      style={{ left: `${(i / windowMonths.length) * 100}%` }}
                    >
                      {monthLabel(m, "short", showYear && (i === 0 || m.endsWith("-01")))}
                    </span>
                  ))}
                </div>
              </div>
              {/* Rows */}
              <ul className="relative">
                {/* Month gridlines */}
                <li aria-hidden className="pointer-events-none absolute inset-y-0 left-52 right-0">
                  {windowMonths.map((m, i) => (
                    <span key={m} className="absolute inset-y-0 border-l border-zinc-100" style={{ left: `${(i / windowMonths.length) * 100}%` }} />
                  ))}
                </li>
                {dated.map((p) => {
                  const start = dayNumber(p.start_date);
                  const end = dayNumber(p.deadline) + 1;
                  const left = pct(start);
                  const width = Math.max(pct(end) - left, 0.6);
                  const open = p.status === "planning" || p.status === "in_progress" || p.status === "on_hold";
                  const late = open && p.deadline < today;
                  const outside = end <= windowStart || start >= windowEnd;
                  return (
                    <li key={p.id} className="relative flex items-center border-b border-zinc-100 last:border-0">
                      <div className="w-52 shrink-0 py-2 pr-3">
                        <Link href={`/studio/business/projects/${p.id}`} className="block truncate text-[13px] font-medium text-zinc-900 hover:text-[#e40a2d]">
                          {p.name}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <StatusBadge status={p.status} label={PROJECT_STATUS_LABELS[p.status]} />
                          {late && (
                            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-red-700">
                              <StudioIcon name="AlertTriangle" className="h-3 w-3" /> Overdue
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="relative h-12 flex-1">
                        {outside ? (
                          <span className="absolute inset-y-0 left-2 flex items-center text-[11px] text-zinc-400">Outside the visible window</span>
                        ) : (
                          <div
                            className={cn(
                              "absolute top-1/2 h-5 -translate-y-1/2 rounded-md",
                              p.status === "completed" && "opacity-60",
                              late && "ring-2 ring-red-500 ring-offset-1"
                            )}
                            style={{ left: `${left}%`, width: `${width}%`, background: STATUS_ACCENT[p.status] }}
                            title={`${p.name}: ${formatDate(p.start_date)} → ${formatDate(p.deadline)} (${PROJECT_STATUS_LABELS[p.status]})`}
                            role="img"
                            aria-label={`${p.name}, ${PROJECT_STATUS_LABELS[p.status]}, from ${formatDate(p.start_date)} to ${formatDate(p.deadline)}${late ? ", overdue" : ""}`}
                          />
                        )}
                      </div>
                    </li>
                  );
                })}
                {/* Today marker */}
                {dayNumber(today) >= windowStart && dayNumber(today) < windowEnd && (
                  <li aria-hidden className="pointer-events-none absolute inset-y-0 flex" style={{ left: `calc(13rem + (100% - 13rem) * ${todayPct / 100})` }}>
                    <span className="h-full border-l-2 border-dashed border-zinc-900/70" />
                    <span className="absolute -top-5 -translate-x-1/2 rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-medium text-white">Today</span>
                  </li>
                )}
              </ul>
              <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-600" aria-label="Legend">
                {(["planning", "in_progress", "on_hold", "completed"] as const).map((s) => (
                  <li key={s} className="flex items-center gap-1.5">
                    <span aria-hidden className="h-2.5 w-2.5 rounded-[3px]" style={{ background: STATUS_ACCENT[s] }} />
                    {PROJECT_STATUS_LABELS[s]}
                  </li>
                ))}
                <li className="flex items-center gap-1.5">
                  <span aria-hidden className="h-3 w-0 border-l-2 border-dashed border-zinc-900/70" /> Today
                </li>
              </ul>
            </div>
          </div>
        </Card>
      )}

      {undated.length > 0 && (
        <Card>
          <CardHeader title="Missing dates" description="Add a start date and a deadline to place these projects on the timeline." />
          <ul className="divide-y divide-zinc-100">
            {undated.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <div className="min-w-0">
                  <Link href={`/studio/business/projects/${p.id}`} className="text-sm font-medium text-zinc-900 hover:text-[#e40a2d]">
                    {p.name}
                  </Link>
                  <p className="text-xs text-zinc-500">
                    {p.start_date ? `Starts ${formatDate(p.start_date)}` : "No start date"} · {p.deadline ? `Due ${formatDate(p.deadline)}` : "No deadline"}
                  </p>
                </div>
                <StatusBadge status={p.status} label={PROJECT_STATUS_LABELS[p.status]} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
