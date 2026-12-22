/**
 * In-memory OAuthStore for the connector's unit tests, with the same
 * single-use semantics as the Supabase one (consumeCode / useRefreshToken
 * succeed once).
 */
import { randomUUID } from "node:crypto";
import type { ClientRecord } from "../../src/lib/mcp/oauth/core.ts";
import type { CodeRecord, GrantRecord, OAuthStore, TokenRecord } from "../../src/lib/mcp/oauth/service.ts";

export interface MemoryOAuthStore extends OAuthStore {
  clients: Map<string, ClientRecord>;
  codes: Map<string, CodeRecord>;
  grants: Map<string, GrantRecord>;
  tokens: Map<string, TokenRecord>;
  admins: Map<string, { email: string; active: boolean }>;
}

export function memoryOAuthStore(): MemoryOAuthStore {
  const clients = new Map<string, ClientRecord>();
  const codes = new Map<string, CodeRecord>();
  const grants = new Map<string, GrantRecord>();
  const tokens = new Map<string, TokenRecord>();
  const admins = new Map<string, { email: string; active: boolean }>();
  return {
    clients,
    codes,
    grants,
    tokens,
    admins,
    async insertClient(client) {
      clients.set(client.client_id, { ...client });
    },
    async getClient(id) {
      return clients.get(id) ?? null;
    },
    async insertCode(code) {
      codes.set(code.code_hash, { ...code });
    },
    async consumeCode(hash, nowIso) {
      const c = codes.get(hash);
      if (!c || c.used_at || c.expires_at <= nowIso) return null;
      c.used_at = nowIso;
      return { ...c };
    },
    async findActiveGrant(clientId, userId) {
      return [...grants.values()].find((g) => g.client_id === clientId && g.user_id === userId && !g.revoked_at) ?? null;
    },
    async insertGrant(g) {
      const grant: GrantRecord = { ...g, id: randomUUID(), created_at: new Date().toISOString(), last_used_at: null, revoked_at: null };
      grants.set(grant.id, grant);
      return { ...grant };
    },
    async getGrant(id) {
      const g = grants.get(id);
      return g ? { ...g } : null;
    },
    async revokeGrant(id, nowIso) {
      const g = grants.get(id);
      if (g && !g.revoked_at) g.revoked_at = nowIso;
    },
    async touchGrant(id, nowIso) {
      const g = grants.get(id);
      if (g) g.last_used_at = nowIso;
    },
    async insertTokens(list) {
      for (const t of list) tokens.set(t.token_hash, { ...t });
    },
    async getToken(hash) {
      const t = tokens.get(hash);
      return t ? { ...t } : null;
    },
    async useRefreshToken(hash, nowIso) {
      const t = tokens.get(hash);
      if (!t || t.kind !== "refresh" || t.used_at || t.revoked_at || t.expires_at <= nowIso) return null;
      t.used_at = nowIso;
      return { ...t };
    },
    async revokeToken(hash, nowIso) {
      const t = tokens.get(hash);
      if (t && !t.revoked_at) t.revoked_at = nowIso;
    },
    async pruneExpired(grantId, nowIso) {
      for (const [hash, t] of tokens) if (t.grant_id === grantId && t.expires_at < nowIso) tokens.delete(hash);
    },
    async activeAdmin(userId) {
      const a = admins.get(userId);
      return a?.active ? { email: a.email } : null;
    },
  };
}
