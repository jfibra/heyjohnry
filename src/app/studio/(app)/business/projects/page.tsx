import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { likePattern, oneOf, param, type SearchParams, type StudioPageProps } from "@/lib/studio/page";
import type { ProjectFinancials, ProjectStatus } from "@/lib/studio/types";
import { formatCurrency, formatDate, toNumber } from "@/lib/studio/format";
import {
  PROJECT_SELECT,
  loadClientOptions,
  loadDefaultCurrency,
  loadFinancials,
  loadRevenue,
  type ProjectWithClient,
} from "@/lib/studio/queries/business";
import { Card, EmptyState, Meter, PageHeader, StatusBadge, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { SearchInput } from "@/components/studio/ui/filters";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import type { KanbanColumn } from "@/components/studio/ui/kanban";
import { StudioIcon } from "@/components/studio/icons";
import { ParamTabs } from "@/components/studio/business/ParamTabs";
import { NewProjectButton } from "@/components/studio/business/ProjectForm";
import {
  OPEN_PROJECT_STATUSES,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONE,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  STATUS_ACCENT,
} from "@/components/studio/business/constants";
import { addMoney, formatMoney, type MoneyTotals } from "@/components/studio/business/money";
import { businessToday, daysUntil } from "@/components/studio/business/dates";
import { ProjectBoard, type ProjectCardData } from "./ProjectBoard";
import { ProjectTimeline } from "./ProjectTimeline";
import { RevenuePanel, revenueCurrencies } from "./RevenuePanel";
import { createProject } from "./actions";

export const metadata: Metadata = { title: "Projects" };

const BASE = "/studio/business/projects";
const PAGE_SIZE = 50;

type DeadlineState = ProjectCardData["deadlineState"];

function deadlineState(p: { status: ProjectStatus; deadline: string | null }, today: string): DeadlineState {
  if (!p.deadline) return "none";
  if (!OPEN_PROJECT_STATUSES.includes(p.status)) return "ok";
  const days = daysUntil(p.deadline, today);
  if (days < 0) return "overdue";
  return days <= 7 ? "soon" : "ok";
}

function hrefWith(sp: SearchParams, changes: Record<string, string | null>): string {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(sp)) {
    if (value === undefined || key === "page") continue;
    for (const v of Array.isArray(value) ? value : [value]) next.append(key, v);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) next.delete(key);
    else next.set(key, value);
  }
  const qs = next.toString();
  return qs ? `${BASE}?${qs}` : BASE;
}

