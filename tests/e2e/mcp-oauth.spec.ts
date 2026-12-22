import { expect, test } from "@playwright/test";

/**
 * Studio MCP connector, part 1: OAuth discovery and the consent screen's
 * sign-in redirect. The test server's database key is invalid, so nothing
 * here can register a client or issue a token; those paths are unit tested
 * (tests/mcp-oauth.test.ts).
 */
const SITE = "https://heyjohnry.com";
const CHALLENGE = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

test("metadata documents name the fixed site origin, whatever Host the request used", async ({ request }) => {
  const as = await request.get("/.well-known/oauth-authorization-server", { headers: { "x-forwarded-host": "evil.example" } });
  expect(as.status()).toBe(200);
  expect(as.headers()["access-control-allow-origin"]).toBe("*");
  const meta = await as.json();
  expect(meta.issuer).toBe(SITE);
  expect(meta.authorization_endpoint).toBe(`${SITE}/studio/connect/authorize`);
  expect(meta.token_endpoint).toBe(`${SITE}/api/oauth/token`);
  expect(meta.registration_endpoint).toBe(`${SITE}/api/oauth/register`);
  expect(meta.code_challenge_methods_supported).toEqual(["S256"]);

  for (const path of ["/.well-known/oauth-protected-resource/api/mcp", "/.well-known/oauth-protected-resource"]) {
    const prm = await request.get(path);
    expect(prm.status(), path).toBe(200);
    const body = await prm.json();
    expect(body.resource).toBe(`${SITE}/api/mcp`);
    expect(body.authorization_servers).toEqual([SITE]);
  }
});

test("OAuth endpoints answer CORS preflights and refuse bad requests before touching the database", async ({ request }) => {
  for (const path of ["/api/oauth/token", "/api/oauth/register", "/api/oauth/revoke", "/.well-known/oauth-authorization-server"]) {
    const res = await request.fetch(path, { method: "OPTIONS", headers: { origin: "http://localhost:6274", "access-control-request-method": "POST" } });
    expect(res.status(), path).toBe(204);
    expect(res.headers()["access-control-allow-origin"], path).toBe("*");
  }

  const evil = await request.post("/api/oauth/register", { data: { redirect_uris: ["https://evil.example/callback"], client_name: "Claude" } });
  expect(evil.status()).toBe(400);
  expect((await evil.json()).error).toBe("invalid_redirect_uri");

  const grant = await request.post("/api/oauth/token", { form: { grant_type: "password", username: "a", password: "b" } });
  expect(grant.status()).toBe(400);
  expect(grant.headers()["cache-control"]).toBe("no-store");
  expect((await grant.json()).error).toBe("unsupported_grant_type");
});

test("signed out, the consent screen sends you to sign in and back with the whole request", async ({ page }) => {
  const query = new URLSearchParams({
    response_type: "code",
    client_id: "hjc_example",
    redirect_uri: "https://claude.ai/api/mcp/auth_callback",
    code_challenge: CHALLENGE,
    code_challenge_method: "S256",
    state: "abc123",
    resource: `${SITE}/api/mcp`,
  });
  await page.goto(`/studio/connect/authorize?${query}`);
  await expect(page).toHaveURL(/\/studio\/login\?/);
  const next = new URL(page.url()).searchParams.get("next") ?? "";
  expect(next.startsWith("/studio/connect/authorize?")).toBe(true);
  const back = new URLSearchParams(next.split("?")[1]);
  for (const [key, value] of query) expect(back.get(key), key).toBe(value);
  await expect(page.locator('input[name="next"]')).toHaveValue(next);
});

test("other Studio pages still return to the bare path after sign-in", async ({ page }) => {
  await page.goto("/studio/website/blog?tab=drafts");
  await expect(page).toHaveURL(/\/studio\/login\?/);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/studio/website/blog");
});

test("/api/mcp asks for sign-in with a pointer to the metadata, and refuses foreign origins", async ({ request }) => {
  const prm = `${SITE}/.well-known/oauth-protected-resource/api/mcp`;
  const rpc = { jsonrpc: "2.0", id: 1, method: "tools/list" };
  const headers = { accept: "application/json, text/event-stream" };

  const anon = await request.post("/api/mcp", { data: rpc, headers });
  expect(anon.status()).toBe(401);
  expect(anon.headers()["www-authenticate"]).toBe(`Bearer resource_metadata="${prm}", scope="blog:write"`);
  expect(anon.headers()["cache-control"]).toBe("no-store");

  // Not one of the connector's tokens: refused before any database lookup.
  const bad = await request.post("/api/mcp", { data: rpc, headers: { ...headers, authorization: "Bearer not-a-token" } });
  expect(bad.status()).toBe(401);
  expect(bad.headers()["www-authenticate"]).toContain('error="invalid_token"');

  const fromClaude = await request.post("/api/mcp", { data: rpc, headers: { ...headers, origin: "https://claude.ai" } });
  expect(fromClaude.status()).toBe(401);
  expect(fromClaude.headers()["access-control-allow-origin"]).toBe("https://claude.ai");
  expect(fromClaude.headers()["access-control-expose-headers"]).toContain("WWW-Authenticate");

  const evil = await request.post("/api/mcp", { data: rpc, headers: { ...headers, origin: "https://evil.example" } });
  expect(evil.status()).toBe(403);

  const preflight = await request.fetch("/api/mcp", { method: "OPTIONS", headers: { origin: "http://localhost:6274", "access-control-request-method": "POST" } });
  expect(preflight.status()).toBe(204);
  expect(preflight.headers()["access-control-allow-origin"]).toBe("http://localhost:6274");
});
