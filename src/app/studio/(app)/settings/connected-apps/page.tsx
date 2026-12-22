import type { Metadata } from "next";
import { headers } from "next/headers";
import { requireAdmin } from "@/lib/studio/auth";
import { formatDateTime, timeAgo } from "@/lib/studio/format";
import { mcpOriginFromHeaders } from "@/lib/mcp/http-deps";
import { redirectHost } from "@/lib/mcp/oauth/core";
import { MCP_PATH } from "@/lib/mcp/config";
import { StudioIcon } from "@/components/studio/icons";
import { Card, CardBody, CardHeader, EmptyState, PageHeader, Table, TBody, TD, TH, THead, TR } from "@/components/studio/ui/primitives";
import { ActionForm } from "@/components/studio/ui/forms";
import { SettingsTabs } from "@/components/studio/system/SettingsTabs";
import { ConfirmSubmit } from "@/components/studio/system/ConfirmSubmit";
import { revokeConnectedApp } from "./actions";

export const metadata: Metadata = { title: "Connected apps" };

type ClientRef = { client_name: string; redirect_uris: string[] };
interface GrantRow {
  id: string;
  user_id: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
  mcp_oauth_clients: ClientRef | ClientRef[] | null;
}

const clientOf = (row: GrantRow): ClientRef | null => (Array.isArray(row.mcp_oauth_clients) ? (row.mcp_oauth_clients[0] ?? null) : row.mcp_oauth_clients);

export default async function ConnectedAppsPage() {
  const { supabase, profile } = await requireAdmin();
  const origin = mcpOriginFromHeaders(await headers());
  const select = "id, user_id, created_at, last_used_at, revoked_at, mcp_oauth_clients(client_name, redirect_uris)";
  const [active, revoked, admins] = await Promise.all([
    supabase.from("mcp_oauth_grants").select(select).is("revoked_at", null).order("created_at", { ascending: false }).returns<GrantRow[]>(),
    supabase.from("mcp_oauth_grants").select(select).not("revoked_at", "is", null).order("revoked_at", { ascending: false }).limit(5).returns<GrantRow[]>(),
    supabase.from("admin_profiles").select("user_id, email"),
  ]);
  const emails = new Map(((admins.data ?? []) as { user_id: string; email: string }[]).map((a) => [a.user_id, a.email]));
  const loadError = active.error || revoked.error;

  return (
    <>
      <PageHeader title="Settings" description="Site-wide configuration for the website and the Studio.">
        <SettingsTabs isOwner={profile.role === "owner"} />
      </PageHeader>

      <div className="grid gap-6">
        <Card>
          <CardHeader title="Claude connector" description="Lets a Claude agent write blog drafts for you, through the Model Context Protocol (MCP)." />
          <CardBody className="space-y-4 text-[13px] text-zinc-600">
            <div>
              <p className="font-medium text-zinc-900">Connector URL</p>
              <code className="mt-1 block w-fit max-w-full break-all rounded-lg bg-zinc-100 px-2.5 py-1.5 font-mono text-[13px] text-zinc-900">
                {origin}
                {MCP_PATH}
              </code>
            </div>
            <ol className="list-decimal space-y-1 pl-5">
              <li>In Claude, open Settings, then Connectors, and choose Add custom connector.</li>
              <li>Paste the connector URL, then choose Add and Connect.</li>
              <li>Sign in to Studio if asked, check the request and choose Allow.</li>
            </ol>
            <p>
              The agent can only create drafts and posts scheduled at least an hour ahead, and only edit its own posts until you save them here. It
              can&apos;t publish straight away, unpublish or delete.
            </p>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Connected apps" description="Disconnecting an app stops its access on its next request." />
          {loadError ? (
            <CardBody className="text-[13px] text-red-700">Connected apps could not be loaded: {loadError.message}</CardBody>
          ) : (active.data ?? []).length === 0 ? (
            <EmptyState icon="Plug" title="No apps connected" description="Apps you allow from the connect screen appear here." />
          ) : (
            <Table>
              <THead>
                <TR>
                  <TH>App</TH>
                  <TH>Returns to</TH>
                  <TH>Administrator</TH>
                  <TH>Connected</TH>
                  <TH>Last used</TH>
                  <TH align="right">
                    <span className="sr-only">Disconnect</span>
                  </TH>
                </TR>
              </THead>
              <TBody>
                {(active.data ?? []).map((row) => {
                  const client = clientOf(row);
                  const name = client?.client_name ?? "Unknown app";
                  return (
                    <TR key={row.id}>
                      <TD className="font-medium text-zinc-900">{name}</TD>
                      <TD>{client?.redirect_uris.map(redirectHost).join(", ") ?? "–"}</TD>
                      <TD>{emails.get(row.user_id) ?? "–"}</TD>
                      <TD title={formatDateTime(row.created_at)}>{timeAgo(row.created_at)}</TD>
                      <TD title={row.last_used_at ? formatDateTime(row.last_used_at) : undefined}>{row.last_used_at ? timeAgo(row.last_used_at) : "Never"}</TD>
                      <TD align="right">
                        <ActionForm action={revokeConnectedApp} refreshOnSuccess>
                          <input type="hidden" name="id" value={row.id} />
                          <ConfirmSubmit confirm={`Disconnect ${name}? It loses access straight away.`} size="sm" variant="outline">
                            <StudioIcon name="XCircle" className="h-4 w-4" /> Disconnect
                          </ConfirmSubmit>
                        </ActionForm>
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          )}
          {(revoked.data ?? []).length > 0 && (
            <CardBody className="border-t border-[var(--studio-stroke)] text-[13px] text-zinc-600">
              <p className="font-medium text-zinc-900">Recently disconnected</p>
              <ul className="mt-2 space-y-1">
                {(revoked.data ?? []).map((row) => (
                  <li key={row.id}>
                    {clientOf(row)?.client_name ?? "Unknown app"} · disconnected {timeAgo(row.revoked_at)}
                  </li>
                ))}
              </ul>
            </CardBody>
          )}
        </Card>
      </div>
    </>
  );
}
