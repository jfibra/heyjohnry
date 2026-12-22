/**
 * Studio MCP connector, part 1: the OAuth 2.1 server (PKCE, dynamic client
 * registration, codes, rotating refresh tokens, revocation, admin checks).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import {
  authorizationServerMetadata,
  checkAuthorizeRequest,
  checkRedirectUri,
  protectedResourceMetadata,
  redirectUriMatches,
  sha256Hex,
  verifyPkce,
  type ClientRecord,
} from "../src/lib/mcp/oauth/core.ts";
import {
  OAuthError,
  REFRESH_REUSE_GRACE_MS,
  createAuthorizationCode,
  exchangeAuthorizationCode,
  refreshAccessToken,
  registerClient,
  revokeToken,
  verifyAccessToken,
  type OAuthDeps,
} from "../src/lib/mcp/oauth/service.ts";
import { handleRegister, handleRevoke, handleToken, type HandlerDeps } from "../src/lib/mcp/oauth/handlers.ts";
import { memoryOAuthStore } from "./helpers/mcp-oauth-memory.ts";

const ORIGIN = "https://heyjohnry.com";
const RESOURCE = `${ORIGIN}/api/mcp`;
const CLAUDE = "https://claude.ai/api/mcp/auth_callback";
const ADMIN = "11111111-1111-4111-8111-111111111111";

// RFC 7636, appendix B.
const VERIFIER = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

function setup() {
  const store = memoryOAuthStore();
  store.admins.set(ADMIN, { email: "owner@example.com", active: true });
  let clock = Date.parse("2026-12-22T00:00:00Z");
  const deps: OAuthDeps = { store, now: () => clock };
  const advance = (ms: number) => {
    clock += ms;
  };
  return { store, deps, advance };
}

async function connected() {
  const ctx = setup();
  const client = await registerClient(ctx.deps, { redirect_uris: [CLAUDE], client_name: "Claude" });
  const code = await createAuthorizationCode(ctx.deps, {
    clientId: client.client_id,
    userId: ADMIN,
    redirectUri: CLAUDE,
    codeChallenge: CHALLENGE,
    scope: "blog:write",
    resource: RESOURCE,
  });
  const tokens = await exchangeAuthorizationCode(ctx.deps, { code, client_id: client.client_id, redirect_uri: CLAUDE, code_verifier: VERIFIER, resource: RESOURCE });
  return { ...ctx, client, tokens };
}

const rejects = async (fn: () => Promise<unknown>, code: string) => {
  await assert.rejects(fn, (err: unknown) => err instanceof OAuthError && err.code === code);
};

// ---------------------------------------------------------------------------
test("PKCE S256 matches the RFC 7636 example and refuses anything else", () => {
  assert.equal(createHash("sha256").update(VERIFIER).digest("base64url"), CHALLENGE);
  assert.ok(verifyPkce(VERIFIER, CHALLENGE));
  assert.ok(!verifyPkce(VERIFIER.replace(/.$/, "Y"), CHALLENGE));
  assert.ok(!verifyPkce("too-short", CHALLENGE));
  assert.ok(!verifyPkce(undefined, CHALLENGE));
  assert.ok(!verifyPkce(CHALLENGE, CHALLENGE), "plain (challenge = verifier) is not accepted");
});

test("redirect URIs: Claude's callbacks and loopback only", () => {
  for (const ok of [CLAUDE, "https://claude.com/api/mcp/auth_callback", "http://localhost:6274/oauth/callback", "http://127.0.0.1:3118/callback", "http://localhost/callback"]) {
    assert.ok(checkRedirectUri(ok).ok, ok);
  }
  for (const bad of [
    "https://evil.example/callback",
    "http://claude.ai/api/mcp/auth_callback",
    "https://claude.ai/api/mcp/other",
    "https://claude.ai.evil.example/api/mcp/auth_callback",
    "https://localhost/callback",
    "http://localhost:6274/cb#frag",
    "http://user:pw@localhost/cb",
    "javascript:alert(1)",
    "",
    42,
  ]) {
    assert.ok(!checkRedirectUri(bad).ok, String(bad));
  }
  // Loopback may change port (RFC 8252), nothing else may change.
  assert.ok(redirectUriMatches(["http://localhost:6274/oauth/callback"], "http://localhost:51234/oauth/callback"));
  assert.ok(!redirectUriMatches(["http://localhost:6274/oauth/callback"], "http://localhost:6274/other"));
  assert.ok(!redirectUriMatches(["http://localhost:6274/oauth/callback"], "http://127.0.0.1:6274/oauth/callback"));
  assert.ok(!redirectUriMatches([CLAUDE], "https://claude.ai:8443/api/mcp/auth_callback"));
  assert.ok(redirectUriMatches([CLAUDE], CLAUDE));
});

test("metadata documents advertise PKCE S256, public clients and the MCP resource", () => {
  const as = authorizationServerMetadata(ORIGIN);
  assert.equal(as.issuer, ORIGIN);
  assert.equal(as.authorization_endpoint, `${ORIGIN}/studio/connect/authorize`);
  assert.equal(as.token_endpoint, `${ORIGIN}/api/oauth/token`);
  assert.equal(as.registration_endpoint, `${ORIGIN}/api/oauth/register`);
  assert.deepEqual(as.code_challenge_methods_supported, ["S256"]);
  assert.deepEqual(as.token_endpoint_auth_methods_supported, ["none"]);
  assert.ok(!("client_id_metadata_document_supported" in as), "Claude uses DCR unless CIMD is advertised");
  const prm = protectedResourceMetadata(ORIGIN);
  assert.equal(prm.resource, RESOURCE);
  assert.deepEqual(prm.authorization_servers, [ORIGIN]);
});

test("authorization requests: bad clients are shown an error, other problems go back to the client", () => {
  const client: ClientRecord = {
    client_id: "hjc_test",
    client_name: "Claude",
    redirect_uris: [CLAUDE],
    client_uri: null,
    software_id: null,
    software_version: null,
    created_at: "",
    last_used_at: null,
  };
  const good = { response_type: "code", client_id: "hjc_test", redirect_uri: CLAUDE, code_challenge: CHALLENGE, code_challenge_method: "S256", state: "xyz", resource: RESOURCE };

  const ok = checkAuthorizeRequest(good, client, ORIGIN);
  assert.ok(ok.ok);
  assert.equal(ok.request.resource, RESOURCE);
  assert.equal(ok.request.state, "xyz");

  const noRedirect = checkAuthorizeRequest({ ...good, redirect_uri: undefined }, client, ORIGIN);
  assert.ok(noRedirect.ok && noRedirect.request.redirectUri === CLAUDE, "the only registered URI is used");

  const unknown = checkAuthorizeRequest(good, null, ORIGIN);
  assert.ok(!unknown.ok && unknown.kind === "fatal");
  const otherRedirect = checkAuthorizeRequest({ ...good, redirect_uri: "https://evil.example/cb" }, client, ORIGIN);
  assert.ok(!otherRedirect.ok && otherRedirect.kind === "fatal", "never redirect to an unregistered URI");

  for (const [change, error] of [
    [{ code_challenge: undefined }, "invalid_request"],
    [{ code_challenge_method: "plain" }, "invalid_request"],
    [{ code_challenge: "short" }, "invalid_request"],
    [{ response_type: "token" }, "unsupported_response_type"],
    [{ resource: "https://other.example/api/mcp" }, "invalid_target"],
  ] as const) {
    const r = checkAuthorizeRequest({ ...good, ...change }, client, ORIGIN);
    assert.ok(!r.ok && r.kind === "redirect", JSON.stringify(change));
    const url = new URL(r.redirectTo);
    assert.equal(url.origin + url.pathname, CLAUDE);
    assert.equal(url.searchParams.get("error"), error);
    assert.equal(url.searchParams.get("state"), "xyz");
    assert.equal(url.searchParams.get("iss"), ORIGIN);
  }
});

test("dynamic client registration", async () => {
  const { deps, store } = setup();
  const reg = await registerClient(deps, {
    redirect_uris: [CLAUDE, CLAUDE],
    client_name: "Claude",
    token_endpoint_auth_method: "client_secret_post",
    grant_types: ["authorization_code", "refresh_token"],
  });
  assert.match(reg.client_id, /^hjc_[A-Za-z0-9_-]{22}$/);
  assert.deepEqual(reg.redirect_uris, [CLAUDE], "duplicates removed");
  assert.equal(reg.token_endpoint_auth_method, "none", "every client is public");
  assert.ok(!("client_secret" in reg));
  assert.ok(store.clients.has(reg.client_id));

  await rejects(() => registerClient(deps, { redirect_uris: ["https://evil.example/cb"] }), "invalid_redirect_uri");
  await rejects(() => registerClient(deps, { redirect_uris: [] }), "invalid_client_metadata");
  await rejects(() => registerClient(deps, {}), "invalid_client_metadata");
  await rejects(() => registerClient(deps, { redirect_uris: [CLAUDE], grant_types: ["client_credentials"] }), "invalid_client_metadata");
  await rejects(() => registerClient(deps, { redirect_uris: [CLAUDE], response_types: ["token"] }), "invalid_client_metadata");
});

test("code exchange issues tokens once, for the right client, redirect and verifier", async () => {
  const { deps, store, client, tokens } = await connected();
  assert.match(tokens.access_token, /^hjat_/);
  assert.match(tokens.refresh_token, /^hjrt_/);
  assert.equal(tokens.expires_in, 3600);
  assert.equal(tokens.token_type, "Bearer");
  // Only digests are stored.
  assert.ok(store.tokens.has(sha256Hex(tokens.access_token)));
  for (const t of store.tokens.values()) assert.ok(!JSON.stringify(t).includes(tokens.access_token));

  const ctx = await verifyAccessToken(deps, tokens.access_token, RESOURCE);
  assert.equal(ctx?.userId, ADMIN);
  assert.equal(ctx?.email, "owner@example.com");
  assert.equal(ctx?.clientId, client.client_id);
  assert.equal(await verifyAccessToken(deps, tokens.access_token, "https://other.example/api/mcp"), null, "audience-bound");
  assert.equal(await verifyAccessToken(deps, tokens.refresh_token, RESOURCE), null, "a refresh token is not an access token");

  const newCode = (redirectUri = CLAUDE) =>
    createAuthorizationCode(deps, { clientId: client.client_id, userId: ADMIN, redirectUri, codeChallenge: CHALLENGE, scope: "blog:write", resource: RESOURCE });
  const base = { client_id: client.client_id, redirect_uri: CLAUDE, code_verifier: VERIFIER };

  const once = await newCode();
  await exchangeAuthorizationCode(deps, { ...base, code: once });
  await rejects(() => exchangeAuthorizationCode(deps, { ...base, code: once }), "invalid_grant");

  await rejects(async () => exchangeAuthorizationCode(deps, { ...base, code: await newCode(), code_verifier: VERIFIER.replace(/^./, "x") }), "invalid_grant");
  await rejects(async () => exchangeAuthorizationCode(deps, { ...base, code: await newCode(), redirect_uri: "http://localhost:1234/cb" }), "invalid_grant");
  await rejects(async () => exchangeAuthorizationCode(deps, { ...base, code: await newCode(), resource: "https://other.example/api/mcp" }), "invalid_target");

  const other = await registerClient(deps, { redirect_uris: [CLAUDE] });
  await rejects(async () => exchangeAuthorizationCode(deps, { ...base, code: await newCode(), client_id: other.client_id }), "invalid_grant");
  await rejects(async () => exchangeAuthorizationCode(deps, { ...base, code: await newCode(), client_id: "hjc_unknown" }), "invalid_client");
});

test("codes expire after five minutes and access tokens after an hour", async () => {
  const { deps, client, tokens, advance } = await connected();
  const code = await createAuthorizationCode(deps, { clientId: client.client_id, userId: ADMIN, redirectUri: CLAUDE, codeChallenge: CHALLENGE, scope: "blog:write", resource: RESOURCE });
  advance(5 * 60 * 1000 + 1);
  await rejects(() => exchangeAuthorizationCode(deps, { code, client_id: client.client_id, redirect_uri: CLAUDE, code_verifier: VERIFIER }), "invalid_grant");
  advance(55 * 60 * 1000);
  assert.equal(await verifyAccessToken(deps, tokens.access_token, RESOURCE), null);
});

test("refresh tokens rotate; a reused one ends the connection after the grace period", async () => {
  const { deps, store, client, tokens, advance } = await connected();
  const next = await refreshAccessToken(deps, { refresh_token: tokens.refresh_token, client_id: client.client_id, resource: RESOURCE });
  assert.notEqual(next.refresh_token, tokens.refresh_token);
  assert.ok(await verifyAccessToken(deps, next.access_token, RESOURCE));

  // A racing second refresh with the old token: refused, connection kept.
  await rejects(() => refreshAccessToken(deps, { refresh_token: tokens.refresh_token, client_id: client.client_id }), "invalid_grant");
  assert.ok(await verifyAccessToken(deps, next.access_token, RESOURCE));

  // The same old token much later: someone else has a copy, so the grant is revoked.
  advance(REFRESH_REUSE_GRACE_MS + 1000);
  await rejects(() => refreshAccessToken(deps, { refresh_token: tokens.refresh_token, client_id: client.client_id }), "invalid_grant");
  assert.equal(await verifyAccessToken(deps, next.access_token, RESOURCE), null);
  assert.ok([...store.grants.values()].every((g) => g.revoked_at));
  await rejects(() => refreshAccessToken(deps, { refresh_token: next.refresh_token, client_id: client.client_id }), "invalid_grant");
});

test("refresh needs the same client and an active administrator", async () => {
  const { deps, store, tokens, client } = await connected();
  const other = await registerClient(deps, { redirect_uris: [CLAUDE] });
  await rejects(() => refreshAccessToken(deps, { refresh_token: tokens.refresh_token, client_id: other.client_id }), "invalid_grant");
  const stillValid = await refreshAccessToken(deps, { refresh_token: tokens.refresh_token, client_id: client.client_id });
  assert.ok(stillValid.access_token, "a wrong client's attempt doesn't use up the real client's token");

  const again = await connected();
  again.store.admins.set(ADMIN, { email: "owner@example.com", active: false });
  assert.equal(await verifyAccessToken(again.deps, again.tokens.access_token, RESOURCE), null, "deactivated admin: access token stops working");
  await rejects(() => refreshAccessToken(again.deps, { refresh_token: again.tokens.refresh_token, client_id: again.client.client_id }), "invalid_grant");
  assert.ok(store);
});

test("a deactivated administrator can't exchange a code", async () => {
  const { deps, store } = setup();
  const client = await registerClient(deps, { redirect_uris: [CLAUDE] });
  const code = await createAuthorizationCode(deps, { clientId: client.client_id, userId: ADMIN, redirectUri: CLAUDE, codeChallenge: CHALLENGE, scope: "blog:write", resource: RESOURCE });
  store.admins.set(ADMIN, { email: "owner@example.com", active: false });
  await rejects(() => exchangeAuthorizationCode(deps, { code, client_id: client.client_id, redirect_uri: CLAUDE, code_verifier: VERIFIER }), "invalid_grant");
});

test("revocation: an access token ends itself, a refresh token or Studio's Disconnect ends the grant", async () => {
  const a = await connected();
  await revokeToken(a.deps, a.tokens.access_token);
  assert.equal(await verifyAccessToken(a.deps, a.tokens.access_token, RESOURCE), null);
  const fresh = await refreshAccessToken(a.deps, { refresh_token: a.tokens.refresh_token, client_id: a.client.client_id });
  assert.ok(await verifyAccessToken(a.deps, fresh.access_token, RESOURCE));

  await revokeToken(a.deps, fresh.refresh_token);
  assert.equal(await verifyAccessToken(a.deps, fresh.access_token, RESOURCE), null);

  const b = await connected();
  const grant = [...b.store.grants.values()][0]!;
  await b.store.revokeGrant(grant.id, new Date().toISOString()); // what Studio's Disconnect does
  assert.equal(await verifyAccessToken(b.deps, b.tokens.access_token, RESOURCE), null);
  await rejects(() => refreshAccessToken(b.deps, { refresh_token: b.tokens.refresh_token, client_id: b.client.client_id }), "invalid_grant");

  await revokeToken(b.deps, "hjat_unknown"); // unknown tokens are ignored
});

test("reconnecting the same app reuses its grant", async () => {
  const { deps, store, client } = await connected();
  const code = await createAuthorizationCode(deps, { clientId: client.client_id, userId: ADMIN, redirectUri: CLAUDE, codeChallenge: CHALLENGE, scope: "blog:write", resource: RESOURCE });
  await exchangeAuthorizationCode(deps, { code, client_id: client.client_id, redirect_uri: CLAUDE, code_verifier: VERIFIER });
  assert.equal(store.grants.size, 1);
});

// ---------------------------------------------------------------------------
// HTTP handlers
// ---------------------------------------------------------------------------
function handlerDeps(base: OAuthDeps, limitOk = true): HandlerDeps {
  return { ...base, origin: ORIGIN, rateLimit: async () => ({ ok: limitOk, retryAfterSeconds: 60 }), clientKey: () => "test" };
}

const form = (params: Record<string, string>) =>
  new Request(`${ORIGIN}/api/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params) });

test("token endpoint: form-encoded grants, OAuth errors, no caching", async () => {
  const { deps, client } = await connected();
  const code = await createAuthorizationCode(deps, { clientId: client.client_id, userId: ADMIN, redirectUri: CLAUDE, codeChallenge: CHALLENGE, scope: "blog:write", resource: RESOURCE });
  const res = await handleToken(form({ grant_type: "authorization_code", code, client_id: client.client_id, redirect_uri: CLAUDE, code_verifier: VERIFIER }), handlerDeps(deps));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.equal(res.headers.get("access-control-allow-origin"), "*");
  const body = (await res.json()) as { access_token: string; refresh_token: string };
  assert.match(body.access_token, /^hjat_/);

  const refreshed = await handleToken(form({ grant_type: "refresh_token", refresh_token: body.refresh_token, client_id: client.client_id }), handlerDeps(deps));
  assert.equal(refreshed.status, 200);

  const bad = await handleToken(form({ grant_type: "password", username: "a", password: "b" }), handlerDeps(deps));
  assert.equal(bad.status, 400);
  assert.equal(((await bad.json()) as { error: string }).error, "unsupported_grant_type");

  const unknown = await handleToken(form({ grant_type: "refresh_token", refresh_token: "hjrt_x", client_id: "hjc_nope" }), handlerDeps(deps));
  assert.equal(unknown.status, 401);
  assert.equal(((await unknown.json()) as { error: string }).error, "invalid_client");

  const dead = await handleToken(form({ grant_type: "refresh_token", refresh_token: "hjrt_dead", client_id: client.client_id }), handlerDeps(deps));
  assert.equal(dead.status, 400);
  assert.equal(((await dead.json()) as { error: string }).error, "invalid_grant", "Claude expects invalid_grant for a dead refresh token");

  const limited = await handleToken(form({ grant_type: "refresh_token" }), handlerDeps(deps, false));
  assert.equal(limited.status, 429);
  assert.equal(limited.headers.get("retry-after"), "60");
});

test("token endpoint: database failures stay generic and are reported", async () => {
  const { deps } = setup();
  const reported: unknown[] = [];
  const broken: HandlerDeps = {
    ...handlerDeps(deps),
    store: { ...deps.store, getClient: async () => Promise.reject(new Error("connection refused: secret details")) },
    onError: (err) => {
      reported.push(err);
    },
  };
  const res = await handleToken(form({ grant_type: "refresh_token", refresh_token: "hjrt_x", client_id: "hjc_x" }), broken);
  assert.equal(res.status, 500);
  const text = await res.text();
  assert.ok(!text.includes("secret details"));
  assert.equal(reported.length, 1);
});

test("registration endpoint and revocation endpoint", async () => {
  const { deps } = setup();
  const ok = await handleRegister(
    new Request(`${ORIGIN}/api/oauth/register`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ redirect_uris: [CLAUDE], client_name: "Claude" }) }),
    handlerDeps(deps)
  );
  assert.equal(ok.status, 201);
  const reg = (await ok.json()) as { client_id: string };
  assert.match(reg.client_id, /^hjc_/);

  const bad = await handleRegister(new Request(`${ORIGIN}/api/oauth/register`, { method: "POST", body: "not json" }), handlerDeps(deps));
  assert.equal(bad.status, 400);
  assert.equal(((await bad.json()) as { error: string }).error, "invalid_client_metadata");

  const evil = await handleRegister(
    new Request(`${ORIGIN}/api/oauth/register`, { method: "POST", body: JSON.stringify({ redirect_uris: ["https://evil.example/cb"] }) }),
    handlerDeps(deps)
  );
  assert.equal(((await evil.json()) as { error: string }).error, "invalid_redirect_uri");

  const limited = await handleRegister(new Request(`${ORIGIN}/api/oauth/register`, { method: "POST", body: "{}" }), handlerDeps(deps, false));
  assert.equal(limited.status, 429);

  const revoked = await handleRevoke(form({ token: "hjat_whatever" }), handlerDeps(deps));
  assert.equal(revoked.status, 200, "RFC 7009: unknown tokens still get 200");
});
