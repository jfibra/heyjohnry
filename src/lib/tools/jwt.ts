/**
 * JSON Web Token decoding (RFC 7519) for the JWT decoder. Decode only: the
 * signature is shown but never checked, and nothing is sent anywhere.
 * Relative imports only, so it runs in unit tests.
 */
import { bytesToText, decodeBase64, encodeText } from "./base64.ts";

export interface DecodedJwt {
  /** jws: header.payload.signature. jwe: encrypted, five parts, only the header is readable. */
  kind: "jws" | "jwe";
  parts: string[];
  header: Record<string, unknown>;
  /** The payload as JSON, or null when it isn't JSON (or the token is encrypted). */
  payload: Record<string, unknown> | null;
  /** The payload as text when it isn't JSON. */
  payloadText: string | null;
  alg: string | null;
}

export type JwtResult = { ok: true; token: DecodedJwt } | { ok: false; error: string };

function decodePart(part: string, name: string): { ok: true; text: string } | { ok: false; error: string } {
  if (!part) return { ok: false, error: `The ${name} is empty.` };
  const res = decodeBase64(part);
  if (!res.ok) return { ok: false, error: `The ${name} isn't valid Base64url: ${res.error}` };
  const text = bytesToText(res.bytes);
  if (text === null) return { ok: false, error: `The ${name} doesn't decode to text.` };
  return { ok: true, text };
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

export function decodeJwt(input: string): JwtResult {
  const token = input
    .trim()
    .replace(/^bearer\s+/i, "")
    .replace(/^["']|["']$/g, "")
    .replace(/\s+/g, "");
  if (!token) return { ok: false, error: "Paste a token to decode it." };
  const parts = token.split(".");
  if (parts.length !== 3 && parts.length !== 5) {
    return { ok: false, error: `A JWT has three parts separated by dots (header.payload.signature), or five if it's encrypted. This has ${parts.length}.` };
  }
  const head = decodePart(parts[0], "header");
  if (!head.ok) return head;
  let header: unknown;
  try {
    header = JSON.parse(head.text);
  } catch {
    return { ok: false, error: "The header decodes, but it isn't JSON, so this isn't a JWT." };
  }
  if (!isObject(header)) return { ok: false, error: "The header should be a JSON object, so this isn't a JWT." };
  const alg = typeof header.alg === "string" ? header.alg : null;
  if (parts.length === 5) return { ok: true, token: { kind: "jwe", parts, header, payload: null, payloadText: null, alg } };

  const body = decodePart(parts[1], "payload");
  if (!body.ok) return body;
  let payload: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(body.text);
    payload = isObject(parsed) ? parsed : null;
  } catch {
    payload = null;
  }
  return { ok: true, token: { kind: "jws", parts, header, payload, payloadText: payload ? null : body.text, alg } };
}

/** What an algorithm means, for people. */
export function describeAlg(alg: string | null): string {
  if (!alg) return "No algorithm given.";
  if (alg === "none") return "No signature. Anyone could have written this token, so servers must reject it.";
  const bits = /(\d{3})$/.exec(alg)?.[1];
  if (/^HS\d{3}$/.test(alg)) return `HMAC with SHA-${bits}: signed with a shared secret key.`;
  if (/^RS\d{3}$/.test(alg)) return `RSA with SHA-${bits}: signed with a private key, checked with the public key.`;
  if (/^PS\d{3}$/.test(alg)) return `RSA-PSS with SHA-${bits}: signed with a private key, checked with the public key.`;
  if (/^ES\d{3}$/.test(alg)) return `ECDSA with SHA-${bits}: signed with a private key, checked with the public key.`;
  if (alg === "EdDSA" || alg === "Ed25519") return "EdDSA (Ed25519): signed with a private key, checked with the public key.";
  if (/^(RSA|A\d{3}KW|dir|ECDH)/.test(alg)) return "A key-management algorithm for an encrypted token (JWE).";
  return "An algorithm this decoder doesn't describe.";
}

const CLAIMS: Record<string, string> = {
  iss: "Issuer: who created the token",
  sub: "Subject: who the token is about, usually a user ID",
  aud: "Audience: who the token is for",
  exp: "Expires: the token must be refused after this time",
  nbf: "Not before: the token must be refused before this time",
  iat: "Issued at: when the token was created",
  jti: "Token ID: a unique ID, used to stop a token being reused",
  auth_time: "Authentication time: when the user signed in",
  azp: "Authorized party: the app the token was issued to",
  scope: "Scope: what the token allows",
};
const TIME_CLAIMS = new Set(["exp", "nbf", "iat", "auth_time"]);

export interface ClaimRow {
  claim: string;
  meaning: string;
  value: string;
  /** For time claims: the date in UTC (ISO). */
  iso?: string;
  /** For time claims: "in 2 hours", "3 days ago". */
  relative?: string;
}

/** "in 2 hours", "3 days ago", "just now". */
export function relativeTime(seconds: number, now: number): string {
  const diff = seconds - Math.floor(now / 1000);
  const abs = Math.abs(diff);
  if (abs < 45) return "just now";
  const units: [number, string][] = [
    [365 * 86400, "year"],
    [30 * 86400, "month"],
    [86400, "day"],
    [3600, "hour"],
    [60, "minute"],
  ];
  const [size, name] = units.find(([s]) => abs >= s) ?? [60, "minute"];
  const n = Math.max(1, Math.round(abs / size));
  const span = `${n} ${name}${n === 1 ? "" : "s"}`;
  return diff > 0 ? `in ${span}` : `${span} ago`;
}

const isTime = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v > 0 && v < 1e11;

/** The registered claims present in the payload, explained, in the order of CLAIMS. */
export function claimRows(payload: Record<string, unknown>, now: number): ClaimRow[] {
  const rows: ClaimRow[] = [];
  for (const [claim, meaning] of Object.entries(CLAIMS)) {
    if (!(claim in payload)) continue;
    const v = payload[claim];
    const value = typeof v === "string" ? v : JSON.stringify(v);
    if (TIME_CLAIMS.has(claim) && isTime(v)) {
      rows.push({ claim, meaning, value, iso: new Date(v * 1000).toISOString(), relative: relativeTime(v, now) });
    } else {
      rows.push({ claim, meaning, value });
    }
  }
  return rows;
}

export type TimeState = "valid" | "expired" | "not-yet" | "no-expiry";

/** Whether the token's time window is open now. Says nothing about the signature. */
export function timeState(payload: Record<string, unknown> | null, now: number): { state: TimeState; text: string } {
  const nowSec = Math.floor(now / 1000);
  const exp = payload?.exp;
  const nbf = payload?.nbf;
  if (isTime(nbf) && nbf > nowSec) return { state: "not-yet", text: `Not valid yet: usable ${relativeTime(nbf, now)}.` };
  if (isTime(exp)) {
    return exp <= nowSec ? { state: "expired", text: `Expired ${relativeTime(exp, now)}.` } : { state: "valid", text: `Not expired: expires ${relativeTime(exp, now)}.` };
  }
  return { state: "no-expiry", text: "No expiry (exp) claim, so it never expires on its own." };
}

/** A readable example: HS256 header and a payload that expires an hour from `now`. Its signature isn't real. */
export function exampleToken(now: number): string {
  const enc = (o: object) => encodeText(JSON.stringify(o), { urlSafe: true });
  const iat = Math.floor(now / 1000);
  return [
    enc({ alg: "HS256", typ: "JWT" }),
    enc({ sub: "1234567890", name: "Juan dela Cruz", role: "editor", iat, exp: iat + 3600 }),
    encodeText("example signature, not a real one", { urlSafe: true }),
  ].join(".");
}
