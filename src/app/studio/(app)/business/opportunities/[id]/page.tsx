import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { formatCurrency, formatDate, formatDateTime, toNumber } from "@/lib/studio/format";
import {
  PROPOSAL_SELECT,
  loadClientOptions,
  loadDefaultCurrency,
  loadLeadOptions,
  loadOpenFollowUps,
  loadOpportunity,
  type ProposalWithRefs,
} from "@/lib/studio/queries/business";
import { Card, CardBody, CardHeader, EmptyState, KeyValue, Notice, PageHeader, StatusBadge } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { StudioIcon } from "@/components/studio/icons";
import { OPEN_STAGES, PROPOSAL_STATUS_LABELS, STAGE_LABELS } from "@/components/studio/business/constants";
import { OpportunityForm } from "@/components/studio/business/OpportunityForm";
import { NewProposalButton } from "@/components/studio/business/ProposalForm";
import { NewProjectButton } from "@/components/studio/business/ProjectForm";
import { FollowUpsPanel } from "@/components/studio/business/FollowUpsPanel";
import { businessToday, isPastDate } from "@/components/studio/business/dates";
import { idSchema } from "@/components/studio/business/validation";
import { createProposal } from "../../proposals/actions";
import { createProject } from "../../projects/actions";
import { deleteOpportunity, updateOpportunity } from "../actions";

export const metadata: Metadata = { title: "Opportunity" };

export default async function OpportunityPage({ params }: StudioPageProps<{ id: string }>) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const opportunity = await loadOpportunity(supabase, id);
  if (!opportunity) notFound();

  const [clients, leads, followUps, proposalsResult, defaultCurrency] = await Promise.all([
    loadClientOptions(supabase),
    loadLeadOptions(supabase, opportunity.lead_id),
    loadOpenFollowUps(supabase, "opportunity_id", id),
    supabase.from("proposals").select(PROPOSAL_SELECT).eq("opportunity_id", id).order("created_at", { ascending: false }).overrideTypes<ProposalWithRefs[], { merge: false }>(),
    loadDefaultCurrency(supabase),
  ]);
  if (proposalsResult.error) throw new Error(`Proposals could not be loaded: ${proposalsResult.error.message}`);
  const proposals = proposalsResult.data ?? [];

  const isOpen = OPEN_STAGES.includes(opportunity.stage);
  const value = opportunity.estimated_value !== null ? toNumber(opportunity.estimated_value) : null;
  const pastClose = isOpen && isPastDate(opportunity.expected_close_date, businessToday());

  return (
    <>
      <PageHeader
        title={opportunity.title}
        breadcrumbs={[{ label: "Business" }, { label: "Opportunities", href: "/studio/business/opportunities" }, { label: opportunity.title }]}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={opportunity.stage} label={STAGE_LABELS[opportunity.stage]} />
            {value !== null && <span className="font-medium tabular-nums text-zinc-900">{formatCurrency(value, opportunity.currency)}</span>}
            <span className="tabular-nums">{opportunity.probability}% probability</span>
          </span>
        }
        actions={
          opportunity.stage === "won" ? (
            <NewProjectButton
              action={createProject}
              clients={clients}
              defaultCurrency={opportunity.currency}
              defaults={{
                clientId: opportunity.client_id,
                name: opportunity.title,
                budget: opportunity.estimated_value,
                currency: opportunity.currency,
                description: opportunity.requirements,
              }}
              label="Start project"
            />
          ) : undefined
        }
      />

      {pastClose && (
        <Notice tone="warning" title="Past the expected close date" className="mb-6">
          Expected to close on {formatDate(opportunity.expected_close_date)}. Update the date, move the stage, or add a follow-up.
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Details" />
            <CardBody>
              <OpportunityForm
                key={opportunity.updated_at}
                action={updateOpportunity.bind(null, opportunity.id)}
                opportunity={opportunity}
                clients={clients}
                leads={leads}
                submitLabel="Save opportunity"
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Proposals"
              description="Quotes sent for this opportunity."
              actions={
                <NewProposalButton
                  action={createProposal}
                  clients={clients}
                  opportunities={[{ value: opportunity.id, label: opportunity.title }]}
                  defaultCurrency={defaultCurrency}
                  defaults={{
                    clientId: opportunity.client_id,
                    opportunityId: opportunity.id,
                    title: opportunity.title,
                    amount: opportunity.estimated_value,
                    currency: opportunity.currency,
                  }}
                  label="New proposal"
                  variant="secondary"
                  size="sm"
                />
              }
            />
            {proposals.length === 0 ? (
              <EmptyState icon="FileSignature" title="No proposals yet" description="Create a proposal to send a quote for this opportunity." />
            ) : (
              <ul className="divide-y divide-zinc-100">
                {proposals.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <div className="min-w-0">
                      <Link href={`/studio/business/proposals/${p.id}`} className="text-sm font-medium text-zinc-900 hover:text-[#e40a2d]">
                        {p.title}
                      </Link>
                      <p className="text-xs text-zinc-500">{p.sent_at ? `Sent ${formatDate(p.sent_at)}` : `Created ${formatDate(p.created_at)}`}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm tabular-nums text-zinc-900">{p.amount !== null ? formatCurrency(p.amount, p.currency) : "—"}</span>
                      <StatusBadge status={p.status} label={PROPOSAL_STATUS_LABELS[p.status]} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Summary" />
            <CardBody>
              <KeyValue
                className="sm:grid-cols-1"
                items={[
                  {
                    label: "Client",
                    value: opportunity.client ? (
                      <Link href={`/studio/business/clients/${opportunity.client.id}`} className="hover:text-[#e40a2d]">
                        {opportunity.client.company || opportunity.client.name}
                      </Link>
                    ) : null,
                  },
                  {
                    label: "Lead",
                    value: opportunity.lead ? (
                      <Link href={`/studio/business/leads/${opportunity.lead.id}`} className="hover:text-[#e40a2d]">
                        {opportunity.lead.full_name}
                      </Link>
                    ) : null,
                  },
                  {
                    label: "Weighted value",
                    value: value !== null && isOpen ? <span className="tabular-nums">{formatCurrency((value * opportunity.probability) / 100, opportunity.currency)}</span> : null,
                  },
                  { label: "Expected close", value: opportunity.expected_close_date ? formatDate(opportunity.expected_close_date) : null },
                  { label: "Closed", value: opportunity.closed_at ? formatDateTime(opportunity.closed_at) : null },
                  { label: "Lost reason", value: opportunity.stage === "lost" ? opportunity.lost_reason : null },
                  { label: "Created", value: formatDate(opportunity.created_at) },
                ]}
              />
            </CardBody>
          </Card>

          <FollowUpsPanel followUps={followUps} link={{ opportunity_id: opportunity.id, client_id: opportunity.client_id }} />

          <Card>
            <CardHeader title="Delete opportunity" description="Linked proposals are kept but unlinked. Follow-ups attached to this opportunity are deleted." />
            <CardBody>
              <ActionButton
                action={deleteOpportunity.bind(null, opportunity.id)}
                variant="danger"
                size="sm"
                confirm={`Delete “${opportunity.title}”? Its proposals will be kept (unlinked) and its follow-ups deleted. This cannot be undone.`}
              >
                <StudioIcon name="Trash2" className="h-4 w-4" /> Delete opportunity
              </ActionButton>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
