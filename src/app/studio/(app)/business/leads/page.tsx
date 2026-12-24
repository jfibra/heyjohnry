import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { oneOf, type StudioPageProps } from "@/lib/studio/page";
import { formatDateTime, timeAgo } from "@/lib/studio/format";
import { cn } from "@/lib/studio/cn";
import { readSetting } from "@/lib/settings/server";
import {
  BOARD_LIMIT,
  LEAD_FILTER_PARAMS,
  fetchBoardLeads,
  fetchLeadPage,
  fetchLeadStatusCounts,
  parseLeadFilters,
  withParams,
  type LeadListRow,
} from "@/lib/studio/queries/leads";
import { LEAD_STATUSES } from "@/lib/studio/types";
import { StudioIcon } from "@/components/studio/icons";
import { Card, EmptyState, Notice, PageHeader, StatusBadge, Table, TBody, TD, TH, THead, TR, buttonClass } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import { BOARD_STATUSES, LEAD_STATUS_ACCENTS, LEAD_STATUS_LABELS, budgetDisplay, isOpenStatus, leadSourceLabel, sumBudgets } from "@/components/studio/leads/labels";
import { dayBoundaries, dueLabel, type DayBoundaries } from "@/components/studio/leads/due";
import { LeadFilterBar, QueryTabs, Segmented } from "@/components/studio/leads/LeadListChrome";
import { NewLeadButton } from "@/components/studio/leads/LeadForms";
import { LeadBoard, type BoardLead } from "@/components/studio/leads/LeadBoard";
import { createLead, setLeadStatus, toggleLeadPriority } from "./actions";

export const metadata: Metadata = { title: "Leads & Inquiries" };

const PAGE_SIZE = 25;
const BASE = "/studio/business/leads";
const LINK_PARAMS = [...LEAD_FILTER_PARAMS, "view"] as const;

export default async function LeadsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const view = oneOf(sp, "view", ["table", "board"] as const, "table")!;
  const filters = parseLeadFilters(sp);
  const page = pageFromParams(sp);
  const bounds = dayBoundaries();
  const hasFilters = Boolean(filters.q || filters.source || filters.priority || filters.range);

  const [business, counts, list, board] = await Promise.all([
    readSetting("business", supabase),
    view === "table" ? fetchLeadStatusCounts(supabase, filters) : null,
    view === "table" ? fetchLeadPage(supabase, filters, page, PAGE_SIZE) : null,
    view === "board" ? fetchBoardLeads(supabase, filters) : null,
  ]);

  const openTotal = counts ? LEAD_STATUSES.filter((s) => s !== "archived").reduce((sum, s) => sum + counts[s], 0) : 0;
  const href = (changes: Record<string, string | null>) => `${BASE}${withParams(sp, changes, LINK_PARAMS)}`;
  const exportHref = `${BASE}/export${withParams(sp, view === "board" ? { status: null } : {}, LEAD_FILTER_PARAMS)}`;

  return (
    <>
      <PageHeader
        title="Leads & Inquiries"
        description="Every inquiry from the website contact form, plus leads you add yourself. Track each one from first contact to won or lost."
        actions={
          <>
            <a href={exportHref} className={buttonClass("secondary", "sm")} download>
              <StudioIcon name="Download" className="h-4 w-4" /> Export CSV
            </a>
            <NewLeadButton
              action={createLead}
              options={{
                projectTypes: business.preferred_project_types,
                budgetOptions: business.budget_options,
                timelineOptions: business.timeline_options,
                defaultCurrency: business.default_currency || "USD",
              }}
            />
          </>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Segmented
            label="View"
            options={[
              { label: "Table", icon: "Table2", href: href({ view: null }), active: view === "table" },
              { label: "Board", icon: "KanbanSquare", href: href({ view: "board", status: null, sort: null }), active: view === "board" },
            ]}
          />
          {view === "board" && <p className="text-xs text-zinc-500">Drag a card or use its “Move to” menu to change the status. Archived leads are hidden.</p>}
        </div>
        {counts && (
          <QueryTabs
            label="Lead status"
            tabs={[
              { label: "All", href: href({ status: null }), count: openTotal, active: !filters.status },
              ...LEAD_STATUSES.map((s) => ({ label: LEAD_STATUS_LABELS[s], href: href({ status: s }), count: counts[s], active: filters.status === s })),
            ]}
          />
        )}
      </PageHeader>

      <Card className={view === "board" ? "mb-4" : undefined}>
        <LeadFilterBar
          showSort={view === "table"}
          priority={filters.priority}
          priorityHref={href({ priority: filters.priority ? null : "1" })}
          allTime={!filters.range}
          allTimeHref={href({ range: null, from: null, to: null })}
        />
        {list && (
          <>
            {list.rows.length === 0 ? (
              <ListEmpty hasFilters={hasFilters || !!filters.status} clearHref={`${BASE}`} />
            ) : (
              <LeadTable rows={list.rows} bounds={bounds} />
            )}
            <Pagination page={page} pageSize={PAGE_SIZE} total={list.total} basePath={BASE} searchParams={sp} />
          </>
        )}
      </Card>

      {board && (
        <>
          {board.total > BOARD_LIMIT && (
            <Notice tone="info" className="mb-4">
              Showing the {BOARD_LIMIT.toLocaleString()} most recent of {board.total.toLocaleString()} leads. Use the search or filters to narrow the board.
            </Notice>
          )}
          {board.total === 0 ? (
            <Card>
              <ListEmpty hasFilters={hasFilters} clearHref={`${BASE}?view=board`} />
            </Card>
          ) : (
            <LeadBoard
              onMove={setLeadStatus}
              columns={BOARD_STATUSES.map((status) => {
                const rows = board.rows.filter((r) => r.status === status);
                const sum = sumBudgets(rows);
                return {
                  id: status,
                  title: LEAD_STATUS_LABELS[status],
                  accent: LEAD_STATUS_ACCENTS[status],
                  footer: (
                    <span className="tabular-nums">
                      {rows.length} {rows.length === 1 ? "lead" : "leads"}
                      {sum ? ` · ${sum}` : ""}
                    </span>
                  ),
                };
              })}
              items={board.rows.map((row) => toBoardLead(row, bounds))}
            />
          )}
        </>
      )}
    </>
  );
}

