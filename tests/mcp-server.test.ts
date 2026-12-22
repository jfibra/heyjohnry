/**
 * Studio MCP connector, part 2: /api/mcp end to end through the official
 * SDK (Streamable HTTP, stateless JSON responses) with in-memory stores:
 * the bearer challenge, the Origin check, tools/list, tool calls and the
 * audit log. Also checks which tables the connector's code can touch.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { handleMcpRequest, originAllowed, type McpHttpDeps } from "../src/lib/mcp/http.ts";
import { createBlogMcpServer, type AuditEntry } from "../src/lib/mcp/server.ts";
import { createAuthorizationCode, exchangeAuthorizationCode, registerClient, revokeToken, type OAuthDeps } from "../src/lib/mcp/oauth/service.ts";
import type { AgentContext, BlogDeps } from "../src/lib/mcp/blog/service.ts";
import { memoryOAuthStore } from "./helpers/mcp-oauth-memory.ts";
import { STORAGE_ORIGIN, memoryBlogStore } from "./helpers/mcp-blog-memory.ts";

const ORIGIN = "https://heyjohnry.com";
const ENDPOINT = `${ORIGIN}/api/mcp`;
const CLAUDE = "https://claude.ai/api/mcp/auth_callback";
const ADMIN = "11111111-1111-4111-8111-111111111111";
const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";
const PRM = `${ORIGIN}/.well-known/oauth-protected-resource/api/mcp`;

async function setup() {
  const clock = Date.parse("2026-12-22T00:00:00Z");
  const now = () => clock;
  const oauthStore = memoryOAuthStore();
  oauthStore.admins.set(ADMIN, { email: "owner@example.com", active: true });
  const oauth: OAuthDeps = { store: oauthStore, now };
  const client = await registerClient(oauth, { redirect_uris: [CLAUDE], client_name: "Claude" });
  const code = await createAuthorizationCode(oauth, { clientId: client.client_id, userId: ADMIN, redirectUri: CLAUDE, codeChallenge: CHALLENGE, scope: "blog:write", resource: ENDPOINT });
  const tokens = await exchangeAuthorizationCode(oauth, { code, client_id: client.client_id, redirect_uri: CLAUDE, code_verifier: VERIFIER, resource: ENDPOINT });

  const blogStore = memoryBlogStore(now);
  const blog: BlogDeps = { store: blogStore, siteOrigin: ORIGIN, storageOrigin: STORAGE_ORIGIN, now };
  const audit: { ctx: AgentContext; entry: AuditEntry }[] = [];
  const errors: unknown[] = [];
  const rejected: string[] = [];
  const deps: McpHttpDeps = {
    origin: ORIGIN,
    oauth,
    audit: async (ctx, entry) => void audit.push({ ctx, entry }),
    onError: (err) => void errors.push(err),
    onRejectedOrigin: (o) => void rejected.push(o),
    createServer: (ctx, tracker) => createBlogMcpServer(ctx, { blog, audit: deps.audit, onError: deps.onError }, tracker),
  };
  let nextId = 1;
  const rpc = async (method: string, params?: unknown, headers: Record<string, string> = {}) => {
    const res = await handleMcpRequest(
      new Request(ENDPOINT, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          accept: "application/json, text/event-stream",
          authorization: `Bearer ${tokens.access_token}`,
          ...headers,
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method, ...(params === undefined ? {} : { params }) }),
      }),
      deps
    );
    return { res, body: res.status === 200 ? await res.json() : await res.text() };
  };
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const { res, body } = await rpc("tools/call", { name, arguments: args });
    assert.equal(res.status, 200);
    const result = body.result as { content: { type: string; text: string }[]; isError?: boolean };
    return { isError: Boolean(result.isError), text: result.content[0]!.text };
  };
  return { deps, oauth, tokens, blogStore, audit, errors, rejected, rpc, call };
}

const draft = {
  title: "Why your business needs a website",
  excerpt: "A short case for owning your site.",
  content: "Body text.\n\n<!-- TODO-JOHNRY: add a real example -->",
  category: "business-growth",
};

// ---------------------------------------------------------------------------
test("without a token: 401 with the protected-resource metadata in WWW-Authenticate", async () => {
  const { deps } = await setup();
  const res = await handleMcpRequest(new Request(ENDPOINT, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }), deps);
  assert.equal(res.status, 401);
  assert.equal(res.headers.get("www-authenticate"), `Bearer resource_metadata="${PRM}", scope="blog:write"`);
  assert.equal(res.headers.get("cache-control"), "no-store");
});

test("a bad token, a refresh token or a revoked connection is refused with invalid_token", async () => {
  const { oauth, tokens, rpc } = await setup();
  const bad = await rpc("tools/list", undefined, { authorization: "Bearer hjat_not-a-real-token" });
  assert.equal(bad.res.status, 401);
  assert.match(bad.res.headers.get("www-authenticate")!, new RegExp(`resource_metadata="${PRM}".*error="invalid_token"`));
  assert.equal((await rpc("tools/list", undefined, { authorization: `Bearer ${tokens.refresh_token}` })).res.status, 401, "a refresh token isn't an access token");

  assert.equal((await rpc("tools/list")).res.status, 200);
  await revokeToken(oauth, tokens.refresh_token);
  assert.equal((await rpc("tools/list")).res.status, 401, "disconnecting ends access at once");
});

test("an administrator who is deactivated loses access", async () => {
  const { oauth, rpc } = await setup();
  (oauth.store as ReturnType<typeof memoryOAuthStore>).admins.set(ADMIN, { email: "owner@example.com", active: false });
  assert.equal((await rpc("tools/list")).res.status, 401);
});

test("Origin: Claude's server calls (no Origin), claude.ai and localhost pass; other sites don't", async () => {
  const { rpc, rejected } = await setup();
  assert.equal((await rpc("tools/list")).res.status, 200);
  const fromClaude = await rpc("tools/list", undefined, { origin: "https://claude.ai" });
  assert.equal(fromClaude.res.status, 200);
  assert.equal(fromClaude.res.headers.get("access-control-allow-origin"), "https://claude.ai");
  assert.equal((await rpc("tools/list", undefined, { origin: "http://localhost:6274" })).res.status, 200, "MCP Inspector");
  const evil = await rpc("tools/list", undefined, { origin: "https://evil.example" });
  assert.equal(evil.res.status, 403);
  assert.deepEqual(rejected, ["https://evil.example"]);

  for (const ok of [null, ORIGIN, "https://claude.ai", "https://claude.com", "https://www.anthropic.com", "http://127.0.0.1:6274", "http://localhost:3000"]) {
    assert.ok(originAllowed(ok, ORIGIN), String(ok));
  }
  for (const bad of ["https://evil.example", "http://claude.ai", "https://claude.ai.evil.example", "https://notclaude.ai", "null", "https://heyjohnry.com.evil.example"]) {
    assert.ok(!originAllowed(bad, ORIGIN), bad);
  }
});

test("only POST is served; preflight works for allowed origins", async () => {
  const { deps, tokens } = await setup();
  const get = await handleMcpRequest(new Request(ENDPOINT, { method: "GET", headers: { authorization: `Bearer ${tokens.access_token}`, accept: "text/event-stream" } }), deps);
  assert.equal(get.status, 405);
  const pre = await handleMcpRequest(new Request(ENDPOINT, { method: "OPTIONS", headers: { origin: "https://claude.ai", "access-control-request-method": "POST" } }), deps);
  assert.equal(pre.status, 204);
  assert.match(pre.headers.get("access-control-allow-headers")!, /Authorization/);
  const badPre = await handleMcpRequest(new Request(ENDPOINT, { method: "OPTIONS", headers: { origin: "https://evil.example" } }), deps);
  assert.equal(badPre.status, 403);
});

test("initialize and tools/list: eight tools, none that publish, unpublish or delete", async () => {
  const { rpc } = await setup();
  const init = await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } });
  assert.equal(init.res.status, 200);
  assert.equal(init.body.result.serverInfo.name, "heyjohnry-studio-blog");
  assert.match(init.body.result.instructions, /Never invent client names/);
  assert.equal(init.res.headers.get("mcp-session-id"), null, "stateless");

  const { body } = await rpc("tools/list");
  const tools = body.result.tools as { name: string; annotations: Record<string, boolean>; inputSchema: { properties?: Record<string, unknown>; additionalProperties?: boolean } }[];
  assert.deepEqual(tools.map((t) => t.name).sort(), [
    "create_post",
    "get_post",
    "list_categories",
    "list_posts",
    "list_site_pages",
    "list_tags",
    "update_post",
    "upload_cover_image",
  ]);
  assert.ok(!tools.some((t) => /publish|delete|remove/.test(t.name)));
  for (const t of tools) {
    assert.equal(t.annotations.destructiveHint, false, t.name);
    assert.equal(t.inputSchema.additionalProperties, false, `${t.name} refuses unknown fields`);
  }
  assert.deepEqual(
    tools.filter((t) => t.annotations.readOnlyHint).map((t) => t.name).sort(),
    ["get_post", "list_categories", "list_posts", "list_site_pages", "list_tags"]
  );
  const create = tools.find((t) => t.name === "create_post")!;
  assert.deepEqual((create.inputSchema.properties!.status as { enum: string[] }).enum, ["draft", "scheduled"]);
});

test("tool calls work through the SDK and every call is audited", async () => {
  const { call, audit, blogStore } = await setup();
  const cats = await call("list_categories");
  assert.ok(!cats.isError);
  assert.match(cats.text, /business-growth/);

  const created = await call("create_post", draft);
  assert.ok(!created.isError, created.text);
  const out = JSON.parse(created.text);
  assert.equal(out.status, "draft");
  assert.equal(blogStore.posts.get(out.id)!.agent!.client_name, "Claude");

  const dup = await call("create_post", draft);
  assert.ok(dup.isError);
  assert.match(dup.text, /already exists/);

  assert.deepEqual(
    audit.map((a) => [a.entry.action, a.entry.ok]),
    [
      ["mcp.read.list_categories", true],
      ["mcp.create_post", true],
      ["mcp.create_post", false],
    ]
  );
  const logged = audit[1]!;
  assert.equal(logged.ctx.userId, ADMIN);
  assert.equal(logged.ctx.email, "owner@example.com");
  assert.equal(logged.entry.entityId, out.id);
  assert.match(logged.entry.summary, /^Claude drafted “Why your business needs a website”/, "named after the connected app");
  const args = (logged.entry.metadata as { args: Record<string, unknown> }).args;
  assert.equal(args.content, undefined, "the post body isn't copied into the log");
  assert.equal(args.content_chars, draft.content.length);
  assert.equal((logged.entry.metadata as { client: string }).client, "Claude");
  assert.match(audit[2]!.entry.summary, /create_post refused: A post titled/);
});

test("calls the SDK refuses before a tool runs are refused and still audited", async () => {
  const { call, audit, blogStore } = await setup();
  const published = await call("create_post", { ...draft, status: "published" });
  assert.ok(published.isError);
  assert.match(published.text, /status/);
  const extra = await call("create_post", { ...draft, published_at: "2026-12-21T00:00:00Z" });
  assert.ok(extra.isError, "unknown fields are refused, not silently dropped");
  assert.match(extra.text, /published_at/);
  const cover = await call("upload_cover_image", { image_url: "https://export.canva.example/design.png?signature=SECRET123&expires=1" });
  assert.ok(cover.isError, "nothing at that address in the test store");
  const unknown = await call("delete_post", { id: "x" });
  assert.ok(unknown.isError);
  assert.equal(blogStore.posts.size, 0);
  assert.deepEqual(
    audit.map((a) => [a.entry.action, a.entry.ok]),
    [
      ["mcp.create_post", false],
      ["mcp.create_post", false],
      ["mcp.upload_cover_image", false],
      ["mcp.delete_post", false],
    ]
  );
  const coverArgs = (audit[2]!.entry.metadata as { args: Record<string, unknown> }).args;
  assert.equal(coverArgs.image_url, "https://export.canva.example/design.png");
  assert.doesNotMatch(JSON.stringify(audit), /SECRET123/);
});

test("an unexpected error returns a generic message and is reported", async () => {
  const { call, blogStore, errors, audit } = await setup();
  blogStore.listCategories = async () => {
    throw new Error("connection reset with secret detail");
  };
  const res = await call("list_categories");
  assert.ok(res.isError);
  assert.doesNotMatch(res.text, /secret detail/);
  assert.match(res.text, /Something went wrong/);
  assert.equal(errors.length, 1);
  assert.equal(audit[0]!.entry.ok, false);
});

test("malformed requests get JSON-RPC errors, not crashes", async () => {
  const { deps, tokens } = await setup();
  const res = await handleMcpRequest(
    new Request(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json, text/event-stream", authorization: `Bearer ${tokens.access_token}` },
      body: "{not json",
    }),
    deps
  );
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, -32700);
});

// ---------------------------------------------------------------------------
// The connector's code only touches its own tables and the blog's.
// ---------------------------------------------------------------------------
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : /\.tsx?$/.test(name) ? [full] : [];
  });
}

test("connector code only reads and writes the blog, its OAuth tables and the audit log", () => {
  const allowed = new Set([
    "blog_posts",
    "blog_categories",
    "blog_tags",
    "blog_post_tags",
    "blog_post_origins",
    "admin_profiles",
    "admin_activity_logs",
    "mcp_oauth_clients",
    "mcp_oauth_grants",
    "mcp_oauth_codes",
    "mcp_oauth_tokens",
  ]);
  const sources = [
    ...files("src/lib/mcp"),
    ...files("src/app/api/mcp"),
    ...files("src/app/api/oauth"),
    ...files("src/app/studio/(auth)/connect"),
    ...files("src/app/studio/(app)/settings/connected-apps"),
    "src/lib/studio/blog/shared.ts",
  ];
  const seen = new Set<string>();
  for (const file of sources) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/\.from\(\s*["'`]([a-z_]+)["'`]\s*\)/g)) {
      seen.add(m[1]!);
      assert.ok(allowed.has(m[1]!), `${file} uses table ${m[1]}`);
    }
    assert.doesNotMatch(text, /\.rpc\(/, `${file} calls a database function`);
    assert.doesNotMatch(text, /NEXT_PUBLIC_[A-Z_]*SECRET|SERVICE_ROLE/, `${file} names a secret key`);
  }
  assert.ok(seen.has("blog_posts") && seen.has("mcp_oauth_tokens") && seen.has("admin_activity_logs"));
  // Deleting a post only happens to undo a create that failed halfway.
  const store = readFileSync("src/lib/mcp/blog/supabase-store.ts", "utf8");
  assert.equal(store.match(/\.delete\(\)/g)?.length, 1);
  assert.match(store, /async deletePost\(id\) \{\s*const \{ error \} = await db\.from\("blog_posts"\)\.delete\(\)/);
});
