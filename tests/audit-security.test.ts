/**
 * What the website audit refuses to fetch: local and private addresses,
 * other schemes, and public addresses that redirect to any of those. The
 * redirect tests use a local server, which the audit reaches only in test
 * mode (AUDIT_ALLOW_LOCAL=1, never on Vercel) and only on a non-standard
 * port; DNS answers come from a stub so no test depends on the internet.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { checkAuditUrl, isLocalTestTarget, normalizeAuditUrl } from "../src/lib/audit/url.ts";
import { fetchUrl, guardedLookup, type Resolve } from "../src/lib/audit/net.ts";
import { isBlockedAddress } from "../src/lib/shortlinks/rules.ts";

const PRODUCTION: Record<string, string | undefined> = { VERCEL: "1", VERCEL_ENV: "production" };
const MSG = {
  ip: "Use the website's domain name, not an IP address.",
  local: "Enter the address of a public website, like example.com.",
  scheme: "Only web pages (http:// or https://) can be audited.",
  typedScheme: "Enter a website address that starts with http:// or https://, or just the domain.",
};
const redirectRefused = (target: string) => `The page redirects to ${target}, which isn't a public website, so the audit stopped there.`;
const redirectPrivate = (host: string) => `The page redirects to ${host}, which points to a private network, so the audit stopped there.`;

/** Inputs a visitor might type, and the refusal each gets in production. */
const TYPED: [string, string][] = [
  ["localhost", MSG.local],
  ["LOCALHOST.", MSG.local],
  ["http://localhost/", MSG.local],
  ["http://localhost:3456/", MSG.local],
  ["https://localhost:443/admin", MSG.local],
  ["localhost.localdomain", MSG.local],
  ["127.0.0.1", MSG.ip],
  ["http://127.0.0.1:8080/", MSG.ip],
  ["http://127.1/", MSG.ip],
  ["http://2130706433/", MSG.ip],
  ["http://0x7f.0.0.1/", MSG.ip],
  ["http://0177.0.0.1/", MSG.ip],
  ["0.0.0.0", MSG.ip],
  ["10.0.0.1", MSG.ip],
  ["10.255.255.254", MSG.ip],
  ["172.16.0.1", MSG.ip],
  ["172.20.10.5", MSG.ip],
  ["172.31.255.254", MSG.ip],
  ["192.168.0.1", MSG.ip],
  ["http://192.168.1.1/login", MSG.ip],
  ["169.254.169.254", MSG.ip],
  ["http://169.254.169.254/latest/meta-data/iam/", MSG.ip],
  ["169.254.1.1", MSG.ip],
  ["100.64.0.1", MSG.ip],
  ["8.8.8.8", MSG.ip], // public, but IP-only hosts are refused too
  ["[::1]", MSG.ip],
  ["http://[::1]:3456/", MSG.ip],
  ["http://[::]/", MSG.ip],
  ["http://[0:0:0:0:0:0:0:1]/", MSG.ip],
  ["http://[::ffff:127.0.0.1]/", MSG.ip],
  ["http://[::ffff:10.0.0.1]/", MSG.ip],
  ["http://[::ffff:a9fe:a9fe]/", MSG.ip],
  ["http://[fc00::1]/", MSG.ip],
  ["http://[fd12:3456:789a::1]/", MSG.ip],
  ["http://[fe80::1]/", MSG.ip],
  ["http://[2606:4700:4700::1111]/", MSG.ip],
  ["file:///etc/passwd", MSG.typedScheme],
  ["FILE:///C:/Windows/win.ini", MSG.typedScheme],
  ["ftp://example.com/", MSG.typedScheme],
  ["ftp://ftp.example.com/pub/file.txt", MSG.typedScheme],
  ["gopher://example.com/", MSG.scheme],
  ["dict://example.com:11211/", MSG.scheme],
  ["metadata.google.internal", MSG.local],
  ["http://metadata.google.internal/computeMetadata/v1/", MSG.local],
  ["printer.local", MSG.local],
  ["router.lan", MSG.local],
  ["nas.home", MSG.local],
];