export default async function ProjectsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const view = oneOf(sp, "view", ["board", "list", "timeline"] as const, "board")!;
  const sort = oneOf(sp, "sort", ["deadline", "-deadline"] as const);
  const q = param(sp, "q")?.trim() ?? "";
  const page = pageFromParams(sp);

  let query = supabase.from("client_projects").select(PROJECT_SELECT, { count: "exact" });
  if (q) query = query.ilike("name", likePattern(q));
  if (view === "list") {
    query = sort
      ? query.order("deadline", { ascending: sort === "deadline", nullsFirst: false }).order("created_at", { ascending: false })
      : query.order("created_at", { ascending: false });
    query = query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  } else {
    query = query.order("board_order", { ascending: true }).order("deadline", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false }).limit(500);
  }

  const [projectsResult, financials, revenue, clients, defaultCurrency, totalResult] = await Promise.all([
    query.overrideTypes<ProjectWithClient[], { merge: false }>(),
    loadFinancials(supabase),
    loadRevenue(supabase),
    loadClientOptions(supabase),
    loadDefaultCurrency(supabase),
    supabase.from("client_projects").select("id", { count: "exact", head: true }),
  ]);
  if (projectsResult.error) throw new Error(`Projects could not be loaded: ${projectsResult.error.message}`);
  const projects = projectsResult.data ?? [];
  const finById = new Map<string, ProjectFinancials>(financials.map((f) => [f.project_id, f]));
  const today = businessToday();

  const currencies = revenueCurrencies(revenue, financials, defaultCurrency);
  const currency = oneOf(sp, "currency", currencies) ?? currencies[0]!;

  const newButton = <NewProjectButton action={createProject} clients={clients} defaultCurrency={defaultCurrency} />;
  const noProjects = (totalResult.count ?? 0) === 0;

  return (
    <>
      <PageHeader
        title="Projects"
        description="Client work from planning to delivery, with deadlines, budgets and payments."
        breadcrumbs={[{ label: "Business" }, { label: "Projects" }]}
        actions={newButton}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <ParamTabs
            param="view"
            label="View"
            tabs={[
              { label: "Board", value: null },
              { label: "List", value: "list" },
              { label: "Timeline", value: "timeline" },
            ]}
          />
          <SearchInput placeholder="Search projects…" />
        </div>
      </PageHeader>

      <div className="space-y-6">
        {noProjects ? (
          <Card>
            <EmptyState
              icon="Briefcase"
              title="No client projects yet"
              description="Create a project for each engagement (or start one from a won opportunity). Add milestones and a payment schedule to track delivery and revenue."
              action={newButton}
            />
          </Card>
        ) : projects.length === 0 ? (
          <Card>
            <EmptyState icon="Search" title="No projects match your search" description="Try a different project name." />
          </Card>
        ) : view === "board" ? (
          <Board projects={projects} finById={finById} today={today} />
        ) : view === "timeline" ? (
          <ProjectTimeline projects={projects} today={today} />
        ) : (
          <Card>
            <Table>
              <THead>
                <tr>
                  <TH>Project</TH>
                  <TH>Client</TH>
                  <TH>Status</TH>
                  <TH>Payment</TH>
                  <TH aria-sort={sort === "deadline" ? "ascending" : sort === "-deadline" ? "descending" : "none"}>
                    <Link
                      href={hrefWith(sp, { sort: sort === "deadline" ? "-deadline" : "deadline" })}
                      scroll={false}
                      className="inline-flex items-center gap-1 uppercase hover:text-zinc-900"
                    >
                      Deadline
                      <StudioIcon name={sort === "-deadline" ? "ArrowDown" : sort === "deadline" ? "ArrowUp" : "ChevronDown"} className="h-3 w-3" />
                      <span className="sr-only">
                        {sort === "deadline" ? "sorted earliest first, select to sort latest first" : "select to sort by deadline"}
                      </span>
                    </Link>
                  </TH>
                  <TH align="right">Budget</TH>
                  <TH className="min-w-40">Paid</TH>
                  <TH align="right">Outstanding</TH>
                </tr>
              </THead>
              <TBody>
                {projects.map((p) => {
                  const f = finById.get(p.id);
                  const budget = toNumber(f?.budget ?? p.budget);
                  const paid = toNumber(f?.paid_total);
                  const state = deadlineState(p, today);
                  return (
                    <TR key={p.id}>
                      <TD className="min-w-48">
                        <Link href={`${BASE}/${p.id}`} className="font-medium text-zinc-900 hover:text-[#e40a2d]">
                          {p.name}
                        </Link>
                        {p.technologies.length > 0 && <p className="truncate text-xs text-zinc-500">{p.technologies.slice(0, 4).join(" · ")}</p>}
                      </TD>
                      <TD className="min-w-36 text-xs">
                        {p.client ? (
                          <Link href={`/studio/business/clients/${p.client.id}`} className="hover:text-[#e40a2d]">
                            {p.client.company || p.client.name}
                          </Link>
                        ) : (
                          <span className="text-zinc-400">No client</span>
                        )}
                      </TD>
                      <TD>
                        <StatusBadge status={p.status} label={PROJECT_STATUS_LABELS[p.status]} />
                      </TD>
                      <TD>
                        <StatusBadge status={PAYMENT_STATUS_TONE[p.payment_status]} label={PAYMENT_STATUS_LABELS[p.payment_status]} />
                      </TD>
                      <TD className="whitespace-nowrap text-xs">
                        <DeadlineLabel deadline={p.deadline} state={state} />
                      </TD>
                      <TD align="right">{budget > 0 ? formatCurrency(budget, p.currency) : <span className="text-zinc-400">—</span>}</TD>
                      <TD>
                        <p className="mb-1 text-xs tabular-nums text-zinc-600">{formatCurrency(paid, p.currency)}</p>
                        {budget > 0 && <Meter value={paid} max={budget} tone="green" />}
                      </TD>
                      <TD align="right">{f ? formatCurrency(f.outstanding, p.currency) : "—"}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
            <Pagination page={page} pageSize={PAGE_SIZE} total={projectsResult.count ?? 0} basePath={BASE} searchParams={sp} />
          </Card>
        )}

        <RevenuePanel revenue={revenue} financials={financials} currency={currency} currencies={currencies} />
      </div>
    </>
  );
}

function DeadlineLabel({ deadline, state }: { deadline: string | null; state: DeadlineState }) {
  if (!deadline) return <span className="text-zinc-400">—</span>;
  if (state === "overdue" || state === "soon") {
    return (
      <span className={`inline-flex items-center gap-1 font-medium ${state === "overdue" ? "text-red-700" : "text-amber-700"}`}>
        <StudioIcon name={state === "overdue" ? "AlertTriangle" : "AlarmClock"} className="h-3.5 w-3.5" />
        {formatDate(deadline)} · {state === "overdue" ? "Overdue" : "Due soon"}
      </span>
    );
  }
  return <span className="text-zinc-600">{formatDate(deadline)}</span>;
}

function Board({ projects, finById, today }: { projects: ProjectWithClient[]; finById: Map<string, ProjectFinancials>; today: string }) {
  const budgets = new Map<ProjectStatus, MoneyTotals>();
  for (const p of projects) {
    const totals = budgets.get(p.status) ?? {};
    if (p.budget !== null) addMoney(totals, p.currency, p.budget);
    budgets.set(p.status, totals);
  }
  const columns: KanbanColumn[] = PROJECT_STATUSES.map((status) => ({
    id: status,
    title: PROJECT_STATUS_LABELS[status],
    accent: STATUS_ACCENT[status],
    footer: (
      <div className="flex justify-between gap-2">
        <span>Budget</span>
        <span className="text-right font-medium tabular-nums text-zinc-900">{budgets.has(status) ? formatMoney(budgets.get(status)!, "USD", { compact: true }) : "—"}</span>
      </div>
    ),
  }));

  const items: ProjectCardData[] = projects.map((p) => {
    const f = finById.get(p.id);
    const budget = toNumber(f?.budget ?? p.budget);
    const paid = toNumber(f?.paid_total);
    return {
      id: p.id,
      column: p.status,
      name: p.name,
      clientName: p.client ? p.client.company || p.client.name : null,
      deadlineLabel: p.deadline ? formatDate(p.deadline) : null,
      deadlineState: deadlineState(p, today),
      budget,
      paid,
      budgetLabel: budget > 0 ? formatCurrency(budget, p.currency) : null,
      paidLabel: formatCurrency(paid, p.currency),
      paymentTone: PAYMENT_STATUS_TONE[p.payment_status],
      paymentLabel: PAYMENT_STATUS_LABELS[p.payment_status],
      hasOverduePayments: toNumber(f?.overdue_total) > 0,
    };
  });

  return <ProjectBoard columns={columns} items={items} />;
}
