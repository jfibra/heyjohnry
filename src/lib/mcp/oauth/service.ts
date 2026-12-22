/**
 * The OAuth server's state changes: registering clients, issuing single-use
 * codes, exchanging them for tokens, rotating refresh tokens, revoking, and
 * checking an access token on every MCP request. Storage is behind
 * OAuthStore (supabase-store.ts in the app, an in-memory one in tests).
 */
import { z } from "zod";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  AUTH_CODE_TTL_SECONDS,
  MCP_SCOPE,
  REFRESH_TOKEN_TTL_SECONDS,
} from "../config.ts";
import {
  TOKEN_PREFIX,
  checkRedirectUri,
  randomToken,
  sameResource,
  sha256Hex,
  verifyPkce,
  type ClientRecord,
} from "./core.ts";

export interface CodeRecord {
  code_hash: string;
  client_id: string;
  user_id: string;
  redirect_uri: string;
  code_challenge: string;
  scope: string;
  resource: string;
  expires_at: string;
  used_at: string | null;
}

export interface GrantRecord {
  id: string;
  client_id: string;
  user_id: string;
  scope: string;
  resource: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}

export interface TokenRecord {
  token_hash: string;
  grant_id: string;
  kind: "access" | "refresh";
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
}

export interface OAuthStore {
  insertClient(client: ClientRecord): Promise<void>;
  getClient(clientId: string): Promise<ClientRecord | null>;
  insertCode(code: CodeRecord): Promise<void>;
  /** Atomically marks an unused, unexpired code as used and returns it; null otherwise. */
  consumeCode(codeHash: string, nowIso: string): Promise<CodeRecord | null>;
  findActiveGrant(clientId: string, userId: string): Promise<GrantRecord | null>;
  insertGrant(grant: Pick<GrantRecord, "client_id" | "user_id" | "scope" | "resource">): Promise<GrantRecord>;
  getGrant(id: string): Promise<GrantRecord | null>;
  revokeGrant(id: string, nowIso: string): Promise<void>;
  touchGrant(id: string, nowIso: string): Promise<void>;
  insertTokens(tokens: TokenRecord[]): Promise<void>;
  getToken(tokenHash: string): Promise<TokenRecord | null>;
  /** Atomically marks an unused, unrevoked, unexpired refresh token as used and returns it; null otherwise. */
  useRefreshToken(tokenHash: string, nowIso: string): Promise<TokenRecord | null>;
  revokeToken(tokenHash: string, nowIso: string): Promise<void>;
  /** Deletes the grant's expired tokens and long-expired codes. */
  pruneExpired(grantId: string, nowIso: string): Promise<void>;
  /** The administrator's email when they have an active Studio profile; null otherwise. */
  activeAdmin(userId: string): Promise<{ email: string } | null>;
}

export interface OAuthDeps {
  store: OAuthStore;
  now?: () => number;
}

/** An OAuth error response: { error, error_description } with this status. */
export class OAuthError extends Error {
  code: string;
  status: number;
  constructor(code: string, description: string, status = 400) {
    super(description);
    this.code = code;
    this.status = status;
  }
}

const iso = (ms: number) => new Date(ms).toISOString();
const nowOf = (deps: OAuthDeps) => (deps.now ? deps.now() : Date.now());

/**
 * A refresh token presented again within this time of being rotated is
 * refused without ending the connection: two requests from the same client
 * can race to refresh. Later reuse means a copy of the token is in someone
 * else's hands, so the whole grant is revoked (OAuth 2.1 section 4.3.1).
 */
export const REFRESH_REUSE_GRACE_MS = 2 * 60 * 1000;

// ---------------------------------------------------------------------------
// Dynamic client registration (RFC 7591)
// ---------------------------------------------------------------------------
const RegistrationSchema = z.looseObject({
  redirect_uris: z.array(z.unknown()).min(1, "redirect_uris needs at least one URI.").max(10, "Register at most 10 redirect URIs."),
  client_name: z.string().trim().min(1).max(200).optional(),
  client_uri: z.string().trim().max(500).optional(),
  grant_types: z.array(z.string()).max(10).optional(),
  response_types: z.array(z.string()).max(10).optional(),
  token_endpoint_auth_method: z.string().max(100).optional(),
  software_id: z.string().trim().max(200).optional(),
  software_version: z.string().trim().max(100).optional(),
});

const SUPPORTED_GRANTS = new Set(["authorization_code", "refresh_token"]);

export interface RegistrationResponse {
  client_id: string;
  client_id_issued_at: number;
  client_name: string;
  redirect_uris: string[];
  grant_types: string[];
  response_types: string[];
  token_endpoint_auth_method: "none";
  scope: string;
  client_uri?: string;
}

