import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/studio/auth";
import { likePattern, oneOf, param, type StudioPageProps } from "@/lib/studio/page";
import { formatDateTime, formatNumber, timeAgo } from "@/lib/studio/format";
import type { ApplicationError } from "@/lib/studio/types";
import { StudioIcon } from "@/components/studio/icons";
import { Card, EmptyState, Notice, PageHeader, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { FilterSelect, LinkTabs, SearchInput } from "@/components/studio/ui/filters";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import { StatusPill } from "@/components/studio/system/StatusPill";
import { deleteErrorGroup, deleteResolvedErrors, resolveAllErrors, setErrorResolved } from "./actions";

export const metadata: Metadata = { title: "Error Logs" };

const PAGE_SIZE = 25;
const SOURCES = ["server", "client", "api", "cron"] as const;
const SOURCE_LABELS: Record<string, string> = { server: "Server", client: "Browser", api: "API", cron: "Scheduled job" };

export default async function ErrorLogsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const view = oneOf(sp, "view", ["resolved", "all"] as const);
  const source = oneOf(sp, "source", SOURCES);
  const q = param(sp, "q")?.trim();
  const page = pageFromParams(sp);

  let query = supabase
    .from("application_errors")
    .select("*", { count: "exact" })
    .order("last_seen_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (!view) query = query.is("resolved_at", null);
  if (view === "resolved") query = query.not("resolved_at", "is", null);
  if (source) query = query.eq("source", source);
  if (q) {
    const pattern = likePattern(q);
    query = query.or(`message.ilike.${pattern},error_type.ilike.${pattern},route.ilike.${pattern}`);
  }

  const [{ data, count, error }, open, resolved] = await Promise.all([
    query.returns<ApplicationError[]>(),
    supabase.from("application_errors").select("id", { count: "exact", head: true }).is("resolved_at", null),
    supabase.from("application_errors").select("id", { count: "exact", head: true }).not("resolved_at", "is", null),
  ]);
  if (error) throw new Error(`Error logs could not be loaded: ${error.message}`);
  const errors = data ?? [];
  const filtered = Boolean(source || q);

  return (
    <>
      <PageHeader
        title="Error Logs"
        description="Server, API, scheduled-job and browser errors, grouped by type, message and route. Secrets and personal data are removed before anything is stored."
        breadcrumbs={[{ label: "Developer" }, { label: "Error Logs" }]}
        actions={
          <>
            <ActionButton action={resolveAllErrors} confirm="Mark every open error as resolved?" disabled={!open.count} size="sm">
              <StudioIcon name="Check" className="h-4 w-4" /> Resolve all
            </ActionButton>
            <ActionButton action={deleteResolvedErrors} confirm="Permanently delete all resolved errors?" disabled={!resolved.count} variant="ghost" size="sm">
              Delete resolved
            </ActionButton>
          </>
        }
      >
        <LinkTabs
          tabs={[
            { label: "Open", href: "/studio/developer/errors", count: open.count ?? 0 },
            { label: "Resolved", href: "/studio/developer/errors?view=resolved", count: resolved.count ?? 0 },
            { label: "All", href: "/studio/developer/errors?view=all" },
          ]}
        />
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput placeholder="Search message, type or route…" />
          <FilterSelect param="source" label="Source" allLabel="All sources" options={SOURCES.map((s) => ({ value: s, label: SOURCE_LABELS[s]! }))} />
        </div>
      </PageHeader>

      {param(sp, "m") === "deleted" && <Notice tone="success" className="mb-4" title="Error deleted" />}

      <Card>
        {errors.length === 0 ? (
          <EmptyState
            icon="Bug"
            title={filtered ? "No errors match these filters" : view === "resolved" ? "No resolved errors" : view === "all" ? "No errors recorded" : "No open errors"}
            description={
              filtered
                ? "Try a different search or source."
                : "Unexpected errors in server actions, API routes, scheduled jobs and visitors' browsers appear here automatically. A repeat of a resolved error reopens it."
            }
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <TH>Error</TH>
                <TH className="hidden lg:table-cell">Route</TH>
                <TH className="hidden md:table-cell">Source</TH>
                <TH align="right">Count</TH>
                <TH className="hidden xl:table-cell">First seen</TH>
                <TH>Last seen</TH>
                <TH align="right">
                  <span className="sr-only">Actions</span>
                </TH>
              </tr>
            </THead>
            <TBody>
              {errors.map((e) => (
                <TR key={e.id}>
                  <TD className="max-w-[420px]">
                    <div className="flex items-center gap-2">
                      <StatusPill tone={e.resolved_at ? "ok" : "error"} label={e.resolved_at ? "Resolved" : "Open"} />
                      <Link href={`/studio/developer/errors/${e.id}`} className="truncate font-medium text-zinc-900 hover:text-[#e40a2d]">
                        {e.error_type}
                      </Link>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-zinc-600">{e.message}</p>
                    <p className="mt-0.5 text-[11px] text-zinc-400 lg:hidden">{e.route ?? "—"}</p>
                  </TD>
                  <TD className="hidden max-w-[220px] truncate font-mono text-xs text-zinc-600 lg:table-cell">
                    {e.method ? `${e.method} ` : ""}
                    {e.route ?? "—"}
                  </TD>
                  <TD className="hidden text-xs md:table-cell">
                    {SOURCE_LABELS[e.source] ?? e.source}
                    <span className="block text-[11px] text-zinc-400">{e.environment}</span>
                  </TD>
                  <TD align="right" className="font-medium text-zinc-900">
                    {formatNumber(e.occurrence_count)}
                  </TD>
                  <TD className="hidden whitespace-nowrap text-xs text-zinc-500 xl:table-cell">{formatDateTime(e.first_seen_at)}</TD>
                  <TD className="whitespace-nowrap text-xs text-zinc-600" title={formatDateTime(e.last_seen_at)}>
                    {timeAgo(e.last_seen_at)}
                  </TD>
                  <TD align="right">
                    <div className="flex justify-end gap-1">
                      <ActionButton action={setErrorResolved.bind(null, e.id, !e.resolved_at)} size="sm" variant="ghost" className="h-7 px-2 text-xs">
                        {e.resolved_at ? "Reopen" : "Resolve"}
                      </ActionButton>
                      <ActionButton
                        action={deleteErrorGroup.bind(null, e.id, false)}
                        confirm="Delete this error group?"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-zinc-400 hover:text-red-600"
                        title="Delete"
                      >
                        <StudioIcon name="Trash2" className="h-4 w-4" />
                      </ActionButton>
                    </div>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} basePath="/studio/developer/errors" searchParams={sp} />
      </Card>
    </>
  );
}
