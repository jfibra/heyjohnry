/**
 * /api/mcp over Streamable HTTP, stateless (a fresh server and transport
 * per request, JSON responses), which suits serverless functions.
 *
 * Order of checks: Origin (browsers only; requests without an Origin
 * header, like Claude's server-to-server calls, pass), then the bearer
 * token (401 with WWW-Authenticate pointing at the protected-resource
 * metadata, which is how Claude finds the sign-in), then the MCP request.
 */
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ALLOWED_ORIGIN_HOSTS, MCP_SCOPE } from "./config.ts";
import { protectedResourceMetadataUrl, resourceUrl } from "./oauth/core.ts";
import { verifyAccessToken, type OAuthDeps } from "./oauth/service.ts";
import type { AgentContext } from "./blog/service.ts";
import { READ_TOOLS, type AuditLogger, type CallTracker } from "./server.ts";

export interface McpHttpDeps {
  origin: string;
  oauth: OAuthDeps;
  createServer: (ctx: AgentContext, tracker: CallTracker) => McpServer;
  audit: AuditLogger;
  onError?: (err: unknown) => void | Promise<void>;
  onRejectedOrigin?: (origin: string) => void;
}

/**
 * Browser origins that may call the endpoint: none needed by Claude (its
 * calls come from Anthropic's servers), but claude.ai, claude.com and
 * anthropic.com (and their subdomains) are allowed in case it sends one;
 * this site; and loopback, for MCP Inspector.
 */
export function originAllowed(origin: string | null, siteOrigin: string): boolean {
  if (!origin) return true;
  if (origin === siteOrigin) return true;
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if ((url.protocol === "http:" || url.protocol === "https:") && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return true;
  if (url.protocol !== "https:") return false;
  return ALLOWED_ORIGIN_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
}

function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    Vary: "Origin",
    "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id, MCP-Protocol-Version",
  };
}

function jsonResponse(body: unknown, status: number, headers: Record<string, string>): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

const rpcError = (code: number, message: string) => ({ jsonrpc: "2.0", error: { code, message }, id: null });

interface RpcMessage {
  id?: string | number;
  method?: string;
  params?: { name?: unknown; arguments?: unknown };
}

/** Tool calls the SDK refused before reaching a tool (arguments that don't match its schema) still go in the audit log. */
async function auditUnhandledCalls(body: unknown, responseText: string, tracker: CallTracker, ctx: AgentContext, audit: AuditLogger): Promise<void> {
  const messages = (Array.isArray(body) ? body : [body]) as RpcMessage[];
  const calls = messages.filter((m) => m && m.method === "tools/call" && m.id !== undefined && !tracker.audited.has(m.id));
  if (!calls.length) return;
  let replies: { id?: unknown; result?: { content?: { text?: string }[] }; error?: { message?: string } }[] = [];
  try {
    const parsed = JSON.parse(responseText || "null");
    replies = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
  } catch {
    // keep the generic reason
  }
  for (const call of calls) {
    const name = typeof call.params?.name === "string" ? call.params.name.slice(0, 60) : "unknown";
    const reply = replies.find((r) => r.id === call.id);
    const reason = (reply?.error?.message ?? reply?.result?.content?.[0]?.text ?? "The request was refused before it reached the tool.").slice(0, 300);
    const known = READ_TOOLS.has(name) ? `mcp.read.${name}` : `mcp.${/^[a-z_]+$/.test(name) ? name : "unknown_tool"}`;
    await audit(ctx, {
      action: known,
      ok: false,
      summary: `${name} refused: ${reason}`.slice(0, 500),
      metadata: { client: ctx.clientName, client_id: ctx.clientId, grant_id: ctx.grantId, error: reason },
    }).catch(() => undefined);
  }
}

export async function handleMcpRequest(req: Request, deps: McpHttpDeps): Promise<Response> {
  const origin = req.headers.get("origin");
  if (!originAllowed(origin, deps.origin)) {
    deps.onRejectedOrigin?.(origin ?? "");
    return jsonResponse(rpcError(-32000, "This origin may not call the HeyJohnry Studio MCP server."), 403, {});
  }
  const cors = corsHeaders(origin);

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        ...cors,
        "Access-Control-Allow-Methods": "POST, GET, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Authorization, Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id, Last-Event-ID",
        "Access-Control-Max-Age": "86400",
      },
    });
  }

  const prm = protectedResourceMetadataUrl(deps.origin);
  const challenge = (error?: string, description?: string) =>
    `Bearer resource_metadata="${prm}", scope="${MCP_SCOPE}"${error ? `, error="${error}", error_description="${description}"` : ""}`;

  const auth = req.headers.get("authorization") ?? "";
  const bearer = /^Bearer\s+(\S+)\s*$/i.exec(auth)?.[1];
  if (!bearer) {
    return jsonResponse(rpcError(-32001, "Sign in to HeyJohnry Studio to use this server."), 401, { ...cors, "WWW-Authenticate": challenge() });
  }

  try {
    const access = await verifyAccessToken(deps.oauth, bearer, resourceUrl(deps.origin));
    if (!access) {
      return jsonResponse(rpcError(-32001, "The access token is invalid or has expired."), 401, {
        ...cors,
        "WWW-Authenticate": challenge("invalid_token", "The access token is invalid or has expired"),
      });
    }

    // Stateless: no server-to-client stream and no sessions to end.
    if (req.method !== "POST") {
      return jsonResponse(rpcError(-32000, "Method not allowed. Send JSON-RPC requests with POST."), 405, { ...cors, Allow: "POST, OPTIONS" });
    }

    const text = await req.text();
    if (text.length > 4_500_000) return jsonResponse(rpcError(-32600, "The request is too large."), 413, cors);
    let body: unknown;
    try {
      body = JSON.parse(text);
    } catch {
      return jsonResponse(rpcError(-32700, "Parse error: the body isn't valid JSON."), 400, cors);
    }

    const client = await deps.oauth.store.getClient(access.clientId);
    const ctx: AgentContext = { userId: access.userId, email: access.email, clientId: access.clientId, clientName: client?.client_name ?? "Unknown app", grantId: access.grantId };
    const tracker: CallTracker = { audited: new Set() };
    const server = deps.createServer(ctx, tracker);
    const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    await server.connect(transport);
    try {
      const res = await transport.handleRequest(req, {
        parsedBody: body,
        authInfo: { token: bearer, clientId: access.clientId, scopes: [access.scope], extra: { userId: access.userId } },
      });
      const responseText = await res.text();
      await auditUnhandledCalls(body, responseText, tracker, ctx, deps.audit);
      const headers = new Headers(res.headers);
      for (const [k, v] of Object.entries(cors)) headers.set(k, v);
      headers.set("Cache-Control", "no-store");
      return new Response(responseText || null, { status: res.status, headers });
    } finally {
      await server.close().catch(() => undefined);
    }
  } catch (err) {
    await deps.onError?.(err);
    return jsonResponse(rpcError(-32603, "Something went wrong on the server. Try again in a minute."), 500, cors);
  }
}