export async function registerClient(deps: OAuthDeps, body: unknown): Promise<RegistrationResponse> {
  const parsed = RegistrationSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new OAuthError("invalid_client_metadata", issue ? `${issue.path.join(".") || "body"}: ${issue.message}` : "Invalid registration request.");
  }
  const meta = parsed.data;
  const uris: string[] = [];
  for (const raw of meta.redirect_uris) {
    const checked = checkRedirectUri(raw);
    if (!checked.ok) throw new OAuthError("invalid_redirect_uri", checked.error);
    if (!uris.includes(checked.uri)) uris.push(checked.uri);
  }
  if (meta.grant_types && (!meta.grant_types.includes("authorization_code") || meta.grant_types.some((g) => !SUPPORTED_GRANTS.has(g)))) {
    throw new OAuthError("invalid_client_metadata", "grant_types may only be authorization_code and refresh_token.");
  }
  if (meta.response_types && meta.response_types.some((r) => r !== "code")) {
    throw new OAuthError("invalid_client_metadata", "response_types may only be code.");
  }
  let clientUri: string | null = null;
  if (meta.client_uri) {
    try {
      const u = new URL(meta.client_uri);
      if (u.protocol === "https:") clientUri = u.toString();
    } catch {
      // ignored: optional and informational only
    }
  }

  const now = nowOf(deps);
  const client: ClientRecord = {
    client_id: randomToken(TOKEN_PREFIX.client, 16),
    client_name: meta.client_name || "Unnamed app",
    redirect_uris: uris,
    client_uri: clientUri,
    software_id: meta.software_id || null,
    software_version: meta.software_version || null,
    created_at: iso(now),
    last_used_at: null,
  };
  await deps.store.insertClient(client);
  // Every client is public: PKCE protects the code, and there is no secret to leak.
  return {
    client_id: client.client_id,
    client_id_issued_at: Math.floor(now / 1000),
    client_name: client.client_name,
    redirect_uris: client.redirect_uris,
    grant_types: ["authorization_code", "refresh_token"],
    response_types: ["code"],
    token_endpoint_auth_method: "none",
    scope: MCP_SCOPE,
    ...(client.client_uri ? { client_uri: client.client_uri } : {}),
  };
}

// ---------------------------------------------------------------------------
// Codes and tokens
// ---------------------------------------------------------------------------
export async function createAuthorizationCode(
  deps: OAuthDeps,
  input: { clientId: string; userId: string; redirectUri: string; codeChallenge: string; scope: string; resource: string }
): Promise<string> {
  const code = randomToken(TOKEN_PREFIX.code);
  await deps.store.insertCode({
    code_hash: sha256Hex(code),
    client_id: input.clientId,
    user_id: input.userId,
    redirect_uri: input.redirectUri,
    code_challenge: input.codeChallenge,
    scope: input.scope,
    resource: input.resource,
    expires_at: iso(nowOf(deps) + AUTH_CODE_TTL_SECONDS * 1000),
    used_at: null,
  });
  return code;
}

export interface TokenResponse {
  access_token: string;
  token_type: "Bearer";
  expires_in: number;
  refresh_token: string;
  scope: string;
}

async function issueTokens(deps: OAuthDeps, grant: GrantRecord): Promise<TokenResponse> {
  const now = nowOf(deps);
  const access = randomToken(TOKEN_PREFIX.access);
  const refresh = randomToken(TOKEN_PREFIX.refresh);
  await deps.store.insertTokens([
    { token_hash: sha256Hex(access), grant_id: grant.id, kind: "access", expires_at: iso(now + ACCESS_TOKEN_TTL_SECONDS * 1000), used_at: null, revoked_at: null },
    { token_hash: sha256Hex(refresh), grant_id: grant.id, kind: "refresh", expires_at: iso(now + REFRESH_TOKEN_TTL_SECONDS * 1000), used_at: null, revoked_at: null },
  ]);
  await deps.store.pruneExpired(grant.id, iso(now));
  await deps.store.touchGrant(grant.id, iso(now));
  return { access_token: access, token_type: "Bearer", expires_in: ACCESS_TOKEN_TTL_SECONDS, refresh_token: refresh, scope: grant.scope };
}

const required = (value: unknown, name: string): string => {
  if (typeof value !== "string" || !value) throw new OAuthError("invalid_request", `${name} is required.`);
  return value;
};

async function requireClient(deps: OAuthDeps, clientId: unknown): Promise<ClientRecord> {
  const id = required(clientId, "client_id");
  const client = await deps.store.getClient(id);
  if (!client) throw new OAuthError("invalid_client", "Unknown client_id. Register the client again.", 401);
  return client;
}

