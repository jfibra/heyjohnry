/**
 * HTTP handlers for the OAuth endpoints: metadata, registration, token and
 * revocation. Request in, Response out, with every dependency passed in, so
 * the route files stay thin and tests call these directly.
 *
 * These endpoints use no cookies, so CORS is open (`*`): MCP Inspector and
 * other browser-based clients call them straight from the page.
 */
import {
  OAuthError,
  exchangeAuthorizationCode,
  refreshAccessToken,
  registerClient,
  revokeToken,
  type OAuthDeps,
} from "./service.ts";
import { authorizationServerMetadata, protectedResourceMetadata } from "./core.ts";

export interface Limiter {
  (key: string, limit: number, windowMs: number): Promise<{ ok: boolean; retryAfterSeconds: number }>;
}

export interface HandlerDeps extends OAuthDeps {
  /** The site's public origin, e.g. https://heyjohnry.com. */
  origin: string;
  rateLimit: Limiter;
  /** A rate-limit key for the caller (a salted digest of the address). */
  clientKey: (headers: Headers, scope: string) => string;
  /** Unexpected failures (database down…); the response stays generic. */
  onError?: (err: unknown, route: string) => void | Promise<void>;
}

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Protocol-Version",
  "Access-Control-Max-Age": "86400",
};

const NO_STORE = { "Cache-Control": "no-store", Pragma: "no-cache" };

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return Response.json(body, { status, headers: { ...CORS_HEADERS, ...NO_STORE, ...headers } });
}

function oauthError(code: string, description: string, status = 400, headers: Record<string, string> = {}): Response {
  return json({ error: code, error_description: description }, status, headers);
}

export function preflight(): Response {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export function protectedResourceMetadataResponse(origin: string): Response {
  return Response.json(protectedResourceMetadata(origin), { headers: { ...CORS_HEADERS, "Cache-Control": "public, max-age=3600" } });
}

export function authorizationServerMetadataResponse(origin: string): Response {
  return Response.json(authorizationServerMetadata(origin), { headers: { ...CORS_HEADERS, "Cache-Control": "public, max-age=3600" } });
}

async function limited(deps: HandlerDeps, req: Request, scope: string, limit: number, windowMs: number): Promise<Response | null> {
  const result = await deps.rateLimit(deps.clientKey(req.headers, scope), limit, windowMs);
  if (result.ok) return null;
  return oauthError("slow_down", "Too many requests. Try again later.", 429, { "Retry-After": String(result.retryAfterSeconds) });
}

async function failure(deps: HandlerDeps, err: unknown, route: string): Promise<Response> {
  if (err instanceof OAuthError) return oauthError(err.code, err.message, err.status);
  await deps.onError?.(err, route);
  return oauthError("server_error", "Something went wrong on the server. Try again in a minute.", 500);
}

/** application/x-www-form-urlencoded (the standard), with JSON accepted too. Basic auth may carry client_id. */
async function readParams(req: Request): Promise<Record<string, string>> {
  const type = (req.headers.get("content-type") || "").toLowerCase();
  const text = await req.text();
  if (text.length > 20_000) throw new OAuthError("invalid_request", "The request body is too large.");
  let params: Record<string, string> = {};
  if (type.includes("application/json")) {
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw new OAuthError("invalid_request", "The body isn't valid JSON.");
    }
    if (body && typeof body === "object") {
      for (const [k, v] of Object.entries(body)) if (typeof v === "string") params[k] = v;
    }
  } else {
    params = Object.fromEntries(new URLSearchParams(text));
  }
  const auth = req.headers.get("authorization");
  if (!params.client_id && auth?.toLowerCase().startsWith("basic ")) {
    try {
      const decoded = Buffer.from(auth.slice(6).trim(), "base64").toString("utf8");
      const id = decodeURIComponent(decoded.split(":")[0] ?? "");
      if (id) params.client_id = id;
    } catch {
      // ignored: client_id then counts as missing
    }
  }
  return params;
}

/** POST /api/oauth/register */
export async function handleRegister(req: Request, deps: HandlerDeps): Promise<Response> {
  const tooMany = await limited(deps, req, "oauth-register", 30, 60 * 60 * 1000);
  if (tooMany) return tooMany;
  try {
    const text = await req.text();
    if (text.length > 20_000) throw new OAuthError("invalid_client_metadata", "The registration request is too large.");
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      throw new OAuthError("invalid_client_metadata", "Send the client metadata as a JSON object.");
    }
    return json(await registerClient(deps, body), 201);
  } catch (err) {
    return failure(deps, err, "oauth:register");
  }
}

/** POST /api/oauth/token */
export async function handleToken(req: Request, deps: HandlerDeps): Promise<Response> {
  const tooMany = await limited(deps, req, "oauth-token", 300, 60 * 60 * 1000);
  if (tooMany) return tooMany;
  try {
    const params = await readParams(req);
    if (params.grant_type === "authorization_code") return json(await exchangeAuthorizationCode(deps, params));
    if (params.grant_type === "refresh_token") return json(await refreshAccessToken(deps, params));
    throw new OAuthError("unsupported_grant_type", "grant_type must be authorization_code or refresh_token.");
  } catch (err) {
    return failure(deps, err, "oauth:token");
  }
}

/** POST /api/oauth/revoke: always 200, whether or not the token existed (RFC 7009). */
export async function handleRevoke(req: Request, deps: HandlerDeps): Promise<Response> {
  const tooMany = await limited(deps, req, "oauth-revoke", 120, 60 * 60 * 1000);
  if (tooMany) return tooMany;
  try {
    const params = await readParams(req);
    await revokeToken(deps, params.token);
    return new Response(null, { status: 200, headers: { ...CORS_HEADERS, ...NO_STORE } });
  } catch (err) {
    return failure(deps, err, "oauth:revoke");
  }
}
