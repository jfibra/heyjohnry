import type { Metadata } from "next";
import { z } from "zod";
import { requireAdmin } from "@/lib/studio/auth";
import { likePattern, param, type StudioPageProps } from "@/lib/studio/page";
import { formatDateTime, humanize, timeAgo } from "@/lib/studio/format";
import { listAdministrators } from "@/lib/studio/queries/system";
import type { ActivityLog } from "@/lib/studio/types";
import { Avatar, Badge, Card, EmptyState, PageHeader } from "@/components/studio/ui/primitives";
import { FilterSelect, SearchInput } from "@/components/studio/ui/filters";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import { CodeBlock } from "@/components/studio/system/CodeBlock";

export const metadata: Metadata = { title: "Activity Logs" };

const PAGE_SIZE = 30;
const TOKEN = /^[a-z][a-z0-9_]{0,60}$/;

export default async function ActivityLogsPage({ searchParams }: StudioPageProps) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const page = pageFromParams(sp);
  const actorParam = param(sp, "actor");
  const actor = actorParam && z.uuid().safeParse(actorParam).success ? actorParam : undefined;
  const actionParam = param(sp, "action");
  const action = actionParam && TOKEN.test(actionParam) ? actionParam : undefined;
  const entityParam = param(sp, "entity");
  const entity = entityParam && TOKEN.test(entityParam) ? entityParam : undefined;
  const q = param(sp, "q")?.trim();

  let query = supabase
    .from("admin_activity_logs")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (actor) query = query.eq("actor_id", actor);
  if (action) query = query.like("action", `${action.replace(/_/g, "\\_")}.%`);
  if (entity) query = query.eq("entity_type", entity);
  if (q) {
    const pattern = likePattern(q);
    query = query.or(`summary.ilike.${pattern},action.ilike.${pattern},actor_email.ilike.${pattern},entity_id.ilike.${pattern}`);
  }

  const [{ data, count, error }, admins, facets] = await Promise.all([
    query.returns<ActivityLog[]>(),
    listAdministrators(supabase),
    // Filter options come from the most recent entries (actions are defined by each module).
    supabase.from("admin_activity_logs").select("action, entity_type").order("created_at", { ascending: false }).limit(1000),
  ]);
  if (error) throw new Error(`Activity logs could not be loaded: ${error.message}`);

  const logs = data ?? [];
  const byId = new Map(admins.map((a) => [a.user_id, a]));
  const prefixes = new Set<string>();
  const entities = new Set<string>();
  for (const row of (facets.data ?? []) as { action: string; entity_type: string | null }[]) {
    const prefix = row.action.split(".")[0];
    if (prefix && TOKEN.test(prefix)) prefixes.add(prefix);
    if (row.entity_type && TOKEN.test(row.entity_type)) entities.add(row.entity_type);
  }
  if (action) prefixes.add(action);
  if (entity) entities.add(entity);
  const filtered = Boolean(actor || action || entity || q);

  return (
    <>
      <PageHeader
        title="Activity Logs"
        description="Every change made in the Studio: who did what, and when. Entries cannot be edited or deleted."
        breadcrumbs={[{ label: "Developer" }, { label: "Activity Logs" }]}
      >
        <div className="flex flex-wrap items-center gap-2">
          <SearchInput placeholder="Search summary, action, email…" />
          <FilterSelect
            param="actor"
            label="Administrator"
            allLabel="All administrators"
            options={admins.map((a) => ({ value: a.user_id, label: a.full_name || a.email }))}
          />
          <FilterSelect param="action" label="Action" allLabel="All actions" options={[...prefixes].sort().map((p) => ({ value: p, label: humanize(p) }))} />
          <FilterSelect param="entity" label="Record type" allLabel="All record types" options={[...entities].sort().map((e) => ({ value: e, label: humanize(e) }))} />
        </div>
      </PageHeader>

      <Card>
        {logs.length === 0 ? (
          <EmptyState
            icon="History"
            title={filtered ? "No activity matches these filters" : "No activity yet"}
            description={filtered ? "Try a different search or filter." : "Sign-ins, content edits, lead updates and settings changes are recorded here as administrators use the Studio."}
          />
        ) : (
          <ul className="divide-y divide-zinc-100">
            {logs.map((log) => {
              const admin = log.actor_id ? byId.get(log.actor_id) : undefined;
              const name = admin?.full_name || admin?.email || log.actor_email || "System";
              const hasMetadata = log.metadata && Object.keys(log.metadata).length > 0;
              return (
                <li key={log.id} className="flex gap-3 px-4 py-3 sm:px-5">
                  <Avatar name={name} src={admin?.avatar_url} size={30} className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                      <p className="min-w-0 text-sm text-zinc-900">
                        <span className="font-medium">{name}</span>{" "}
                        <span className="text-zinc-600">{log.summary ?? humanize(log.action.split(".").pop())}</span>
                      </p>
                      <time dateTime={log.created_at} title={formatDateTime(log.created_at)} className="shrink-0 text-xs text-zinc-500">
                        {timeAgo(log.created_at)}
                      </time>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-zinc-500">
                      <Badge>
                        <code>{log.action}</code>
                      </Badge>
                      {log.entity_type && (
                        <span>
                          {humanize(log.entity_type)}
                          {log.entity_id && <code className="ml-1 text-zinc-400">{log.entity_id.length > 12 ? `${log.entity_id.slice(0, 8)}…` : log.entity_id}</code>}
                        </span>
                      )}
                      <span className="hidden sm:inline">· {formatDateTime(log.created_at)}</span>
                    </div>
                    {hasMetadata && (
                      <details className="group mt-2">
                        <summary className="cursor-pointer select-none text-xs font-medium text-zinc-500 hover:text-zinc-900">Metadata</summary>
                        <CodeBlock className="mt-2 max-h-64" label="Activity metadata">
                          {JSON.stringify(log.metadata, null, 2)}
                        </CodeBlock>
                      </details>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} basePath="/studio/developer/activity" searchParams={sp} />
      </Card>
    </>
  );
}
