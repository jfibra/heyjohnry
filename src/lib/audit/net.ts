/**
 * HTTP for the website audit. Every hop, the first one and each redirect,
 * is checked with the audit's URL rules (url.ts: http(s) only, no IP
 * addresses, no local names, standard ports) and then connects through
 * guardedLookup, which resolves the name again for that hop and refuses
 * private and reserved addresses (the link shortener's list). The socket
 * connects to the address that was checked, so DNS can't change in between.
 * Bodies are capped and decompressed here.
 *
 * Plain TypeScript with relative imports, so the parsing code that uses its
 * types can be unit tested.
 */
import { request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import type { TLSSocket } from "node:tls";
import zlib from "node:zlib";
import { lookup as dnsLookup } from "node:dns/promises";
import { isBlockedAddress } from "../shortlinks/rules.ts";
import { checkAuditUrl, isLocalTestTarget } from "./url.ts";

export const AUDIT_USER_AGENT = "HeyJohnryAuditBot/1.0 (+https://heyjohnry.com/tools/website-audit)";
export const MAX_REDIRECTS = 5;

export interface Hop {
  url: string;
  status: number;
  location: string | null;
  /** Response headers of this hop (lower-case names). */
  headers: Record<string, string>;
  /** Time for this hop, connection included. */
  ms: number;
}

export interface Certificate {
  valid: boolean;
  error?: string;
  validTo?: string;
  daysLeft?: number;
  issuer?: string;
}

export interface FetchResult {
  ok: boolean;
  /** Set when the request failed outright (DNS, timeout, refused address…). */
  error?: string;
  url: string;
  finalUrl: string;
  status: number;
  headers: Record<string, string>;
  hops: Hop[];
  /** Body as text (decompressed), possibly cut at maxBytes. */
  body: string;
  /** Bytes on the wire (compressed). */
  transferBytes: number;
  /** Bytes after decompression. */
  bodyBytes: number;
  truncated: boolean;
  /** The decompressed body, only when the request asked for binary. */
  bytes?: Uint8Array;
  /** Time from sending the request on an open connection to the first byte back, for the last hop. */
  serverMs: number | null;
  /** Whole request, redirects included. */
  totalMs: number;
  certificate: Certificate | null;
}

export interface RequestOptions {
  method?: "GET" | "HEAD";
  headers?: Record<string, string>;
  /** Follow redirects (default true), up to maxRedirects. */
  follow?: boolean;
  /** Most redirects to follow (default MAX_REDIRECTS, at most 10). */
  maxRedirects?: number;
  maxBytes?: number;
  timeoutMs?: number;
  /** Don't read the body (only status and headers). */
  headersOnly?: boolean;
  /** Return the body as bytes (FetchResult.bytes) instead of text, e.g. for images. */
  binary?: boolean;
  /** Keep going when the certificate is invalid, and report it. */
  allowInvalidCert?: boolean;
  signal?: AbortSignal;
  /**
   * Runs before every request, redirect hops included; the crawlers use it to
   * pace requests to each site. It may wait, or throw to stop.
   */
  beforeRequest?: (url: URL) => Promise<void>;
  /**
   * The DNS step, replaced only in unit tests (default: the system resolver).
   * Its answers still go through the private-address check in guardedLookup.
   */
  resolve?: Resolve;
}

export type Resolve = (host: string) => Promise<{ address: string; family: number }[]>;

const systemResolve: Resolve = (host) => dnsLookup(host, { all: true, verbatim: true });

class BlockedAddressError extends Error {
  code = "EBLOCKED";
}

type LookupCallback = (err: NodeJS.ErrnoException | null, address: string | { address: string; family: number }[], family?: number) => void;

/**
 * The lookup function for http(s).request: resolves the host name, refuses
 * if any of its addresses is private or reserved, and otherwise hands the
 * checked addresses to the socket.
 */
export function guardedLookup(resolve: Resolve = systemResolve) {
  return (hostname: string, options: { all?: boolean } | undefined, callback: LookupCallback) => {
    resolve(hostname).then(
      (list) => {
        if (list.length === 0 || list.some((a) => isBlockedAddress(a.address))) {
          return callback(new BlockedAddressError(`${hostname} resolves to a private address`), "");
        }
        if (options?.all) return callback(null, list);
        callback(null, list[0].address, list[0].family);
      },
      (err: NodeJS.ErrnoException) => callback(err, ""),
    );
  };
}

const DEFAULT_HEADERS = {
  "User-Agent": AUDIT_USER_AGENT,
  Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Encoding": "br, gzip, deflate",
  "Accept-Language": "en,fil;q=0.8,*;q=0.5",
};

const CERT_ERRORS = /CERT|SELF_SIGNED|UNABLE_TO_VERIFY|ERR_TLS|HOSTNAME|ALTNAME|EPROTO/i;

function headerMap(res: IncomingMessage): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(res.headers)) {
    if (value === undefined) continue;
    out[key.toLowerCase()] = Array.isArray(value) ? value.join(", ") : String(value);
  }
  return out;
}

