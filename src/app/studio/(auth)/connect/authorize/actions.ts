"use server";

import { headers } from "next/headers";
import { getAdminSession } from "@/lib/studio/auth";
import { logActivity } from "@/lib/studio/activity";
import { reportError } from "@/lib/monitoring/errors";
import { checkAuthorizeRequest, errorRedirect, redirectHost, withParams } from "@/lib/mcp/oauth/core";
import { createAuthorizationCode } from "@/lib/mcp/oauth/service";
import { createSupabaseOAuthStore } from "@/lib/mcp/oauth/supabase-store";
import { mcpOriginFromHeaders } from "@/lib/mcp/http-deps";

export type ConnectDecision = { ok: true; redirectTo: string } | { ok: false; error: string };

const PARAM_KEYS = ["response_type", "client_id", "redirect_uri", "code_challenge", "code_challenge_method", "state", "scope", "resource"] as const;

/**
 * Allow or deny a connection request from the consent screen. Everything is
 * checked again here (the page's fields come back from the browser), and
 * only an active Studio administrator gets a code.
 */
export async function decideConnection(raw: unknown, approve: boolean): Promise<ConnectDecision> {
  const session = await getAdminSession();
  if (!session) return { ok: false, error: "Your Studio session has expired. Sign in again, then retry from Claude." };

  const params: Record<string, string> = {};
  if (raw && typeof raw === "object") {
    for (const key of PARAM_KEYS) {
      const v = (raw as Record<string, unknown>)[key];
      if (typeof v === "string" && v.length <= 2000) params[key] = v;
    }
  }

  try {
    const origin = mcpOriginFromHeaders(await headers());
    const store = createSupabaseOAuthStore();
    const client = params.client_id ? await store.getClient(params.client_id) : null;
    const check = checkAuthorizeRequest(params, client, origin);
    if (!check.ok) return check.kind === "fatal" ? { ok: false, error: check.message } : { ok: true, redirectTo: check.redirectTo };
    const request = check.request;
    const host = redirectHost(request.redirectUri);

    if (!approve) {
      await logActivity(session, {
        action: "mcp.connect.denied",
        entityType: "mcp_client",
        entityId: request.clientId,
        summary: `Declined “${request.clientName}” (${host}) access to the blog`,
      });
      return {
        ok: true,
        redirectTo: errorRedirect(request.redirectUri, origin, "access_denied", "The administrator declined the connection.", request.state),
      };
    }

    const code = await createAuthorizationCode(
      { store },
      {
        clientId: request.clientId,
        userId: session.userId,
        redirectUri: request.redirectUri,
        codeChallenge: request.codeChallenge,
        scope: request.scope,
        resource: request.resource,
      }
    );
    await logActivity(session, {
      action: "mcp.connect.approved",
      entityType: "mcp_client",
      entityId: request.clientId,
      summary: `Allowed “${request.clientName}” (${host}) to write blog drafts through the Studio connector`,
    });
    return { ok: true, redirectTo: withParams(request.redirectUri, { code, state: request.state, iss: origin }) };
  } catch (err) {
    await reportError(err, { route: "studio:connect", source: "server" });
    return { ok: false, error: "Something went wrong. The error has been logged; try connecting again." };
  }
}
