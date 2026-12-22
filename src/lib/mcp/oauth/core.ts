/**
 * OAuth 2.1 building blocks for the Studio MCP connector: random tokens and
 * digests, PKCE (S256 only), the redirect URIs a client may register, the
 * metadata documents (RFC 8414 and RFC 9728) and the checks on an
 * authorization request. No Next.js or database imports, so it is unit
 * tested directly (tests/mcp-oauth.test.ts).
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { CLAUDE_REDIRECT_URIS, MCP_PATH, MCP_SCOPE } from "../config.ts";

export const TOKEN_PREFIX = { access: "hjat_", refresh: "hjrt_", code: "hjac_", client: "hjc_" } as const;

/** 256 random bits, base64url, behind a short prefix that says what it is. */
export function randomToken(prefix: string, bytes = 32): string {
  return `${prefix}${randomBytes(bytes).toString("base64url")}`;
}

/** Codes and tokens are stored only as this digest. They are random, so no salt is needed. */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

const VERIFIER = /^[A-Za-z0-9._~-]{43,128}$/;
/** An S256 challenge is the base64url SHA-256 of the verifier: always 43 characters. */
const CHALLENGE = /^[A-Za-z0-9_-]{43}$/;

export function isS256Challenge(challenge: unknown): challenge is string {
  return typeof challenge === "string" && CHALLENGE.test(challenge);
}

export function verifyPkce(verifier: unknown, challenge: string): boolean {
  if (typeof verifier !== "string" || !VERIFIER.test(verifier)) return false;
  return safeEqual(createHash("sha256").update(verifier).digest("base64url"), challenge);
}

// ---------------------------------------------------------------------------
// Redirect URIs
// ---------------------------------------------------------------------------
const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLoopback(url: URL): boolean {
  return url.protocol === "http:" && LOOPBACK_HOSTS.has(url.hostname);
}

/**
 * Which redirect URIs dynamic client registration accepts: Claude's
 * connector callbacks exactly, and loopback addresses on any port (MCP
 * Inspector, Claude Code and other local tools; RFC 8252).
 */
export function checkRedirectUri(raw: unknown): { ok: true; uri: string } | { ok: false; error: string } {
  if (typeof raw !== "string" || !raw || raw.length > 500) return { ok: false, error: "Each redirect URI must be a URL of at most 500 characters." };
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, error: `"${raw.slice(0, 80)}" is not a valid URL.` };
  }
  if (url.hash) return { ok: false, error: "Redirect URIs can't contain a fragment (#)." };
  if (url.username || url.password) return { ok: false, error: "Redirect URIs can't contain a user name or password." };
  if (CLAUDE_REDIRECT_URIS.includes(raw)) return { ok: true, uri: raw };
  if (isLoopback(url)) return { ok: true, uri: raw };
  return {
    ok: false,
    error:
      "Only Claude's connector callback (https://claude.ai/api/mcp/auth_callback) and loopback addresses (http://localhost or http://127.0.0.1, for MCP Inspector and Claude Code) can be registered.",
  };
}

/** Exact match, except that a loopback redirect may use another port (RFC 8252 section 7.3). */
export function redirectUriMatches(registered: readonly string[], requested: string): boolean {
  if (registered.includes(requested)) return true;
  let req: URL;
  try {
    req = new URL(requested);
  } catch {
    return false;
  }
  if (!isLoopback(req) || req.hash || req.username || req.password) return false;
  return registered.some((r) => {
    try {
      const u = new URL(r);
      return isLoopback(u) && u.hostname === req.hostname && u.pathname === req.pathname && u.search === req.search;
    } catch {
      return false;
    }
  });
}

/** What the consent screen shows as the destination: the host, plus the port for loopback. */
export function redirectHost(uri: string): string {
  try {
    const u = new URL(uri);
    return isLoopback(u) ? `${u.hostname}:${u.port || "80"} (this computer)` : u.host;
  } catch {
    return uri;
  }
}

// ---------------------------------------------------------------------------
// Resource, scope and metadata
// ---------------------------------------------------------------------------
export function resourceUrl(origin: string): string {
  return `${origin}${MCP_PATH}`;
}

export function protectedResourceMetadataUrl(origin: string): string {
  return `${origin}/.well-known/oauth-protected-resource${MCP_PATH}`;
}

const trimSlash = (s: string) => s.replace(/\/+$/, "");

/** The resource parameter is optional; when sent it must name this server's MCP endpoint (RFC 8707). */
export function sameResource(requested: string | null | undefined, expected: string): boolean {
  if (requested === null || requested === undefined || requested === "") return true;
  return trimSlash(requested) === trimSlash(expected);
}

/**
 * There is one scope. Unknown scopes (for example offline_access or openid)
 * are ignored rather than refused, so clients that ask for extras still work;
 * the token response says what was granted.
 */
