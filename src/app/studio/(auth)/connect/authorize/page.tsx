import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/studio/auth";
import { Notice } from "@/components/studio/ui/primitives";
import { checkAuthorizeRequest, redirectHost } from "@/lib/mcp/oauth/core";
import { createSupabaseOAuthStore } from "@/lib/mcp/oauth/supabase-store";
import { mcpOriginFromHeaders } from "@/lib/mcp/http-deps";
import { ConsentForm } from "./ConsentForm";

export const metadata: Metadata = { title: "Connect an app", robots: { index: false, follow: false } };

const KEYS = ["response_type", "client_id", "redirect_uri", "code_challenge", "code_challenge_method", "state", "scope", "resource"];

/**
 * OAuth authorization endpoint for the Studio MCP connector. The proxy sends
 * signed-out visitors to the login page and back here with the same query.
 */
export default async function ConnectAuthorizePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const session = await getAdminSession();
  if (!session) {
    const query = new URLSearchParams();
    for (const key of KEYS) if (typeof sp[key] === "string") query.set(key, sp[key] as string);
    redirect(`/studio/login?m=no_access&next=${encodeURIComponent(`/studio/connect/authorize?${query}`)}`);
  }

  const origin = mcpOriginFromHeaders(await headers());
  const clientId = typeof sp.client_id === "string" ? sp.client_id : null;
  const client = clientId ? await createSupabaseOAuthStore().getClient(clientId) : null;
  const check = checkAuthorizeRequest(sp, client, origin);

  if (!check.ok && check.kind === "redirect") redirect(check.redirectTo);
  if (!check.ok) {
    return (
      <div className="space-y-6">
        <h1 className="font-studio-display text-[28px] font-semibold leading-tight tracking-[-0.02em] text-zinc-900">This connection can&apos;t continue</h1>
        <Notice tone="critical">{check.message}</Notice>
        <Link href="/studio" className="text-sm font-medium text-studio-ink hover:underline">
          Go to Studio
        </Link>
      </div>
    );
  }

  const params: Record<string, string> = {};
  for (const key of KEYS) if (typeof sp[key] === "string") params[key] = sp[key] as string;
  params.redirect_uri = check.request.redirectUri;

  return (
    <ConsentForm
      params={params}
      clientName={check.request.clientName}
      destination={redirectHost(check.request.redirectUri)}
      adminEmail={session.email}
    />
  );
}
