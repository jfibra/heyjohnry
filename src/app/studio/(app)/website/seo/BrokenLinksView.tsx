import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cn } from "@/lib/studio/cn";
import { oneOf, type SearchParams } from "@/lib/studio/page";
import { formatDate, formatDateTime, timeAgo } from "@/lib/studio/format";
import type { BrokenLinkRow } from "@/lib/studio/queries/cms-site";
import { StudioIcon } from "@/components/studio/icons";
import { Badge, Card, CardHeader, EmptyState, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { Pagination, pageFromParams } from "@/components/studio/ui/pagination";
import { updateBrokenLink } from "./actions";

const PAGE_SIZE = 50;
const STATES = ["open", "ignored", "resolved"] as const;

export async function BrokenLinksView({ supabase, sp }: { supabase: SupabaseClient; sp: SearchParams }) {
  const state = oneOf(sp, "state", STATES, "open")!;
  const page = pageFromParams(sp);

  let query = supabase
    .from("broken_links")
    .select("*", { count: "exact" })
    .order("last_checked_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (state === "open") query = query.is("resolved_at", null).is("ignored_at", null);
  else if (state === "ignored") query = query.not("ignored_at", "is", null);
  else query = query.not("resolved_at", "is", null).is("ignored_at", null);

  const countFor = (s: (typeof STATES)[number]) => {
    let q = supabase.from("broken_links").select("id", { count: "exact", head: true });
    if (s === "open") q = q.is("resolved_at", null).is("ignored_at", null);
    else if (s === "ignored") q = q.not("ignored_at", "is", null);
    else q = q.not("resolved_at", "is", null).is("ignored_at", null);
    return q;
  };

  const [{ data, count, error }, open, ignored, resolved, lastScan] = await Promise.all([
    query,
    countFor("open"),
    countFor("ignored"),
    countFor("resolved"),
    supabase.from("website_checks").select("checked_at, status").eq("check_type", "links").order("checked_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (error) throw new Error(`Broken links could not be loaded: ${error.message}`);
  const links = (data ?? []) as BrokenLinkRow[];
  const scannedAt = (lastScan.data as { checked_at: string } | null)?.checked_at ?? null;

  return (
    <Card>
      <CardHeader
        title="Broken links"
        description={
          scannedAt ? (
            <>
              Found by the daily link scan. Last scan <time dateTime={scannedAt} title={formatDateTime(scannedAt)}>{timeAgo(scannedAt)}</time>.
            </>
          ) : (
            "Found by the daily link scan. No scan has run yet."
          )
        }
      />
      <nav aria-label="Broken link status" className="flex gap-1 overflow-x-auto border-b border-zinc-100 px-5 py-2.5">
        {(
          [
            ["open", "Open", open.count],
            ["ignored", "Ignored", ignored.count],
            ["resolved", "Fixed", resolved.count],
          ] as const
        ).map(([key, label, n]) => (
          <Link
            key={key}
            href={`/studio/website/seo?view=links${key === "open" ? "" : `&state=${key}`}`}
            aria-current={state === key ? "page" : undefined}
            className={cn(
              "flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
              state === key ? "bg-studio-wash text-studio-ink" : "text-zinc-600 hover:bg-zinc-100"
            )}
          >
            {label}
            <span className={cn("rounded-full px-1.5 text-[11px] tabular-nums", state === key ? "bg-white/70" : "bg-zinc-100")}>{n ?? 0}</span>
          </Link>
        ))}
      </nav>
      {links.length === 0 ? (
        <EmptyState
          icon="Link2"
          title={state === "open" ? "No broken links" : state === "ignored" ? "Nothing ignored" : "Nothing marked as fixed"}
          description={
            state === "open"
              ? "Links on the public pages are checked automatically once a day. Any link that returns an error will be listed here with the page it was found on."
              : undefined
          }
        />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Broken link</TH>
              <TH>Found on</TH>
              <TH>Problem</TH>
              <TH>First seen</TH>
              <TH>Last checked</TH>
              <TH align="right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <TBody>
            {links.map((link) => (
              <TR key={link.id}>
                <TD className="max-w-[320px]">
                  <a href={link.url} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1 truncate font-mono text-[12px] text-zinc-900 hover:text-studio" title={link.url}>
                    <span className="truncate">{link.url}</span>
                    <StudioIcon name="ExternalLink" className="h-3 w-3 shrink-0 text-zinc-400" />
                  </a>
                  <Badge tone={link.is_internal ? "blue" : "neutral"}>{link.is_internal ? "Internal" : "External"}</Badge>
                </TD>
                <TD>
                  <a href={link.source_path} target="_blank" rel="noopener noreferrer" className="font-mono text-[12px] text-zinc-700 hover:text-studio">
                    {link.source_path}
                  </a>
                </TD>
                <TD>
                  {link.status_code ? <Badge tone="red">HTTP {link.status_code}</Badge> : <Badge tone="red">Error</Badge>}
                  {link.error && <p className="mt-0.5 max-w-[220px] truncate text-[11px] text-zinc-500" title={link.error}>{link.error}</p>}
                </TD>
                <TD className="whitespace-nowrap text-xs">{formatDate(link.first_seen_at)}</TD>
                <TD className="whitespace-nowrap text-xs">
                  <time dateTime={link.last_checked_at} title={formatDateTime(link.last_checked_at)}>
                    {timeAgo(link.last_checked_at)}
                  </time>
                </TD>
                <TD align="right">
                  <div className="flex justify-end gap-1">
                    {state === "open" ? (
                      <>
                        <ActionButton action={updateBrokenLink.bind(null, link.id, "resolve")} size="sm">
                          <StudioIcon name="Check" className="h-3.5 w-3.5" /> Mark fixed
                        </ActionButton>
                        <ActionButton action={updateBrokenLink.bind(null, link.id, "ignore")} size="sm" variant="ghost">
                          Ignore
                        </ActionButton>
                      </>
                    ) : (
                      <ActionButton action={updateBrokenLink.bind(null, link.id, "reopen")} size="sm" variant="ghost">
                        Reopen
                      </ActionButton>
                    )}
                  </div>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
      <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} basePath="/studio/website/seo" searchParams={sp} />
    </Card>
  );
}
