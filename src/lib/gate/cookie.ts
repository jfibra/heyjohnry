import { createHmac, timingSafeEqual } from "node:crypto";
import { GATE_DEFAULTS } from "./config.ts";

export interface GateCookiePayload {
  leadId: string | null;
  email: string;
  name: string | null;
  exp: number; // unix epoch seconds
}

function cookieSecret(): string {
  return (
    process.env.GATE_COOKIE_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.MYDAILYKIT_WEBHOOK_SECRET ||
    "heyjohnry-gate-dev-secret"
  );
}

function sign(data: string): string {
  return createHmac("sha256", cookieSecret()).update(data).digest("base64url");
}

export function createGateCookieValue(payload: Omit<GateCookiePayload, "exp">, ttlSeconds: number = GATE_DEFAULTS.cookieMaxAgeSeconds): string {
  const full: GateCookiePayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifyGateCookieValue(raw: string | undefined | null): GateCookiePayload | null {
  if (!raw || typeof raw !== "string") return null;
  const dot = raw.lastIndexOf(".");
  if (dot <= 0) return null;
  const encoded = raw.slice(0, dot);
  const sig = raw.slice(dot + 1);
  const expected = sign(encoded);

  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as Partial<GateCookiePayload>;
    if (!parsed || typeof parsed.email !== "string" || typeof parsed.exp !== "number") return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return {
      leadId: typeof parsed.leadId === "string" ? parsed.leadId : null,
      email: parsed.email,
      name: typeof parsed.name === "string" ? parsed.name : null,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function buildGateSetCookieHeader(value: string): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${GATE_DEFAULTS.cookieName}=${value}; Path=/; Max-Age=${GATE_DEFAULTS.cookieMaxAgeSeconds}; HttpOnly; SameSite=Lax${secure}`;
}

export function parseCookieHeader(cookieHeader: string | null, name: string): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const eq = part.indexOf("=");
    if (eq === -1) continue;
    const k = part.slice(0, eq).trim();
    if (k === name) return decodeURIComponent(part.slice(eq + 1).trim());
  }
  return null;
}

export function readGateCookieFromHeaders(headers: Headers): GateCookiePayload | null {
  const raw = parseCookieHeader(headers.get("cookie"), GATE_DEFAULTS.cookieName);
  return verifyGateCookieValue(raw);
}
