import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import type { ClientProject, Opportunity, Proposal } from "@/lib/studio/types";
import { countryName, formatCurrency, formatDate, toNumber } from "@/lib/studio/format";
import { loadClient, loadDefaultCurrency, loadFinancials, loadOpenFollowUps } from "@/lib/studio/queries/business";
import {
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  KeyValue,
  Meter,
  PageHeader,
  StatusBadge,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { StatCard } from "@/components/studio/ui/stat";
import { StudioIcon } from "@/components/studio/icons";
import {
  CLIENT_STATUS_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_TONE,
  PROJECT_STATUS_LABELS,
  PROPOSAL_STATUS_LABELS,
  STAGE_LABELS,
  safeHttpUrl,
  telHref,
} from "@/components/studio/business/constants";
import { Money, rollupFinancials } from "@/components/studio/business/money";
import { businessToday, isPastDate } from "@/components/studio/business/dates";
import { idSchema } from "@/components/studio/business/validation";
import { ClientForm } from "@/components/studio/business/ClientForm";
import { NewProjectButton } from "@/components/studio/business/ProjectForm";
import { NewOpportunityButton } from "@/components/studio/business/OpportunityForm";
import { NewProposalButton } from "@/components/studio/business/ProposalForm";
import { FollowUpsPanel } from "@/components/studio/business/FollowUpsPanel";
import { createProject } from "../../projects/actions";
import { createOpportunity } from "../../opportunities/actions";
import { createProposal } from "../../proposals/actions";
import { deleteClient, updateClient } from "../actions";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params }: StudioPageProps<{ id: string }>) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const client = await loadClient(supabase, id);
  if (!client) notFound();

  const [projectsResult, opportunitiesResult, proposalsResult, financials, followUps, leadResult, defaultCurrency] = await Promise.all([
    supabase.from("client_projects").select("*").eq("client_id", id).order("created_at", { ascending: false }).limit(200).overrideTypes<ClientProject[], { merge: false }>(),
    supabase.from("opportunities").select("*").eq("client_id", id).order("created_at", { ascending: false }).limit(200).overrideTypes<Opportunity[], { merge: false }>(),
    supabase.from("proposals").select("*").eq("client_id", id).order("created_at", { ascending: false }).limit(200).overrideTypes<Proposal[], { merge: false }>(),
    loadFinancials(supabase, { clientIds: [id] }),
    loadOpenFollowUps(supabase, "client_id", id),
    client.source_lead_id
      ? supabase.from("leads").select("id, full_name").eq("id", client.source_lead_id).maybeSingle<{ id: string; full_name: string }>()
      : Promise.resolve({ data: null, error: null }),
    loadDefaultCurrency(supabase),
  ]);
  for (const [result, label] of [
    [projectsResult, "Projects"],
    [opportunitiesResult, "Opportunities"],
    [proposalsResult, "Proposals"],
  ] as const) {
    if (result.error) throw new Error(`${label} could not be loaded: ${result.error.message}`);
  }
  const projects = projectsResult.data ?? [];
  const opportunities = opportunitiesResult.data ?? [];
  const proposals = proposalsResult.data ?? [];
  const sourceLead = leadResult.data;
  const finByProject = new Map(financials.map((f) => [f.project_id, f]));
  const rollup = rollupFinancials(financials);
  const today = businessToday();

  const clientOption = [{ value: client.id, label: client.company ? `${client.name} · ${client.company}` : client.name }];
  const opportunityOptions = opportunities.map((o) => ({ value: o.id, label: `${o.title} (${STAGE_LABELS[o.stage]})` }));
  const website = safeHttpUrl(client.website);
  const tel = telHref(client.phone);

  return (
    <>
      <PageHeader
        title={client.name}
        breadcrumbs={[{ label: "Business" }, { label: "Clients", href: "/studio/business/clients" }, { label: client.name }]}
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            <StatusBadge status={client.status} label={CLIENT_STATUS_LABELS[client.status]} />
            {client.company && (
              <span className="inline-flex items-center gap-1">
                <StudioIcon name="Building2" className="h-3.5 w-3.5" /> {client.company}
              </span>
            )}
            <span>Client since {formatDate(client.created_at)}</span>
          </span>
        }
        actions={
          <NewProjectButton action={createProject} clients={clientOption} defaults={{ clientId: client.id }} defaultCurrency={defaultCurrency} />
        }
      />

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Billed" icon="Briefcase" value={<Money totals={rollup.billed} fallbackCurrency={defaultCurrency} compact />} hint={`${rollup.activeProjects} active of ${rollup.projects} project${rollup.projects === 1 ? "" : "s"}`} />
        <StatCard label="Paid" icon="Wallet" value={<Money totals={rollup.paid} fallbackCurrency={defaultCurrency} compact />} hint="Payments received" />
        <StatCard label="Outstanding" icon="DollarSign" value={<Money totals={rollup.outstanding} fallbackCurrency={defaultCurrency} compact />} hint="Budget not yet paid (excl. cancelled)" />
        <StatCard label="Overdue" icon="AlertTriangle" value={<Money totals={rollup.overdue} fallbackCurrency={defaultCurrency} compact />} hint="Payments past their due date" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Projects" description="Budgets and payments come from each project's payment schedule." />
            {projects.length === 0 ? (
              <EmptyState icon="Briefcase" title="No projects yet" description="Use “New project” to start tracking work, deadlines and payments for this client." />
            ) : (
              <Table>
                <THead>
                  <tr>
                    <TH>Project</TH>
                    <TH>Status</TH>
                    <TH>Deadline</TH>
                    <TH align="right">Budget</TH>
                    <TH className="min-w-40">Paid</TH>
                  </tr>
                </THead>
                <TBody>
                  {projects.map((p) => {
                    const f = finByProject.get(p.id);
                    const budget = toNumber(f?.budget ?? p.budget);
                    const paid = toNumber(f?.paid_total);
                    const late = (p.status === "planning" || p.status === "in_progress" || p.status === "on_hold") && isPastDate(p.deadline, today);
                    return (
                      <TR key={p.id}>
                        <TD className="min-w-44">
                          <Link href={`/studio/business/projects/${p.id}`} className="font-medium text-zinc-900 hover:text-[#e40a2d]">
                            {p.name}
                          </Link>
                        </TD>
                        <TD>
                          <div className="flex flex-wrap gap-1">
                            <StatusBadge status={p.status} label={PROJECT_STATUS_LABELS[p.status]} />
                            <StatusBadge status={PAYMENT_STATUS_TONE[p.payment_status]} label={PAYMENT_STATUS_LABELS[p.payment_status]} />
                          </div>
                        </TD>
                        <TD className="whitespace-nowrap text-xs">
                          {p.deadline ? (
                            <span className={late ? "inline-flex items-center gap-1 font-medium text-red-700" : "text-zinc-600"}>
                              {late && <StudioIcon name="AlertTriangle" className="h-3.5 w-3.5" />}
                              {formatDate(p.deadline)}
                              {late && " · Overdue"}
                            </span>
                          ) : (
                            <span className="text-zinc-400">—</span>
                          )}
                        </TD>
                        <TD align="right">{budget > 0 ? formatCurrency(budget, p.currency) : <span className="text-zinc-400">—</span>}</TD>
                        <TD>
                          <p className="mb-1 text-xs tabular-nums text-zinc-600">
                            {formatCurrency(paid, p.currency)}
                            {budget > 0 && ` of ${formatCurrency(budget, p.currency)}`}
                          </p>
                          {budget > 0 && <Meter value={paid} max={budget} tone="green" />}
                        </TD>
                      </TR>
                    );
                  })}
                </TBody>
              </Table>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Opportunities"
              actions={
                <NewOpportunityButton
                  action={createOpportunity}
                  clients={clientOption}
                  leads={sourceLead ? [{ value: sourceLead.id, label: sourceLead.full_name }] : []}
                  defaults={{ clientId: client.id, leadId: sourceLead?.id }}
                  defaultCurrency={defaultCurrency}
                  label="New"
                  variant="secondary"
                  size="sm"
                />
              }
            />
            {opportunities.length === 0 ? (
              <p className="px-5 py-4 text-xs text-zinc-500">No opportunities for this client. Add one to track a potential new deal.</p>
            ) : (
              <ul className="divide-y divide-zinc-100">
                {opportunities.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                    <div className="min-w-0">
                      <Link href={`/studio/business/opportunities/${o.id}`} className="text-sm font-medium text-zinc-900 hover:text-[#e40a2d]">
                        {o.title}
                      </Link>
                      <p className="text-xs text-zinc-500">
                        {o.probability}% probability{o.expected_close_date ? ` · close ${formatDate(o.expected_close_date)}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm tabular-nums text-zinc-900">{o.estimated_value !== null ? formatCurrency(o.estimated_value, o.currency) : "—"}</span>
                      <StatusBadge status={o.stage} label={STAGE_LABELS[o.stage]} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="Proposals"
              actions={
                <NewProposalButton
                  action={createProposal}
                  clients={clientOption}
                  opportunities={opportunityOptions}
                  defaults={{ clientId: client.id }}
                  defaultCurrency={defaultCurrency}
                  label="New"
                  variant="secondary"
                  size="sm"
                />
              }
            />
            {proposals.length === 0 ? (
              <p className="px-5 py-4 text-xs text-zinc-500">No proposals sent to this client yet.</p>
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

          <Card>
            <CardHeader title="Edit client" />
            <CardBody>
              <ClientForm key={client.updated_at} action={updateClient.bind(null, client.id)} client={client} submitLabel="Save client" />
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Contact" />
            <CardBody>
              <KeyValue
                className="sm:grid-cols-1"
                items={[
                  {
                    label: "Email",
                    value: client.email ? (
                      <a href={`mailto:${client.email}`} className="inline-flex items-center gap-1.5 hover:text-[#e40a2d]">
                        <StudioIcon name="Mail" className="h-3.5 w-3.5 text-zinc-400" /> {client.email}
                      </a>
                    ) : null,
                  },
                  {
                    label: "Phone",
                    value: client.phone ? (
                      tel ? (
                        <a href={tel} className="inline-flex items-center gap-1.5 hover:text-[#e40a2d]">
                          <StudioIcon name="Phone" className="h-3.5 w-3.5 text-zinc-400" /> {client.phone}
                        </a>
                      ) : (
                        client.phone
                      )
                    ) : null,
                  },
                  {
                    label: "Website",
                    value: website ? (
                      <a href={website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 break-all hover:text-[#e40a2d]">
                        <StudioIcon name="Globe" className="h-3.5 w-3.5 shrink-0 text-zinc-400" /> {client.website}
                      </a>
                    ) : (
                      client.website
                    ),
                  },
                  { label: "Country", value: client.country ? (client.country.length === 2 ? countryName(client.country) : client.country) : null },
                  {
                    label: "Source lead",
                    value: client.source_lead_id ? (
                      <Link href={`/studio/business/leads/${client.source_lead_id}`} className="inline-flex items-center gap-1.5 hover:text-[#e40a2d]">
                        <StudioIcon name="Inbox" className="h-3.5 w-3.5 text-zinc-400" /> {sourceLead?.full_name ?? "View lead"}
                      </Link>
                    ) : null,
                  },
                  {
                    label: "Notes",
                    value: client.notes ? <span className="whitespace-pre-wrap text-[13px] text-zinc-700">{client.notes}</span> : null,
                  },
                ]}
              />
            </CardBody>
          </Card>

          <FollowUpsPanel followUps={followUps} link={{ client_id: client.id }} />

          <Card>
            <CardHeader
              title="Delete client"
              description="Projects (with their payments), opportunities, proposals and leads are kept but unlinked from this client. Follow-ups attached to the client are deleted."
            />
            <CardBody>
              <ActionButton
                action={deleteClient.bind(null, client.id)}
                variant="danger"
                size="sm"
                confirm={`Delete ${client.name}? Their ${projects.length} project(s), ${opportunities.length} opportunity(ies) and ${proposals.length} proposal(s) will be kept but unlinked, and their follow-ups deleted. This cannot be undone.`}
              >
                <StudioIcon name="Trash2" className="h-4 w-4" /> Delete client
              </ActionButton>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