function toBoardLead(row: LeadListRow, bounds: DayBoundaries): BoardLead {
  const due = row.follow_up_at && isOpenStatus(row.status) ? dueLabel(row.follow_up_at, bounds) : null;
  return {
    id: row.id,
    column: row.status,
    full_name: row.full_name,
    company: row.company,
    project_type: row.project_type,
    budget: budgetDisplay(row),
    is_priority: row.is_priority,
    followUp: due ? { label: due.label, state: due.bucket === "overdue" ? "overdue" : due.bucket === "today" ? "today" : "upcoming" } : null,
    received: timeAgo(row.created_at, bounds.now),
    receivedTitle: formatDateTime(row.created_at),
    notificationFailed: row.notification_status === "failed",
  };
}

function ListEmpty({ hasFilters, clearHref }: { hasFilters: boolean; clearHref: string }) {
  if (hasFilters) {
    return (
      <EmptyState
        icon="Filter"
        title="No leads match these filters"
        description="Try a different search, status, source or date range."
        action={
          <Link href={clearHref} className={buttonClass("secondary", "sm")}>
            Clear filters
          </Link>
        }
      />
    );
  }
  return (
    <EmptyState
      icon="Inbox"
      title="No leads yet"
      description="Inquiries sent through the contact form on the website appear here automatically, with their source and visitor journey. Use “New lead” to add inquiries that arrive by email, referral or social media."
    />
  );
}

function FollowUpCell({ row, bounds }: { row: LeadListRow; bounds: DayBoundaries }) {
  if (!row.follow_up_at) return <span className="text-zinc-400">—</span>;
  if (!isOpenStatus(row.status)) {
    return <span className="text-zinc-400">{formatDateTime(row.follow_up_at)}</span>;
  }
  const due = dueLabel(row.follow_up_at, bounds);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap text-xs",
        due.bucket === "overdue" ? "font-medium text-red-700" : due.bucket === "today" ? "font-medium text-amber-700" : "text-zinc-600"
      )}
    >
      {(due.bucket === "overdue" || due.bucket === "today") && <StudioIcon name="AlarmClock" className="h-3.5 w-3.5 shrink-0" />}
      {due.label}
    </span>
  );
}