export function grantedScope(): string {
  return MCP_SCOPE;
}

export function protectedResourceMetadata(origin: string) {
  return {
    resource: resourceUrl(origin),
    authorization_servers: [origin],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ["header"],
    resource_name: "HeyJohnry Studio blog",
  };
}

export function authorizationServerMetadata(origin: string) {
  return {
    issuer: origin,
    authorization_endpoint: `${origin}/studio/connect/authorize`,
    token_endpoint: `${origin}/api/oauth/token`,
    registration_endpoint: `${origin}/api/oauth/register`,
    revocation_endpoint: `${origin}/api/oauth/revoke`,
    scopes_supported: [MCP_SCOPE],
    response_types_supported: ["code"],
    response_modes_supported: ["query"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    revocation_endpoint_auth_methods_supported: ["none"],
    authorization_response_iss_parameter_supported: true,
  };
}

// ---------------------------------------------------------------------------
// Authorization requests
// ---------------------------------------------------------------------------
export interface ClientRecord {
  client_id: string;
  client_name: string;
  redirect_uris: string[];
  client_uri: string | null;
  software_id: string | null;
  software_version: string | null;
  created_at: string;
  last_used_at: string | null;
}

export interface AuthorizeRequest {
  clientId: string;
  clientName: string;
  redirectUri: string;
  codeChallenge: string;
  state: string | null;
  scope: string;
  resource: string;
}

export type AuthorizeCheck =
  | { ok: true; request: AuthorizeRequest }
  /** Never redirect: the client or its redirect URI can't be trusted. Show the message. */
  | { ok: false; kind: "fatal"; message: string }
  /** Send the error back to the client's redirect URI. */
  | { ok: false; kind: "redirect"; redirectTo: string };

type Params = Record<string, string | string[] | undefined>;
const one = (params: Params, key: string): string | null => {
  const v = params[key];
  if (Array.isArray(v)) return v.length === 1 ? (v[0] ?? null) : null;
  return typeof v === "string" ? v : null;
};

/** Appends OAuth response parameters to a redirect URI, keeping any query it already has. */
export function withParams(uri: string, params: Record<string, string | null | undefined>): string {
  const url = new URL(uri);
  for (const [k, v] of Object.entries(params)) if (v !== null && v !== undefined) url.searchParams.set(k, v);
  return url.toString();
}

export function errorRedirect(uri: string, origin: string, error: string, description: string, state: string | null): string {
  return withParams(uri, { error, error_description: description, state, iss: origin });
}

/**
 * Validates GET /studio/connect/authorize. Problems with the client or the
 * redirect URI are shown on the page (redirecting would hand the error, or
 * worse a code, to an unchecked address); everything else goes back to the
 * client as an OAuth error.
 */
export function checkAuthorizeRequest(params: Params, client: ClientRecord | null, origin: string): AuthorizeCheck {
  const clientId = one(params, "client_id");
  if (!clientId) return { ok: false, kind: "fatal", message: "The request doesn't say which app is asking (client_id is missing)." };
  if (!client || client.client_id !== clientId) {
    return { ok: false, kind: "fatal", message: "This app isn't registered with HeyJohnry Studio. Remove the connector in Claude and add it again." };
  }

  let redirectUri = one(params, "redirect_uri");
  if (!redirectUri) {
    if (client.redirect_uris.length !== 1) return { ok: false, kind: "fatal", message: "The request doesn't say where to return (redirect_uri is missing)." };
    redirectUri = client.redirect_uris[0]!;
  }
  if (!redirectUriMatches(client.redirect_uris, redirectUri)) {
    return { ok: false, kind: "fatal", message: "The return address in this request doesn't match the one the app registered, so it was stopped." };
  }

  const state = one(params, "state");
  const fail = (error: string, description: string): AuthorizeCheck => ({
    ok: false,
    kind: "redirect",
    redirectTo: errorRedirect(redirectUri!, origin, error, description, state),
  });

  if (one(params, "response_type") !== "code") return fail("unsupported_response_type", "Only response_type=code is supported.");
  const challenge = one(params, "code_challenge");
  const method = one(params, "code_challenge_method");
  if (!challenge || method !== "S256") return fail("invalid_request", "PKCE with code_challenge_method=S256 is required.");
  if (!isS256Challenge(challenge)) return fail("invalid_request", "code_challenge must be a base64url SHA-256 digest (43 characters).");
  const resource = one(params, "resource");
  if (!sameResource(resource, resourceUrl(origin))) return fail("invalid_target", `This server only issues tokens for ${resourceUrl(origin)}.`);

  return {
    ok: true,
    request: {
      clientId,
      clientName: client.client_name,
      redirectUri,
      codeChallenge: challenge,
      state,
      scope: grantedScope(),
      resource: resourceUrl(origin),
    },
  };
}