test("typed addresses: localhost, private and reserved IPs, IPv6 and other schemes are refused", () => {
  for (const [input, message] of TYPED) {
    const result = normalizeAuditUrl(input, PRODUCTION);
    assert.equal(result.ok, false, `${input} should be refused`);
    if (!result.ok) assert.equal(result.error, message, input);
  }
  for (const input of ["example.com", "https://www.example.com/page", "http://example.com:80/", "https://example.com:443/"]) {
    assert.equal(normalizeAuditUrl(input, PRODUCTION).ok, true, input);
  }
  assert.equal(normalizeAuditUrl("http://user:pass@example.com/", PRODUCTION).ok, false);
  assert.equal(normalizeAuditUrl("http://example.com:8080/", PRODUCTION).ok, false);
});

test("the test-mode exception covers only the local test server on a non-standard port, and never on Vercel", () => {
  const testMode = { AUDIT_ALLOW_LOCAL: "1" };
  assert.equal(isLocalTestTarget(new URL("http://localhost:3456/"), testMode), true);
  assert.equal(isLocalTestTarget(new URL("http://127.0.0.1:3456/"), testMode), true);
  for (const url of ["http://localhost/", "http://localhost:80/", "https://localhost/", "http://localhost:443/", "http://127.0.0.1/", "http://127.0.0.2:3456/", "http://[::1]:3456/", "http://10.0.0.1:3456/"]) {
    assert.equal(checkAuditUrl(new URL(url), testMode).ok, false, url);
  }
  for (const env of [{ ...testMode, VERCEL: "1" }, { ...testMode, VERCEL_ENV: "production" }, {}]) {
    assert.equal(checkAuditUrl(new URL("http://localhost:3456/"), env).ok, false, JSON.stringify(env));
  }
});

test("addresses a name resolves to: private, loopback, link-local and IPv6 private ranges are blocked", () => {
  const blocked = [
    "127.0.0.1", "127.255.255.254", "0.0.0.0", "10.0.0.0", "10.255.255.255", "172.16.0.0", "172.31.255.255",
    "192.168.0.0", "192.168.255.255", "169.254.0.1", "169.254.169.254", "100.64.0.1", "224.0.0.1", "255.255.255.255",
    "::", "::1", "fc00::1", "fd00::1", "fdff:ffff::1", "fe80::1", "febf::1", "fe80::1%en0",
    "::ffff:127.0.0.1", "::ffff:10.0.0.1", "::ffff:a9fe:a9fe", "64:ff9b::a00:1", "2002:a00:1::1",
  ];
  for (const ip of blocked) assert.equal(isBlockedAddress(ip), true, ip);
  for (const ip of ["8.8.8.8", "1.1.1.1", "172.15.255.255", "172.32.0.0", "192.169.0.1", "2606:4700:4700::1111", "2404:6800:4005:80a::200e"]) {
    assert.equal(isBlockedAddress(ip), false, ip);
  }
});

test("the guarded lookup refuses a name if any of its addresses is private, and passes public ones through", async () => {
  const lookup = (answers: string[]) => {
    const resolve: Resolve = async () => answers.map((address) => ({ address, family: address.includes(":") ? 6 : 4 }));
    return new Promise<{ err: NodeJS.ErrnoException | null; address: unknown }>((done) =>
      guardedLookup(resolve)("site.company.com", { all: true }, (err, address) => done({ err, address })),
    );
  };
  for (const answers of [["10.0.0.5"], ["169.254.169.254"], ["::1"], ["fd00::5"], ["::ffff:192.168.1.10"], ["93.184.215.14", "10.0.0.5"], []]) {
    const { err } = await lookup(answers);
    assert.equal(err?.code, "EBLOCKED", JSON.stringify(answers));
  }
  const ok = await lookup(["93.184.215.14", "2606:2800:21f:cb07:6820:80da:af6b:8b2c"]);
  assert.equal(ok.err, null);
  assert.deepEqual((ok.address as { address: string }[]).map((a) => a.address), ["93.184.215.14", "2606:2800:21f:cb07:6820:80da:af6b:8b2c"]);
});

