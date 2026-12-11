import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { likePattern, oneOf, param, type StudioPageProps } from "@/lib/studio/page";
import type { Client } from "@/lib/studio/types";
import { loadFinancials } from "@/lib/studio/queries/business";
import { Card, EmptyState, PageHeader, StatusBadge, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { FilterSelect, SearchInput } from "@/components/studio/ui/filters";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import { StudioIcon } from "@/components/studio/icons";
import { CLIENT_STATUSES, CLIENT_STATUS_LABELS, optionsFrom, telHref } from "@/components/studio/business/constants";
import { Money, rollupByClient } from "@/components/studio/business/money";
import { NewClientButton } from "./NewClientButton";

export const metadata: Metadata = { title: "Clients" };

const PAGE_SIZE = 25;
const BASE = "/studio/business/clients";

export default async function ClientsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const q = param(sp, "q")?.trim() ?? "";
  const status = oneOf(sp, "status", CLIENT_STATUSES);
  const page = pageFromParams(sp);

  let query = supabase
    .from("clients")
    .select("*", { count: "exact" })
    .order("name", { ascending: true })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (status) query = query.eq("status", status);
  if (q) {
    const pattern = likePattern(q);
    query = query.or(`name.ilike.${pattern},company.ilike.${pattern},email.ilike.${pattern}`);
  }
  const { data, count, error } = await query.overrideTypes<Client[], { merge: false }>();
  if (error) throw new Error(`Clients could not be loaded: ${error.message}`);
  const clients = data ?? [];

  const financials = await loadFinancials(supabase, { clientIds: clients.map((c) => c.id) });
  const rollups = rollupByClient(financials);
  const filtered = Boolean(q || status);

  return (
    <>
      <PageHeader
        title="Clients"
        description="Everyone you work with, their projects and what they have paid. Billed and outstanding exclude cancelled projects."
        breadcrumbs={[{ label: "Business" }, { label: "Clients" }]}
        actions={<NewClientButton />}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <SearchInput placeholder="Search name, company or email…" />
          <FilterSelect param="status" label="Filter by status" allLabel="All statuses" options={optionsFrom(CLIENT_STATUSES, CLIENT_STATUS_LABELS)} />
        </div>
      </PageHeader>

      <Card>
        {clients.length === 0 ? (
          <EmptyState
            icon="Users"
            title={filtered ? "No clients match these filters" : "No clients yet"}
            description={
              filtered
                ? "Try a different search or status."
                : "Add a client with “New client”, or convert a qualified lead from Leads & Inquiries. Projects, opportunities and proposals can then be linked to them."
            }
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Client</TH>
                <TH>Contact</TH>
                <TH>Status</TH>
                <TH align="right">Active projects</TH>
                <TH align="right" title="Sum of project budgets">
                  Billed
                </TH>
                <TH align="right">Paid</TH>
                <TH align="right">Outstanding</TH>
              </tr>
            </THead>
            <TBody>
              {clients.map((client) => {
                const r = rollups.get(client.id);
                const tel = telHref(client.phone);
                return (
                  <TR key={client.id}>
                    <TD className="min-w-48">
                      <Link href={`${BASE}/${client.id}`} className="font-medium text-zinc-900 hover:text-[#e40a2d]">
                        {client.name}
                      </Link>
                      {client.company && (
                        <p className="flex items-center gap-1 text-xs text-zinc-500">
                          <StudioIcon name="Building2" className="h-3 w-3" />
                          {client.company}
                        </p>
                      )}
                    </TD>
                    <TD className="min-w-44 text-xs">
                      {client.email ? (
                        <a href={`mailto:${client.email}`} className="block truncate text-zinc-700 hover:text-[#e40a2d]">
                          {client.email}
                        </a>
                      ) : null}
                      {client.phone ? (
                        tel ? (
                          <a href={tel} className="block text-zinc-500 hover:text-zinc-900">
                            {client.phone}
                          </a>
                        ) : (
                          <span className="block text-zinc-500">{client.phone}</span>
                        )
                      ) : null}
                      {!client.email && !client.phone && <span className="text-zinc-400">—</span>}
                    </TD>
                    <TD>
                      <StatusBadge status={client.status} label={CLIENT_STATUS_LABELS[client.status]} />
                    </TD>
                    <TD align="right">
                      {r?.activeProjects ?? 0}
                      {r && r.projects > r.activeProjects && <span className="text-xs text-zinc-400"> / {r.projects}</span>}
                    </TD>
                    <TD align="right">{r ? <Money totals={r.billed} /> : <span className="text-zinc-400">—</span>}</TD>
                    <TD align="right">{r ? <Money totals={r.paid} /> : <span className="text-zinc-400">—</span>}</TD>
                    <TD align="right" className="font-medium text-zinc-900">
                      {r ? <Money totals={r.outstanding} /> : <span className="font-normal text-zinc-400">—</span>}
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} basePath={BASE} searchParams={sp} />
      </Card>
    </>
  );
}