export async function exchangeAuthorizationCode(
  deps: OAuthDeps,
  p: { code?: unknown; client_id?: unknown; redirect_uri?: unknown; code_verifier?: unknown; resource?: unknown }
): Promise<TokenResponse> {
  const code = required(p.code, "code");
  const redirectUri = required(p.redirect_uri, "redirect_uri");
  const client = await requireClient(deps, p.client_id);
  const now = nowOf(deps);

  const stored = await deps.store.consumeCode(sha256Hex(code), iso(now));
  if (!stored) throw new OAuthError("invalid_grant", "The authorization code is invalid, has expired or was already used.");
  if (stored.client_id !== client.client_id) throw new OAuthError("invalid_grant", "The authorization code was issued to another client.");
  if (stored.redirect_uri !== redirectUri) throw new OAuthError("invalid_grant", "redirect_uri doesn't match the one in the authorization request.");
  if (!verifyPkce(p.code_verifier, stored.code_challenge)) throw new OAuthError("invalid_grant", "code_verifier doesn't match the code_challenge.");
  if (typeof p.resource === "string" && !sameResource(p.resource, stored.resource)) {
    throw new OAuthError("invalid_target", `This code is for ${stored.resource}.`);
  }
  if (!(await deps.store.activeAdmin(stored.user_id))) throw new OAuthError("invalid_grant", "This account no longer has Studio access.");

  const grant =
    (await deps.store.findActiveGrant(client.client_id, stored.user_id)) ??
    (await deps.store.insertGrant({ client_id: client.client_id, user_id: stored.user_id, scope: stored.scope, resource: stored.resource }));
  return issueTokens(deps, grant);
}

export async function refreshAccessToken(
  deps: OAuthDeps,
  p: { refresh_token?: unknown; client_id?: unknown; resource?: unknown }
): Promise<TokenResponse> {
  const token = required(p.refresh_token, "refresh_token");
  const client = await requireClient(deps, p.client_id);
  const now = nowOf(deps);
  const hash = sha256Hex(token);

  const dead = () => new OAuthError("invalid_grant", "The refresh token is invalid, has expired or was already used. Connect again.");

  // Check the client before using the token up, so a wrong client can't spend the real one's token.
  const existing = await deps.store.getToken(hash);
  if (!existing || existing.kind !== "refresh") throw dead();
  const grant = await deps.store.getGrant(existing.grant_id);
  if (!grant || grant.revoked_at) throw new OAuthError("invalid_grant", "This connection was revoked in Studio. Connect again.");
  if (grant.client_id !== client.client_id) throw new OAuthError("invalid_grant", "The refresh token was issued to another client.");

  const used = await deps.store.useRefreshToken(hash, iso(now));
  if (!used) {
    const after = await deps.store.getToken(hash);
    if (after?.used_at && !after.revoked_at && now - Date.parse(after.used_at) > REFRESH_REUSE_GRACE_MS) {
      await deps.store.revokeGrant(after.grant_id, iso(now));
    }
    throw dead();
  }
  if (typeof p.resource === "string" && !sameResource(p.resource, grant.resource)) {
    throw new OAuthError("invalid_target", `This token is for ${grant.resource}.`);
  }
  if (!(await deps.store.activeAdmin(grant.user_id))) throw new OAuthError("invalid_grant", "This account no longer has Studio access.");
  return issueTokens(deps, grant);
}

/** RFC 7009: revoking a refresh token ends the whole connection; an access token ends just itself. */
export async function revokeToken(deps: OAuthDeps, token: unknown): Promise<void> {
  if (typeof token !== "string" || !token) return;
  const hash = sha256Hex(token);
  const found = await deps.store.getToken(hash);
  if (!found) return;
  const now = iso(nowOf(deps));
  if (found.kind === "refresh") await deps.store.revokeGrant(found.grant_id, now);
  else await deps.store.revokeToken(hash, now);
}

export interface AccessContext {
  userId: string;
  email: string;
  grantId: string;
  clientId: string;
  scope: string;
}

/** Only record use of a connection this often, to keep writes down. */
const TOUCH_EVERY_MS = 5 * 60 * 1000;

/** Checks a bearer token for the MCP endpoint. Null for anything not currently valid. */
export async function verifyAccessToken(deps: OAuthDeps, token: string, resource: string): Promise<AccessContext | null> {
  if (!token.startsWith(TOKEN_PREFIX.access) || token.length > 200) return null;
  const now = nowOf(deps);
  const found = await deps.store.getToken(sha256Hex(token));
  if (!found || found.kind !== "access" || found.revoked_at || Date.parse(found.expires_at) <= now) return null;
  const grant = await deps.store.getGrant(found.grant_id);
  if (!grant || grant.revoked_at || !sameResource(grant.resource, resource)) return null;
  const admin = await deps.store.activeAdmin(grant.user_id);
  if (!admin) return null;
  if (!grant.last_used_at || now - Date.parse(grant.last_used_at) > TOUCH_EVERY_MS) await deps.store.touchGrant(grant.id, iso(now));
  return { userId: grant.user_id, email: admin.email, grantId: grant.id, clientId: grant.client_id, scope: grant.scope };
}
