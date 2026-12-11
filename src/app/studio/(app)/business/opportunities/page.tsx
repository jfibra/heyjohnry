import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { likePattern, oneOf, param, type StudioPageProps } from "@/lib/studio/page";
import type { Opportunity, OpportunityStage } from "@/lib/studio/types";
import { formatCurrency, formatDate, formatPercent, safeRatio, timeAgo, toNumber } from "@/lib/studio/format";
import {
  OPPORTUNITY_SELECT,
  loadClientOptions,
  loadDefaultCurrency,
  loadLeadOptions,
  type OpportunityWithRefs,
} from "@/lib/studio/queries/business";
import { Card, EmptyState, PageHeader, StatusBadge, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { SearchInput } from "@/components/studio/ui/filters";
import { ParamTabs } from "@/components/studio/business/ParamTabs";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import { StatCard } from "@/components/studio/ui/stat";
import type { KanbanColumn } from "@/components/studio/ui/kanban";
import { StudioIcon } from "@/components/studio/icons";
import { OPEN_STAGES, OPPORTUNITY_STAGES, STAGE_LABELS, STATUS_ACCENT } from "@/components/studio/business/constants";
import { Money, addMoney, formatMoney, sumMoney, type MoneyTotals } from "@/components/studio/business/money";
import { businessToday, isPastDate, monthKey, nowMs } from "@/components/studio/business/dates";
import { NewOpportunityButton } from "@/components/studio/business/OpportunityForm";
import { OpportunityBoard, type OpportunityCardData } from "./OpportunityBoard";
import { createOpportunity } from "./actions";

export const metadata: Metadata = { title: "Opportunities" };

const BASE = "/studio/business/opportunities";
const PAGE_SIZE = 50;

type StatRow = Pick<Opportunity, "stage" | "estimated_value" | "currency" | "probability" | "closed_at">;

const weighted = (o: Pick<Opportunity, "estimated_value" | "probability">) => (toNumber(o.estimated_value) * o.probability) / 100;

export default async function OpportunitiesPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const view = oneOf(sp, "view", ["board", "list"] as const, "board")!;
  const q = param(sp, "q")?.trim() ?? "";
  const page = pageFromParams(sp);

  let query = supabase
    .from("opportunities")
    .select(OPPORTUNITY_SELECT, { count: "exact" })
    .order("board_order", { ascending: true })
    .order("expected_close_date", { ascending: true, nullsFirst: false })
    .order("created_at", { ascending: false });
  if (q) query = query.ilike("title", likePattern(q));
  query = view === "list" ? query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1) : query.limit(1000);

  const [listResult, statsResult, clients, leads, defaultCurrency] = await Promise.all([
    query.overrideTypes<OpportunityWithRefs[], { merge: false }>(),
    supabase.from("opportunities").select("stage, estimated_value, currency, probability, closed_at").limit(10000).overrideTypes<StatRow[], { merge: false }>(),
    loadClientOptions(supabase),
    loadLeadOptions(supabase),
    loadDefaultCurrency(supabase),
  ]);
  if (listResult.error) throw new Error(`Opportunities could not be loaded: ${listResult.error.message}`);
  if (statsResult.error) throw new Error(`Pipeline totals could not be loaded: ${statsResult.error.message}`);
  const opportunities = listResult.data ?? [];
  const all = statsResult.data ?? [];

  // Summary (always over the whole pipeline, not the search result)
  const today = businessToday();
  const thisMonth = today.slice(0, 7);
  const open = all.filter((o) => OPEN_STAGES.includes(o.stage));
  const openTotal = sumMoney(open, (o) => o.estimated_value, (o) => o.currency);
  const weightedTotal = sumMoney(open, weighted, (o) => o.currency);
  const wonThisMonth = all.filter((o) => o.stage === "won" && o.closed_at && monthKey(o.closed_at) === thisMonth);
  const wonCount = all.filter((o) => o.stage === "won").length;
  const lostCount = all.filter((o) => o.stage === "lost").length;
  const winRate = safeRatio(wonCount, wonCount + lostCount);

  const newButton = <NewOpportunityButton action={createOpportunity} clients={clients} leads={leads} defaultCurrency={defaultCurrency} />;
  const empty = all.length === 0;

  return (
    <>
      <PageHeader
        title="Opportunities"
        description="Your sales pipeline from first conversation to won or lost. Drag cards between stages or use “Move to”."
        breadcrumbs={[{ label: "Business" }, { label: "Opportunities" }]}
        actions={newButton}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <ParamTabs
            param="view"
            label="View"
            tabs={[
              { label: "Board", value: null },
              { label: "List", value: "list" },
            ]}
          />
          <SearchInput placeholder="Search opportunities…" />
        </div>
      </PageHeader>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Open pipeline" icon="Target" value={<Money totals={openTotal} fallbackCurrency={defaultCurrency} compact />} hint={`${open.length} open deal${open.length === 1 ? "" : "s"}`} />
        <StatCard label="Weighted pipeline" icon="Gauge" value={<Money totals={weightedTotal} fallbackCurrency={defaultCurrency} compact />} hint="Value × probability" />
        <StatCard
          label="Won this month"
          icon="Award"
          value={<Money totals={sumMoney(wonThisMonth, (o) => o.estimated_value, (o) => o.currency)} fallbackCurrency={defaultCurrency} compact />}
          hint={`${wonThisMonth.length} deal${wonThisMonth.length === 1 ? "" : "s"} closed won`}
        />
        <StatCard label="Win rate" icon="TrendingUp" value={formatPercent(winRate, 0)} hint={wonCount + lostCount ? `${wonCount} won of ${wonCount + lostCount} closed` : "No closed deals yet"} />
      </div>

      {empty ? (
        <Card>
          <EmptyState
            icon="Target"
            title="Your pipeline is empty"
            description="Create an opportunity when a lead or client shows real interest in a project. Track its value, probability and expected close date here."
            action={newButton}
          />
        </Card>
      ) : view === "board" ? (
        <Board opportunities={opportunities} today={today} searching={Boolean(q)} />
      ) : (
        <Card>
          {opportunities.length === 0 ? (
            <EmptyState icon="Search" title="No opportunities match your search" description="Try a different title." />
          ) : (
            <Table>
              <THead>
                <tr>
                  <TH>Opportunity</TH>
                  <TH>Client</TH>
                  <TH>Stage</TH>
                  <TH align="right">Value</TH>
                  <TH align="right">Prob.</TH>
                  <TH align="right">Weighted</TH>
                  <TH>Expected close</TH>
                  <TH>Updated</TH>
                </tr>
              </THead>
              <TBody>
                {opportunities.map((o) => {
                  const isOpen = OPEN_STAGES.includes(o.stage);
                  const past = isOpen && isPastDate(o.expected_close_date, today);
                  return (
                    <TR key={o.id}>
                      <TD className="min-w-52">
                        <Link href={`${BASE}/${o.id}`} className="font-medium text-zinc-900 hover:text-[#e40a2d]">
                          {o.title}
                        </Link>
                        {o.lead && <p className="text-xs text-zinc-500">Lead: {o.lead.full_name}</p>}
                      </TD>
                      <TD className="min-w-36 text-xs">
                        {o.client ? (
                          <Link href={`/studio/business/clients/${o.client.id}`} className="hover:text-[#e40a2d]">
                            {o.client.company || o.client.name}
                          </Link>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </TD>
                      <TD>
                        <StatusBadge status={o.stage} label={STAGE_LABELS[o.stage]} />
                      </TD>
                      <TD align="right">{o.estimated_value !== null ? formatCurrency(o.estimated_value, o.currency) : <span className="text-zinc-400">—</span>}</TD>
                      <TD align="right">{o.probability}%</TD>
                      <TD align="right">{o.estimated_value !== null && isOpen ? formatCurrency(weighted(o), o.currency) : <span className="text-zinc-400">—</span>}</TD>
                      <TD className="whitespace-nowrap text-xs">
                        {o.expected_close_date ? (
                          <span className={past ? "inline-flex items-center gap-1 font-medium text-amber-700" : "text-zinc-600"}>
                            {past && <StudioIcon name="AlertTriangle" className="h-3.5 w-3.5" />}
                            {formatDate(o.expected_close_date)}
                            {past && <span>· Past due</span>}
                          </span>
                        ) : (
                          <span className="text-zinc-400">—</span>
                        )}
                      </TD>
                      <TD className="whitespace-nowrap text-xs text-zinc-500">{timeAgo(o.updated_at, nowMs())}</TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
          <Pagination page={page} pageSize={PAGE_SIZE} total={listResult.count ?? 0} basePath={BASE} searchParams={sp} />
        </Card>
      )}
    </>
  );
}

function Board({ opportunities, today, searching }: { opportunities: OpportunityWithRefs[]; today: string; searching: boolean }) {
  const totals = new Map<OpportunityStage, { total: MoneyTotals; weighted: MoneyTotals }>();
  for (const o of opportunities) {
    const t = totals.get(o.stage) ?? { total: {}, weighted: {} };
    if (o.estimated_value !== null) {
      addMoney(t.total, o.currency, o.estimated_value);
      addMoney(t.weighted, o.currency, weighted(o));
    }
    totals.set(o.stage, t);
  }

  const columns: KanbanColumn[] = OPPORTUNITY_STAGES.map((stage) => {
    const t = totals.get(stage);
    const closed = stage === "won" || stage === "lost";
    return {
      id: stage,
      title: STAGE_LABELS[stage],
      accent: STATUS_ACCENT[stage],
      footer: (
        <dl className="space-y-0.5">
          <div className="flex justify-between gap-2">
            <dt>Total</dt>
            <dd className="text-right font-medium tabular-nums text-zinc-900">{t ? formatMoney(t.total, "USD", { compact: true }) : "—"}</dd>
          </div>
          {!closed && (
            <div className="flex justify-between gap-2">
              <dt>Weighted</dt>
              <dd className="text-right tabular-nums">{t ? formatMoney(t.weighted, "USD", { compact: true }) : "—"}</dd>
            </div>
          )}
        </dl>
      ),
    };
  });

  const items: OpportunityCardData[] = opportunities.map((o) => {
    const isOpen = OPEN_STAGES.includes(o.stage);
    return {
      id: o.id,
      column: o.stage,
      title: o.title,
      clientName: o.client ? o.client.company || o.client.name : null,
      leadName: o.lead?.full_name ?? null,
      valueLabel: o.estimated_value !== null ? formatCurrency(o.estimated_value, o.currency) : null,
      probability: o.probability,
      weightedLabel: o.estimated_value !== null ? formatCurrency(weighted(o), o.currency) : null,
      closeLabel: o.expected_close_date ? formatDate(o.expected_close_date) : null,
      pastClose: isOpen && isPastDate(o.expected_close_date, today),
    };
  });

  return (
    <>
      {searching && (
        <p className="mb-3 text-xs text-zinc-500">
          Showing {items.length} matching deal{items.length === 1 ? "" : "s"}. Column totals reflect the search.
        </p>
      )}
      <OpportunityBoard columns={columns} items={items} />
    </>
  );
}