function certificateOf(res: IncomingMessage, now = Date.now()): Certificate | null {
  const socket = res.socket as TLSSocket | null;
  if (!socket || typeof socket.getPeerCertificate !== "function") return null;
  const cert = socket.getPeerCertificate();
  if (!cert || !cert.valid_to) return { valid: socket.authorized === true };
  const validTo = new Date(cert.valid_to);
  const daysLeft = Math.floor((validTo.getTime() - now) / 86_400_000);
  const issuer = cert.issuer ? String(cert.issuer.O || cert.issuer.CN || "") : undefined;
  return {
    valid: socket.authorized === true && daysLeft >= 0,
    error: socket.authorized ? undefined : String(socket.authorizationError || "not trusted"),
    validTo: validTo.toISOString(),
    daysLeft,
    issuer: issuer || undefined,
  };
}

function decode(buffer: Buffer, encoding: string | undefined, maxOutputLength?: number): Buffer {
  const enc = (encoding || "").toLowerCase().trim();
  // Binary downloads cap the decompressed size too, so a small compressed body can't expand without limit.
  const limit = maxOutputLength ? { maxOutputLength } : {};
  try {
    if (enc === "br") return zlib.brotliDecompressSync(buffer, limit);
    if (enc === "gzip" || enc === "x-gzip") return zlib.gunzipSync(buffer, limit);
    if (enc === "deflate") {
      try {
        return zlib.inflateSync(buffer, limit);
      } catch {
        return zlib.inflateRawSync(buffer, limit);
      }
    }
    // zstd: in Node's zlib since 22.15, not yet in @types/node here.
    const zstd = (zlib as unknown as { zstdDecompressSync?: (b: Buffer) => Buffer }).zstdDecompressSync;
    if (enc === "zstd" && zstd) return zstd(buffer);
  } catch {
    // A cut-off body can't be fully decompressed; fall through to the raw bytes.
  }
  return buffer;
}

