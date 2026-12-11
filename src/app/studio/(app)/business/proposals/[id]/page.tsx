import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/studio/format";
import { loadClientOptions, loadOpportunityOptions, loadProposal } from "@/lib/studio/queries/business";
import { Card, CardBody, CardHeader, KeyValue, PageHeader, StatusBadge } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { StudioIcon } from "@/components/studio/icons";
import { AWAITING_PROPOSAL_STATUSES, PROPOSAL_STATUS_LABELS, safeHttpUrl } from "@/components/studio/business/constants";
import { ProposalForm } from "@/components/studio/business/ProposalForm";
import { businessToday, isPastDate } from "@/components/studio/business/dates";
import { idSchema } from "@/components/studio/business/validation";
import { ProposalTransitions } from "../ProposalTransitions";
import { ValidUntil } from "../ValidUntil";
import { deleteProposal, updateProposal } from "../actions";

export const metadata: Metadata = { title: "Proposal" };

export default async function ProposalPage({ params }: StudioPageProps<{ id: string }>) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const [proposal, clients, opportunities] = await Promise.all([loadProposal(supabase, id), loadClientOptions(supabase), loadOpportunityOptions(supabase)]);
  if (!proposal) notFound();

  const past = AWAITING_PROPOSAL_STATUSES.includes(proposal.status) && isPastDate(proposal.valid_until, businessToday());
  const doc = safeHttpUrl(proposal.document_url);

  return (
    <>
      <PageHeader
        title={proposal.title}
        breadcrumbs={[{ label: "Business" }, { label: "Proposals", href: "/studio/business/proposals" }, { label: proposal.title }]}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={proposal.status} label={PROPOSAL_STATUS_LABELS[proposal.status]} />
            {proposal.amount !== null && <span className="font-medium tabular-nums text-zinc-900">{formatCurrency(proposal.amount, proposal.currency)}</span>}
          </span>
        }
        actions={<ProposalTransitions id={proposal.id} title={proposal.title} status={proposal.status} pastValidity={past} />}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Edit proposal" />
          <CardBody>
            <ProposalForm
              key={proposal.updated_at}
              action={updateProposal.bind(null, proposal.id)}
              proposal={proposal}
              clients={clients}
              opportunities={opportunities}
              submitLabel="Save proposal"
            />
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Summary" />
            <CardBody>
              <KeyValue
                className="sm:grid-cols-1"
                items={[
                  {
                    label: "Client",
                    value: proposal.client ? (
                      <Link href={`/studio/business/clients/${proposal.client.id}`} className="hover:text-[#e40a2d]">
                        {proposal.client.company || proposal.client.name}
                      </Link>
                    ) : null,
                  },
                  {
                    label: "Opportunity",
                    value: proposal.opportunity ? (
                      <Link href={`/studio/business/opportunities/${proposal.opportunity.id}`} className="hover:text-[#e40a2d]">
                        {proposal.opportunity.title}
                      </Link>
                    ) : null,
                  },
                  {
                    label: "Lead",
                    value: proposal.lead_id ? (
                      <Link href={`/studio/business/leads/${proposal.lead_id}`} className="hover:text-[#e40a2d]">
                        View lead
                      </Link>
                    ) : null,
                  },
                  { label: "Sent", value: proposal.sent_at ? formatDateTime(proposal.sent_at) : null },
                  { label: "Valid until", value: <ValidUntil date={proposal.valid_until} past={past} /> },
                  {
                    label: "Document",
                    value: doc ? (
                      <a href={doc} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-[#e40a2d]">
                        Open document <StudioIcon name="ExternalLink" className="h-3.5 w-3.5" />
                      </a>
                    ) : null,
                  },
                  { label: "Created", value: formatDate(proposal.created_at) },
                ]}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Delete proposal" description="Removes this proposal permanently. Nothing else is linked to it." />
            <CardBody>
              <ActionButton action={deleteProposal.bind(null, proposal.id, true)} variant="danger" size="sm" confirm={`Delete the proposal “${proposal.title}”? This cannot be undone.`}>
                <StudioIcon name="Trash2" className="h-4 w-4" /> Delete proposal
              </ActionButton>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