// ---------------------------------------------------------------------------
// Redirects: a local server stands in for a public site that redirects.
// ---------------------------------------------------------------------------
let server: Server;
let base = "";
const requests: string[] = [];
const previousAllowLocal = process.env.AUDIT_ALLOW_LOCAL;

before(async () => {
  process.env.AUDIT_ALLOW_LOCAL = "1";
  server = createServer((req, res) => {
    requests.push(req.url ?? "");
    const url = new URL(req.url ?? "/", "http://x");
    if (url.pathname === "/to") {
      res.writeHead(302, { Location: url.searchParams.get("u") ?? "/" });
      return res.end();
    }
    const chain = /^\/chain\/(\d+)$/.exec(url.pathname);
    if (chain) {
      const n = Number(chain[1]);
      res.writeHead(301, { Location: n > 1 ? `/chain/${n - 1}${url.search}` : (url.searchParams.get("u") ?? "/") });
      return res.end();
    }
    res.writeHead(200, { "Content-Type": "text/html" });
    res.end("<title>ok</title>");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise((done) => server.close(done));
  if (previousAllowLocal === undefined) delete process.env.AUDIT_ALLOW_LOCAL;
  else process.env.AUDIT_ALLOW_LOCAL = previousAllowLocal;
});

/** A DNS stub that records every name it is asked about. */
function stubDns(table: Record<string, string[]>) {
  const asked: string[] = [];
  const resolve: Resolve = async (host) => {
    asked.push(host);
    const answers = table[host];
    if (!answers) throw Object.assign(new Error(`getaddrinfo ENOTFOUND ${host}`), { code: "ENOTFOUND" });
    return answers.map((address) => ({ address, family: address.includes(":") ? 6 : 4 }));
  };
  return { asked, resolve };
}

test("the local stand-in works: a page and a redirect within it are fetched", async () => {
  const res = await fetchUrl(`${base}/to?u=${encodeURIComponent("/page")}`);
  assert.equal(res.ok, true, res.error);
  assert.equal(res.status, 200);
  assert.equal(res.hops.length, 2);
});

test("a redirect to localhost, a private or reserved IP, IPv6, file: or ftp: is refused before any request is made", async () => {
  // [redirect target, what the message shows]
  const targets: [string, string][] = [
    ["http://localhost/", "localhost"],
    ["http://localhost:80/admin", "localhost"],
    ["https://localhost/", "localhost"],
    ["http://localhost:443/", "localhost:443"],
    ["http://127.0.0.1/", "127.0.0.1"],
    ["http://127.0.0.2:3456/", "127.0.0.2:3456"],
    ["http://0x7f.0.0.1/", "127.0.0.1"],
    ["http://2130706433/", "127.0.0.1"],
    ["http://10.0.0.1/", "10.0.0.1"],
    ["http://172.16.0.1/", "172.16.0.1"],
    ["http://172.31.255.254/", "172.31.255.254"],
    ["http://192.168.1.1/", "192.168.1.1"],
    ["http://169.254.169.254/latest/meta-data/", "169.254.169.254"],
    ["http://169.254.1.1/", "169.254.1.1"],
    ["http://[::1]/", "[::1]"],
    ["http://[::ffff:127.0.0.1]/", "[::ffff:7f00:1]"],
    ["http://[fc00::1]/", "[fc00::1]"],
    ["http://[fd00::1]/", "[fd00::1]"],
    ["http://[fe80::1]/", "[fe80::1]"],
    ["file:///etc/passwd", "file:///etc/passwd"],
    ["ftp://example.com/file.txt", "ftp://example.com/file.txt"],
    ["http://metadata.google.internal/computeMetadata/v1/", "metadata.google.internal"],
  ];
  for (const [target, shown] of targets) {
    const dns = stubDns({});
    requests.length = 0;
    const res = await fetchUrl(`${base}/to?u=${encodeURIComponent(target)}`, { resolve: dns.resolve, timeoutMs: 5_000 });
    assert.equal(res.ok, false, `${target} should be refused`);
    assert.equal(res.error, redirectRefused(shown), target);
    assert.equal(res.hops.length, 1, `${target}: only the first page was requested`);
    assert.deepEqual(requests, [`/to?u=${encodeURIComponent(target)}`], `${target}: no second request`);
    assert.deepEqual(dns.asked, [], `${target}: refused before DNS`);
  }
});

test("a redirect to a public-looking name is resolved at that hop and refused when it points somewhere private", async () => {
  const table = {
    "intranet.company.com": ["10.20.30.40"],
    "metadata.company.com": ["169.254.169.254"],
    "loopback.company.com": ["127.0.0.1"],
    "v6-loopback.company.com": ["::1"],
    "v6-private.company.com": ["fd12:3456::7"],
    "mapped.company.com": ["::ffff:192.168.0.10"],
    "mixed.company.com": ["93.184.215.14", "172.16.5.4"],
  };
  const dns = stubDns(table);
  for (const host of Object.keys(table)) {
    dns.asked.length = 0;
    requests.length = 0;
    const res = await fetchUrl(`${base}/to?u=${encodeURIComponent(`https://${host}/`)}`, { resolve: dns.resolve, timeoutMs: 5_000 });
    assert.equal(res.ok, false, host);
    assert.equal(res.error, redirectPrivate(host), host);
    assert.deepEqual(dns.asked, [host], `${host} was looked up at its own hop`);
    assert.equal(requests.length, 1);
  }
});

test("DNS is checked again after each redirect: the fourth hop's name is resolved when that hop is reached", async () => {
  const dns = stubDns({ "internal-app.company.com": ["10.1.2.3"] });
  requests.length = 0;
  const q = `?u=${encodeURIComponent("http://internal-app.company.com/")}`;
  const res = await fetchUrl(`${base}/chain/3${q}`, { resolve: dns.resolve, timeoutMs: 5_000 });
  assert.equal(res.ok, false);
  assert.equal(res.error, redirectPrivate("internal-app.company.com"));
  assert.deepEqual(requests, [`/chain/3${q}`, `/chain/2${q}`, `/chain/1${q}`]);
  assert.equal(res.hops.length, 3);
  assert.deepEqual(dns.asked, ["internal-app.company.com"]);
});

test("a name that doesn't resolve stops the audit with a plain message", async () => {
  const dns = stubDns({});
  const res = await fetchUrl(`${base}/to?u=${encodeURIComponent("https://gone.company.com/")}`, { resolve: dns.resolve, timeoutMs: 5_000 });
  assert.equal(res.ok, false);
  assert.equal(res.error, "That domain doesn't exist or has no DNS records.");
  assert.deepEqual(dns.asked, ["gone.company.com"]);
});

test("outside test mode, the local server itself is refused on any port, without a request", async () => {
  delete process.env.AUDIT_ALLOW_LOCAL;
  try {
    const port = new URL(base).port;
    for (const url of [`${base}/`, `http://localhost:${port}/`]) {
      requests.length = 0;
      const res = await fetchUrl(url, { timeoutMs: 5_000 });
      assert.equal(res.ok, false, url);
      assert.ok(res.error === MSG.ip || res.error === MSG.local, `${url}: ${res.error}`);
      assert.equal(requests.length, 0, `${url}: no request reached the server`);
    }
  } finally {
    process.env.AUDIT_ALLOW_LOCAL = "1";
  }
});
