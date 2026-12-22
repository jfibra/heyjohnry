import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import type { ClientRecord } from "./core";
import type { CodeRecord, GrantRecord, OAuthStore, TokenRecord } from "./service";

/**
 * OAuthStore on the mcp_oauth_* tables (migration 20261222090000), through
 * the service-role client. Server-side only; every input has been validated
 * by service.ts before it gets here.
 */
function check(error: { message: string } | null, what: string): void {
  if (error) throw new Error(`OAuth store: ${what} failed: ${error.message}`);
}

export function createSupabaseOAuthStore(db: SupabaseClient = getSupabaseAdmin()): OAuthStore {
  return {
    async insertClient(client) {
      const { error } = await db.from("mcp_oauth_clients").insert(client);
      check(error, "register client");
    },
    async getClient(clientId) {
      if (clientId.length > 100) return null;
      const { data, error } = await db.from("mcp_oauth_clients").select("*").eq("client_id", clientId).maybeSingle();
      check(error, "load client");
      return (data as ClientRecord | null) ?? null;
    },
    async insertCode(code) {
      const { error } = await db.from("mcp_oauth_codes").insert(code);
      check(error, "save code");
    },
    async consumeCode(codeHash, nowIso) {
      const { data, error } = await db
        .from("mcp_oauth_codes")
        .update({ used_at: nowIso })
        .eq("code_hash", codeHash)
        .is("used_at", null)
        .gt("expires_at", nowIso)
        .select("*")
        .maybeSingle();
      check(error, "use code");
      return (data as CodeRecord | null) ?? null;
    },
    async findActiveGrant(clientId, userId) {
      const { data, error } = await db
        .from("mcp_oauth_grants")
        .select("*")
        .eq("client_id", clientId)
        .eq("user_id", userId)
        .is("revoked_at", null)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      check(error, "find grant");
      return (data as GrantRecord | null) ?? null;
    },
    async insertGrant(grant) {
      const { data, error } = await db.from("mcp_oauth_grants").insert(grant).select("*").single();
      check(error, "create grant");
      return data as GrantRecord;
    },
    async getGrant(id) {
      const { data, error } = await db.from("mcp_oauth_grants").select("*").eq("id", id).maybeSingle();
      check(error, "load grant");
      return (data as GrantRecord | null) ?? null;
    },
    async revokeGrant(id, nowIso) {
      const { error } = await db.from("mcp_oauth_grants").update({ revoked_at: nowIso }).eq("id", id).is("revoked_at", null);
      check(error, "revoke grant");
    },
    async touchGrant(id, nowIso) {
      const { data, error } = await db.from("mcp_oauth_grants").update({ last_used_at: nowIso }).eq("id", id).select("client_id").maybeSingle();
      check(error, "record grant use");
      const clientId = (data as { client_id?: string } | null)?.client_id;
      if (clientId) {
        const { error: clientError } = await db.from("mcp_oauth_clients").update({ last_used_at: nowIso }).eq("client_id", clientId);
        check(clientError, "record client use");
      }
    },
    async insertTokens(tokens) {
      const { error } = await db.from("mcp_oauth_tokens").insert(tokens);
      check(error, "save tokens");
    },
    async getToken(tokenHash) {
      const { data, error } = await db.from("mcp_oauth_tokens").select("*").eq("token_hash", tokenHash).maybeSingle();
      check(error, "load token");
      return (data as TokenRecord | null) ?? null;
    },
    async useRefreshToken(tokenHash, nowIso) {
      const { data, error } = await db
        .from("mcp_oauth_tokens")
        .update({ used_at: nowIso })
        .eq("token_hash", tokenHash)
        .eq("kind", "refresh")
        .is("used_at", null)
        .is("revoked_at", null)
        .gt("expires_at", nowIso)
        .select("*")
        .maybeSingle();
      check(error, "use refresh token");
      return (data as TokenRecord | null) ?? null;
    },
    async revokeToken(tokenHash, nowIso) {
      const { error } = await db.from("mcp_oauth_tokens").update({ revoked_at: nowIso }).eq("token_hash", tokenHash).is("revoked_at", null);
      check(error, "revoke token");
    },
    async pruneExpired(grantId, nowIso) {
      const { error } = await db.from("mcp_oauth_tokens").delete().eq("grant_id", grantId).lt("expires_at", nowIso);
      check(error, "prune tokens");
      const dayAgo = new Date(Date.parse(nowIso) - 24 * 60 * 60 * 1000).toISOString();
      const { error: codeError } = await db.from("mcp_oauth_codes").delete().lt("expires_at", dayAgo);
      check(codeError, "prune codes");
    },
    async activeAdmin(userId) {
      const { data, error } = await db.from("admin_profiles").select("email, is_active").eq("user_id", userId).maybeSingle();
      check(error, "check administrator");
      const row = data as { email: string | null; is_active: boolean } | null;
      return row?.is_active ? { email: row.email ?? "" } : null;
    },
  };
}
