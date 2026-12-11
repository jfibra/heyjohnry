import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { likePattern, oneOf, param, type StudioPageProps } from "@/lib/studio/page";
import type { Proposal, ProposalStatus } from "@/lib/studio/types";
import { formatCurrency, formatDate, formatPercent, safeRatio } from "@/lib/studio/format";
import {
  PROPOSAL_SELECT,
  loadClientOptions,
  loadDefaultCurrency,
  loadOpportunityOptions,
  type ProposalWithRefs,
} from "@/lib/studio/queries/business";
import { buttonClass, Card, EmptyState, PageHeader, StatusBadge, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { SearchInput } from "@/components/studio/ui/filters";
import { ParamTabs } from "@/components/studio/business/ParamTabs";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import { StatCard } from "@/components/studio/ui/stat";
import { StudioIcon } from "@/components/studio/icons";
import { AWAITING_PROPOSAL_STATUSES, PROPOSAL_STATUSES, PROPOSAL_STATUS_LABELS, safeHttpUrl } from "@/components/studio/business/constants";
import { Money, sumMoney } from "@/components/studio/business/money";
import { businessToday, isPastDate } from "@/components/studio/business/dates";
import { NewProposalButton } from "@/components/studio/business/ProposalForm";
import { ProposalTransitions } from "./ProposalTransitions";
import { ValidUntil } from "./ValidUntil";
import { createProposal, deleteProposal } from "./actions";

export const metadata: Metadata = { title: "Proposals" };

const BASE = "/studio/business/proposals";
const PAGE_SIZE = 25;

type StatRow = Pick<Proposal, "status" | "amount" | "currency" | "valid_until">;

export default async function ProposalsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const status = oneOf(sp, "status", PROPOSAL_STATUSES);
  const q = param(sp, "q")?.trim() ?? "";
  const page = pageFromParams(sp);

  let query = supabase
    .from("proposals")
    .select(PROPOSAL_SELECT, { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  if (q) query = query.ilike("title", likePattern(q));

  const [listResult, statsResult, clients, opportunities, defaultCurrency] = await Promise.all([
    query.overrideTypes<ProposalWithRefs[], { merge: false }>(),
    supabase.from("proposals").select("status, amount, currency, valid_until").limit(10000).overrideTypes<StatRow[], { merge: false }>(),
    loadClientOptions(supabase),
    loadOpportunityOptions(supabase),
    loadDefaultCurrency(supabase),
  ]);
  if (listResult.error) throw new Error(`Proposals could not be loaded: ${listResult.error.message}`);
  if (statsResult.error) throw new Error(`Proposal totals could not be loaded: ${statsResult.error.message}`);
  const proposals = listResult.data ?? [];
  const all = statsResult.data ?? [];

  const today = businessToday();
  const counts = new Map<ProposalStatus, number>();
  for (const p of all) counts.set(p.status, (counts.get(p.status) ?? 0) + 1);
  const accepted = all.filter((p) => p.status === "accepted");
  const awaiting = all.filter((p) => p.status === "sent" || p.status === "viewed");
  const decided = (counts.get("accepted") ?? 0) + (counts.get("declined") ?? 0) + (counts.get("expired") ?? 0);
  const pastValidity = all.filter((p) => AWAITING_PROPOSAL_STATUSES.includes(p.status) && isPastDate(p.valid_until, today)).length;

  const newButton = <NewProposalButton action={createProposal} clients={clients} opportunities={opportunities} defaultCurrency={defaultCurrency} />;

  return (
    <>
      <PageHeader
        title="Proposals"
        description="Quotes and proposals you send to clients, from draft to accepted."
        breadcrumbs={[{ label: "Business" }, { label: "Proposals" }]}
        actions={newButton}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <ParamTabs
            param="status"
            label="Proposal status"
            className="min-w-0"
            tabs={[
              { label: "All", value: null, count: all.length },
              ...PROPOSAL_STATUSES.map((s) => ({ label: PROPOSAL_STATUS_LABELS[s], value: s, count: counts.get(s) ?? 0 })),
            ]}
          />
          <SearchInput placeholder="Search proposals…" />
        </div>
      </PageHeader>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Accepted value"
          icon="CheckCircle2"
          value={<Money totals={sumMoney(accepted, (p) => p.amount, (p) => p.currency)} fallbackCurrency={defaultCurrency} compact />}
          hint={`${accepted.length} accepted proposal${accepted.length === 1 ? "" : "s"}`}
        />
        <StatCard
          label="Awaiting response"
          icon="Send"
          value={<Money totals={sumMoney(awaiting, (p) => p.amount, (p) => p.currency)} fallbackCurrency={defaultCurrency} compact />}
          hint={`${awaiting.length} sent or viewed`}
        />
        <StatCard label="Acceptance rate" icon="TrendingUp" value={formatPercent(safeRatio(counts.get("accepted") ?? 0, decided), 0)} hint={decided ? `Of ${decided} decided (accepted, declined, expired)` : "No decided proposals yet"} />
        <StatCard label="Past validity date" icon="AlertTriangle" value={pastValidity} hint={pastValidity ? "Follow up, re-send or mark expired" : "Nothing has lapsed"} />
      </div>

      <Card>
        {proposals.length === 0 ? (
          all.length === 0 ? (
            <EmptyState
              icon="FileSignature"
              title="No proposals yet"
              description="Create a proposal for a client or an opportunity, then track it as you send it and get an answer."
              action={newButton}
            />
          ) : (
            <EmptyState icon="Search" title="No proposals match" description="Try another status tab or search term." />
          )
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Proposal</TH>
                <TH>Client / opportunity</TH>
                <TH align="right">Amount</TH>
                <TH>Status</TH>
                <TH>Sent</TH>
                <TH>Valid until</TH>
                <TH>
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {proposals.map((p) => {
                const doc = safeHttpUrl(p.document_url);
                const past = AWAITING_PROPOSAL_STATUSES.includes(p.status) && isPastDate(p.valid_until, today);
                return (
                  <TR key={p.id}>
                    <TD className="min-w-52">
                      <Link href={`${BASE}/${p.id}`} className="font-medium text-zinc-900 hover:text-[#e40a2d]">
                        {p.title}
                      </Link>
                      {doc && (
                        <a href={doc} target="_blank" rel="noopener noreferrer" className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900">
                          <StudioIcon name="ExternalLink" className="h-3 w-3" /> Document
                        </a>
                      )}
                    </TD>
                    <TD className="min-w-40 text-xs">
                      {p.client ? (
                        <Link href={`/studio/business/clients/${p.client.id}`} className="block text-zinc-700 hover:text-[#e40a2d]">
                          {p.client.company || p.client.name}
                        </Link>
                      ) : (
                        <span className="block text-zinc-400">No client</span>
                      )}
                      {p.opportunity && (
                        <Link href={`/studio/business/opportunities/${p.opportunity.id}`} className="block text-zinc-500 hover:text-zinc-900">
                          {p.opportunity.title}
                        </Link>
                      )}
                    </TD>
                    <TD align="right">{p.amount !== null ? formatCurrency(p.amount, p.currency) : <span className="text-zinc-400">—</span>}</TD>
                    <TD>
                      <StatusBadge status={p.status} label={PROPOSAL_STATUS_LABELS[p.status]} />
                    </TD>
                    <TD className="whitespace-nowrap text-xs text-zinc-600">{formatDate(p.sent_at)}</TD>
                    <TD className="whitespace-nowrap text-xs">
                      <ValidUntil date={p.valid_until} past={past} />
                    </TD>
                    <TD className="min-w-52">
                      <div className="flex items-center justify-between gap-2">
                        <ProposalTransitions id={p.id} title={p.title} status={p.status} pastValidity={past} />
                        <div className="ml-auto flex shrink-0 items-center gap-0.5">
                          <Link href={`${BASE}/${p.id}`} className={buttonClass("ghost", "icon", "h-7 w-7")} aria-label={`Edit ${p.title}`} title="Edit">
                            <StudioIcon name="Pencil" className="h-3.5 w-3.5" />
                          </Link>
                          <ActionButton
                            action={deleteProposal.bind(null, p.id, false)}
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-zinc-400 hover:text-red-600"
                            confirm={`Delete the proposal “${p.title}”? This cannot be undone.`}
                            title={`Delete ${p.title}`}
                          >
                            <StudioIcon name="Trash2" className="h-3.5 w-3.5" />
                          </ActionButton>
                        </div>
                      </div>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={listResult.count ?? 0} basePath={BASE} searchParams={sp} />
      </Card>
    </>
  );
}