function charsetOf(contentType: string | undefined): BufferEncoding {
  const m = /charset=["']?([\w-]+)/i.exec(contentType || "");
  const cs = (m?.[1] || "utf-8").toLowerCase();
  return cs === "iso-8859-1" || cs === "latin1" || cs === "windows-1252" ? "latin1" : "utf8";
}

interface OneResponse {
  status: number;
  headers: Record<string, string>;
  location: string | null;
  raw: Buffer;
  transferBytes: number;
  truncated: boolean;
  serverMs: number | null;
  certificate: Certificate | null;
}

function once(url: URL, opts: RequestOptions, signal: AbortSignal, insecure: boolean): Promise<OneResponse> {
  const send = url.protocol === "http:" ? httpRequest : httpsRequest;
  const maxBytes = opts.maxBytes ?? 5_000_000;
  return new Promise((resolve, reject) => {
    let sentAt = 0;
    const req = send(
      url,
      {
        method: opts.method ?? "GET",
        signal,
        // Only end-to-end tests may reach their local server (see isLocalTestTarget).
        ...(isLocalTestTarget(url) ? {} : { lookup: guardedLookup(opts.resolve) as never }),
        headers: { ...DEFAULT_HEADERS, ...opts.headers },
        ...(url.protocol === "https:" ? { rejectUnauthorized: !insecure, servername: url.hostname } : {}),
      },
      (res) => {
        const serverMs = sentAt ? Math.round(performance.now() - sentAt) : null;
        const headers = headerMap(res);
        const location = typeof res.headers.location === "string" ? res.headers.location : null;
        const certificate = url.protocol === "https:" ? certificateOf(res) : null;
        const status = res.statusCode ?? 0;
        const isRedirect = status >= 300 && status < 400 && !!location;
        if (opts.headersOnly || opts.method === "HEAD" || isRedirect) {
          res.destroy();
          resolve({ status, headers, location, raw: Buffer.alloc(0), transferBytes: 0, truncated: false, serverMs, certificate });
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        let truncated = false;
        res.on("data", (chunk: Buffer) => {
          if (truncated) return;
          size += chunk.length;
          if (size > maxBytes) {
            truncated = true;
            chunks.push(chunk.subarray(0, chunk.length - (size - maxBytes)));
            res.destroy();
            resolve({ status, headers, location, raw: Buffer.concat(chunks), transferBytes: size, truncated, serverMs, certificate });
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => resolve({ status, headers, location, raw: Buffer.concat(chunks), transferBytes: size, truncated, serverMs, certificate }));
        res.on("error", reject);
      }
    );
    // The server's time starts once the request is on an open (TLS) connection.
    req.on("socket", (socket) => {
      const mark = () => (sentAt = performance.now());
      // A kept-alive socket is already open: the server's time starts now.
      if (!socket.connecting && (url.protocol !== "https:" || (socket as TLSSocket).encrypted)) mark();
      else if (url.protocol === "https:") socket.once("secureConnect", mark);
      else socket.once("connect", mark);
    });
    req.on("error", reject);
    req.end();
  });
}

function describeError(error: unknown): string {
  const e = error as { code?: string; message?: string; name?: string };
  if (e?.name === "AbortError" || e?.name === "TimeoutError") return "The site took too long to answer.";
  if (e?.code === "EBLOCKED") return "This address points to a private network, so it can't be checked.";
  if (e?.code === "ENOTFOUND" || e?.code === "EAI_AGAIN") return "That domain doesn't exist or has no DNS records.";
  if (e?.code === "ECONNREFUSED") return "The server refused the connection.";
  if (e?.code === "ECONNRESET") return "The server closed the connection.";
  if (e?.code && CERT_ERRORS.test(e.code)) return `The site's security certificate isn't valid (${e.code}).`;
  return e?.message ? `The request failed: ${e.message}` : "The request failed.";
}

/** Where a redirect points, for messages: the host, or the whole address for other schemes. */
function redirectTarget(url: URL): string {
  const shown = url.protocol === "http:" || url.protocol === "https:" ? url.host : url.href;
  return shown.length > 80 ? `${shown.slice(0, 77)}...` : shown;
}

/** One URL, following redirects (each hop checked) unless follow is false. */
export async function fetchUrl(input: string | URL, opts: RequestOptions = {}): Promise<FetchResult> {
  const start = performance.now();
  const timeout = AbortSignal.timeout(opts.timeoutMs ?? 15_000);
  const signal = opts.signal ? AbortSignal.any([timeout, opts.signal]) : timeout;
  let first: URL;
  try {
    first = new URL(input);
  } catch {
    first = new URL("about:blank");
  }
  const hops: Hop[] = [];
  let current = first;
  let insecure = false;
  let certError: string | undefined;
  let certificate: Certificate | null = null;
  const fail = (error: string, status = 0): FetchResult => ({
    ok: false,
    error,
    url: first.href,
    finalUrl: current.href,
    status,
    headers: {},
    hops,
    body: "",
    transferBytes: 0,
    bodyBytes: 0,
    truncated: false,
    serverMs: null,
    totalMs: Math.round(performance.now() - start),
    certificate,
  });

  const maxRedirects = Math.min(10, Math.max(0, opts.maxRedirects ?? MAX_REDIRECTS));
  for (let i = 0; i <= maxRedirects; i++) {
    const shape = checkAuditUrl(current);
    if (!shape.ok) {
      return fail(i === 0 ? shape.error : `The page redirects to ${redirectTarget(current)}, which isn't a public website, so the check stopped there.`);
    }
    let res: OneResponse;
    let hopStart = performance.now();
    try {
      if (opts.beforeRequest) {
        await opts.beforeRequest(current);
        signal.throwIfAborted();
        hopStart = performance.now();
      }
      res = await once(current, opts, signal, insecure);
    } catch (error) {
      const code = (error as { code?: string }).code ?? "";
      // Report a bad certificate, then keep auditing the page if asked to.
      if (opts.allowInvalidCert && !insecure && current.protocol === "https:" && CERT_ERRORS.test(code)) {
        insecure = true;
        certError = code;
        certificate = { valid: false, error: code };
        i--;
        continue;
      }
      if (i > 0 && code === "EBLOCKED") {
        return fail(`The page redirects to ${redirectTarget(current)}, which points to a private network, so the check stopped there.`);
      }
      return fail(describeError(error));
    }
    // The certificate that counts is the last HTTPS hop's (the final host).
    if (res.certificate) {
      certificate = insecure ? { ...res.certificate, valid: false, error: certError ?? res.certificate.error } : res.certificate;
    }
    hops.push({ url: current.href, status: res.status, location: res.location, headers: res.headers, ms: Math.round(performance.now() - hopStart) });
    const redirect = res.status >= 300 && res.status < 400 && res.location;
    if (redirect && opts.follow !== false) {
      if (i === maxRedirects) return fail(`The page redirects more than ${maxRedirects} times.`, res.status);
      let next: URL;
      try {
        next = new URL(res.location!, current);
      } catch {
        return fail("The page redirects to an address that isn't valid.", res.status);
      }
      next.hash = "";
      if (hops.some((h) => h.url === next.href)) {
        return fail(`The page redirects in a loop: ${redirectTarget(next)} leads back to an address already visited.`, res.status);
      }
      current = next;
      continue;
    }
    const decoded = decode(res.raw, res.headers["content-encoding"], opts.binary ? (opts.maxBytes ?? 5_000_000) + 1 : undefined);
    return {
      ok: true,
      url: first.href,
      finalUrl: current.href,
      status: res.status,
      headers: res.headers,
      hops,
      body: opts.binary ? "" : decoded.toString(charsetOf(res.headers["content-type"])),
      ...(opts.binary ? { bytes: new Uint8Array(decoded) } : {}),
      transferBytes: res.transferBytes,
      bodyBytes: decoded.length,
      truncated: res.truncated,
      serverMs: res.serverMs,
      totalMs: Math.round(performance.now() - start),
      certificate,
    };
  }
  return fail("The page redirects too many times.");
}

/** Runs tasks with at most `limit` at a time. */
export async function pool<T, R>(items: readonly T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await task(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}
