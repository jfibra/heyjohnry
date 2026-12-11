import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/studio/auth";
import type { StudioPageProps } from "@/lib/studio/page";
import { formatDateTime, formatNumber, timeAgo } from "@/lib/studio/format";
import type { ApplicationError } from "@/lib/studio/types";
import { StudioIcon } from "@/components/studio/icons";
import { Card, CardBody, CardHeader, KeyValue, Notice, PageHeader } from "@/components/studio/ui/primitives";
import { ActionButton } from "@/components/studio/ui/forms";
import { StatusPill } from "@/components/studio/system/StatusPill";
import { CodeBlock } from "@/components/studio/system/CodeBlock";
import { deleteErrorGroup, setErrorResolved } from "../actions";

export const metadata: Metadata = { title: "Error details" };

const SOURCE_LABELS: Record<string, string> = { server: "Server", client: "Browser", api: "API", cron: "Scheduled job" };

export default async function ErrorDetailPage({ params }: StudioPageProps<{ id: string }>) {
  const { supabase } = await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const { data: e, error } = await supabase.from("application_errors").select("*").eq("id", id).maybeSingle<ApplicationError>();
  if (error) throw new Error(`Error could not be loaded: ${error.message}`);
  if (!e) notFound();

  const sample = (e.sample ?? {}) as Record<string, unknown>;
  const { digest, stack, ...rest } = sample;
  const extra = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== null && v !== undefined && v !== ""));

  return (
    <>
      <PageHeader
        title={e.error_type}
        description={e.message.length > 220 ? `${e.message.slice(0, 220)}…` : e.message}
        breadcrumbs={[{ label: "Developer" }, { label: "Error Logs", href: "/studio/developer/errors" }, { label: "Details" }]}
        actions={
          <>
            <ActionButton action={setErrorResolved.bind(null, e.id, !e.resolved_at)} variant={e.resolved_at ? "secondary" : "primary"} size="sm">
              <StudioIcon name={e.resolved_at ? "RefreshCw" : "Check"} className="h-4 w-4" />
              {e.resolved_at ? "Reopen" : "Mark resolved"}
            </ActionButton>
            <ActionButton action={deleteErrorGroup.bind(null, e.id, true)} confirm="Delete this error group?" variant="ghost" size="sm">
              <StudioIcon name="Trash2" className="h-4 w-4" /> Delete
            </ActionButton>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader title="Latest sample" description="Captured from the most recent occurrence. Secrets, tokens, emails, phone numbers and IP addresses are removed before storage." />
            <CardBody className="space-y-4">
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">Message</p>
                <CodeBlock label="Error message">{e.message}</CodeBlock>
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">Stack trace</p>
                {typeof stack === "string" && stack ? (
                  <CodeBlock label="Stack trace">{stack}</CodeBlock>
                ) : (
                  <p className="text-xs text-zinc-500">No stack trace was captured for this error.</p>
                )}
              </div>
              {Object.keys(extra).length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-zinc-500">Context</p>
                  <CodeBlock label="Error context">{JSON.stringify(extra, null, 2)}</CodeBlock>
                </div>
              )}
            </CardBody>
          </Card>
          {e.resolved_at && (
            <Notice tone="success" title={`Resolved ${timeAgo(e.resolved_at)}`}>
              If this error happens again it is reopened automatically and admins are notified.
            </Notice>
          )}
        </div>

        <Card className="h-fit">
          <CardHeader title="Details" actions={<StatusPill tone={e.resolved_at ? "ok" : "error"} label={e.resolved_at ? "Resolved" : "Open"} />} />
          <CardBody>
            <KeyValue
              className="sm:grid-cols-1"
              items={[
                { label: "Occurrences", value: <span className="tabular-nums">{formatNumber(e.occurrence_count)}</span> },
                { label: "Route", value: e.route ? <code className="text-xs">{`${e.method ? `${e.method} ` : ""}${e.route}`}</code> : null },
                { label: "Source", value: SOURCE_LABELS[e.source] ?? e.source },
                { label: "Environment", value: e.environment },
                { label: "First seen", value: formatDateTime(e.first_seen_at) },
                { label: "Last seen", value: `${formatDateTime(e.last_seen_at)} (${timeAgo(e.last_seen_at)})` },
                { label: "Resolved", value: e.resolved_at ? formatDateTime(e.resolved_at) : null },
                { label: "Digest", value: typeof digest === "string" && digest ? <code className="break-all text-xs">{digest}</code> : null },
                { label: "Fingerprint", value: <code className="break-all text-xs text-zinc-500">{e.fingerprint}</code> },
              ]}
            />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
