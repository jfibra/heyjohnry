/**
 * Network checks on a destination before it becomes a short link: its domain
 * must resolve to public addresses only, and every redirect it leads to
 * (up to 5, within 5 seconds) must pass the same rules. Connections go
 * through a DNS lookup that refuses private addresses at connect time, so a
 * domain can't pass the check and then point somewhere private.
 *
 * Plain TypeScript with relative imports; the network functions can be
 * replaced in tests.
 */
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { checkDestination, isBlockedAddress, type Refusal } from "./rules.ts";

export const MAX_HOPS = 5;
export const FOLLOW_TIMEOUT_MS = 5_000;
const USER_AGENT = "HeyJohnryLinkCheck/1.0 (+https://heyjohnry.com/tools/link-shortener)";

export interface HopResult {
  status: number;
  location: string | null;
}

export interface DestinationDeps {
  /** All addresses a host name resolves to. */
  resolve?: (host: string) => Promise<string[]>;
  /** One request without following redirects. Must refuse private addresses itself. */
  request?: (url: URL, signal: AbortSignal) => Promise<HopResult>;
  timeoutMs?: number;
}

export interface VettedDestination {
  ok: true;
  /** The URL as typed (normalized). This is what the short link redirects to. */
  url: URL;
  /** Where it ends up after redirects; the same as url when it doesn't redirect. */
  finalUrl: URL;
  /** Every URL visited in order: [url, ...intermediateHops, finalUrl]. */
  hops: URL[];
  /** False when the site didn't answer in time, so redirects past that point weren't checked. */
  followed: boolean;
}

class BlockedAddressError extends Error {
  code = "EBLOCKED";
}

const hostOf = (url: URL) => url.hostname.replace(/^\[|\]$/g, "");

function resolveAll(host: string): Promise<string[]> {
  return new Promise((resolve, reject) => {
    dnsLookup(host, { all: true, verbatim: true }, (err, addresses) => {
      if (err) reject(err);
      else resolve((addresses as LookupAddress[]).map((a) => a.address));
    });
  });
}

/** dns.lookup for http(s).request that refuses to connect to a private address. */
export function safeLookup(
  hostname: string,
  options: { all?: boolean } & Record<string, unknown>,
  callback: (err: NodeJS.ErrnoException | null, address: string | LookupAddress[], family?: number) => void
) {
  dnsLookup(hostname, { ...options, all: true, verbatim: true }, (err, addresses) => {
    if (err) return callback(err, "");
    const list = addresses as LookupAddress[];
    if (list.length === 0 || list.some((a) => isBlockedAddress(a.address))) {
      return callback(new BlockedAddressError(`${hostname} resolves to a private address`), "");
    }
    if (options.all) return callback(null, list);
    callback(null, list[0].address, list[0].family);
  });
}

/** GET without following redirects or reading the body; only the status and Location matter. */
export function requestOnce(url: URL, signal: AbortSignal): Promise<HopResult> {
  const send = url.protocol === "http:" ? httpRequest : httpsRequest;
  return new Promise((resolve, reject) => {
    const req = send(
      url,
      {
        method: "GET",
        signal,
        lookup: safeLookup as never,
        headers: { "User-Agent": USER_AGENT, Accept: "text/html,*/*;q=0.8" },
      },
      (res) => {
        const location = res.headers.location ?? null;
        resolve({ status: res.statusCode ?? 0, location: Array.isArray(location) ? location[0] : location });
        res.destroy();
      }
    );
    req.on("error", reject);
    req.end();
  });
}

async function checkHost(url: URL, resolve: (host: string) => Promise<string[]>): Promise<{ ok: true } | Refusal> {
  let addresses: string[];
  try {
    addresses = await resolve(hostOf(url));
  } catch {
    return { ok: false, status: 422, error: `We couldn't find the website ${url.hostname}. Check the address and try again.` };
  }
  if (addresses.length === 0 || addresses.some(isBlockedAddress)) {
    return { ok: false, status: 422, error: "This address points to a private or local network, which can't be shortened." };
  }
  return { ok: true };
}

/**
 * Runs every check on a parsed destination URL. Returns the URL to store and
 * where it ends up, or a refusal with the status to return.
 */
export async function vetDestination(url: URL, deps: DestinationDeps = {}): Promise<VettedDestination | Refusal> {
  const resolve = deps.resolve ?? resolveAll;
  const request = deps.request ?? requestOnce;
  const first = checkDestination(url);
  if (!first.ok) return first;
  const host = await checkHost(url, resolve);
  if (!host.ok) return host;

  const signal = AbortSignal.timeout(deps.timeoutMs ?? FOLLOW_TIMEOUT_MS);
  let current = url;
  const hops: URL[] = [url];
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    // Only ports 80 and 443 are fetched, so this can't be used to probe other services.
    if (current.port && current.port !== "80" && current.port !== "443") {
      return { ok: true, url, finalUrl: current, hops, followed: false };
    }
    let result: HopResult;
    try {
      result = await request(current, signal);
    } catch (err) {
      if ((err as { code?: string }).code === "EBLOCKED") {
        return { ok: false, status: 422, error: "This link leads to a private or local network address, which can't be shortened." };
      }
      // The site is slow or down: keep what was checked so far.
      return { ok: true, url, finalUrl: current, hops, followed: false };
    }
    const isRedirect = result.status >= 300 && result.status < 400 && result.location;
    if (!isRedirect) return { ok: true, url, finalUrl: current, hops, followed: true };
    if (hop === MAX_HOPS) {
      return { ok: false, status: 422, error: `This link redirects more than ${MAX_HOPS} times, so it can't be shortened. Use the final address instead.` };
    }
    let next: URL;
    try {
      next = new URL(result.location!, current);
    } catch {
      return { ok: false, status: 422, error: "This link redirects to an address that isn't valid." };
    }
    const shape = checkDestination(next);
    if (!shape.ok) return { ...shape, error: `This link redirects to ${next.hostname || "an address"} that can't be used: ${shape.error}` };
    if (next.hostname !== current.hostname) {
      const nextHost = await checkHost(next, resolve);
      if (!nextHost.ok) return { ...nextHost, error: `This link redirects to ${next.hostname}, which can't be used. ${nextHost.error}` };
    }
    hops.push(next);
    current = next;
  }
  return { ok: true, url, finalUrl: current, hops, followed: true };
}