function LeadTable({ rows, bounds }: { rows: LeadListRow[]; bounds: DayBoundaries }) {
  return (
    <Table>
      <THead>
        <tr>
          <TH className="w-10 px-2">
            <span className="sr-only">Priority</span>
          </TH>
          <TH>Name / company</TH>
          <TH className="hidden lg:table-cell">Email</TH>
          <TH className="hidden md:table-cell">Project type</TH>
          <TH className="hidden md:table-cell" align="right">
            Budget
          </TH>
          <TH>Status</TH>
          <TH className="hidden xl:table-cell">Source</TH>
          <TH className="hidden sm:table-cell">Received</TH>
          <TH className="hidden md:table-cell">Follow-up</TH>
        </tr>
      </THead>
      <TBody>
        {rows.map((row) => {
          const budget = budgetDisplay(row);
          return (
            <TR key={row.id}>
              <TD className="px-2">
                <ActionButton
                  action={toggleLeadPriority.bind(null, row.id, !row.is_priority)}
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  title={row.is_priority ? `Remove priority from ${row.full_name}` : `Mark ${row.full_name} as priority`}
                >
                  <StudioIcon name="Star" className={cn("h-4 w-4", row.is_priority ? "fill-amber-400 text-amber-500" : "text-zinc-300")} />
                </ActionButton>
              </TD>
              <TD className="min-w-[180px]">
                <Link href={`${BASE}/${row.id}`} className="font-medium text-zinc-900 hover:text-studio">
                  {row.full_name}
                </Link>
                {row.company && <p className="text-xs text-zinc-500">{row.company}</p>}
                <p className="truncate text-xs text-zinc-500 lg:hidden">{row.email}</p>
                {row.notification_status === "failed" && (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-red-700">
                    <StudioIcon name="AlertTriangle" className="h-3 w-3" /> Email notification failed
                  </p>
                )}
                {row.follow_up_at && isOpenStatus(row.status) && (
                  <p className="mt-0.5 md:hidden">
                    <FollowUpCell row={row} bounds={bounds} />
                  </p>
                )}
              </TD>
              <TD className="hidden max-w-[220px] truncate lg:table-cell">
                <a href={`mailto:${row.email}`} className="text-zinc-700 hover:text-studio">
                  {row.email}
                </a>
              </TD>
              <TD className="hidden md:table-cell">{row.project_type ?? <span className="text-zinc-400">—</span>}</TD>
              <TD className="hidden whitespace-nowrap md:table-cell" align="right">
                {budget ?? <span className="text-zinc-400">—</span>}
              </TD>
              <TD>
                <StatusBadge status={row.status} label={LEAD_STATUS_LABELS[row.status]} />
              </TD>
              <TD className="hidden whitespace-nowrap text-xs xl:table-cell">
                <div>{row.tool_name || leadSourceLabel(row.source)}</div>
                {row.checked_domain && (
                  <div className="text-[11px] text-zinc-500">
                    {row.checked_domain}
                    {typeof row.result_score === "number"
                      ? ` · ${row.result_score}/100${row.result_grade ? ` (${row.result_grade})` : ""}`
                      : ""}
                  </div>
                )}
                {(row.consent_result || row.consent_marketing || row.unsubscribed_at) && (
                  <div className="mt-0.5 flex flex-wrap gap-1 text-[10px]">
                    {row.consent_result && (
                      <span className="rounded bg-emerald-50 px-1.5 py-0.5 font-medium text-emerald-700">Result OK</span>
                    )}
                    {row.consent_marketing && !row.unsubscribed_at && (
                      <span className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-700">Marketing OK</span>
                    )}
                    {row.unsubscribed_at && (
                      <span className="rounded bg-zinc-100 px-1.5 py-0.5 font-medium text-zinc-600">Unsubscribed</span>
                    )}
                  </div>
                )}
              </TD>
              <TD className="hidden whitespace-nowrap text-xs sm:table-cell">
                <time dateTime={row.created_at} title={formatDateTime(row.created_at)}>
                  {timeAgo(row.created_at, bounds.now)}
                </time>
              </TD>
              <TD className="hidden md:table-cell">
                <FollowUpCell row={row} bounds={bounds} />
              </TD>
            </TR>
          );
        })}
      </TBody>
    </Table>
  );
}
