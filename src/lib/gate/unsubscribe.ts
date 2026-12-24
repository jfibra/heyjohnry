import { createHmac, timingSafeEqual } from "node:crypto";
import { siteConfig } from "../../data/siteConfig.ts";

function unsubSecret(): string {
  return (
    process.env.UNSUBSCRIBE_SECRET ||
    process.env.SUPABASE_SECRET_KEY ||
    process.env.MYDAILYKIT_WEBHOOK_SECRET ||
    "heyjohnry-unsub-dev-secret"
  );
}

function signEmail(email: string): string {
  return createHmac("sha256", unsubSecret())
    .update(`unsub:${email.trim().toLowerCase()}`)
    .digest("base64url");
}

export function createUnsubscribeToken(email: string): string {
  const clean = email.trim().toLowerCase();
  const payload = Buffer.from(clean, "utf8").toString("base64url");
  return `${payload}.${signEmail(clean)}`;
}

export function verifyUnsubscribeToken(token: string | null | undefined): string | null {
  if (!token || typeof token !== "string") return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  let email: string;
  try {
    email = Buffer.from(payload, "base64url").toString("utf8").trim().toLowerCase();
  } catch {
    return null;
  }
  if (!email || !email.includes("@")) return null;
  const expected = signEmail(email);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return email;
}

export function unsubscribePageUrl(email: string, siteUrl: string = siteConfig.url): string {
  const token = createUnsubscribeToken(email);
  return `${siteUrl.replace(/\/$/, "")}/unsubscribe?token=${encodeURIComponent(token)}`;
}

export function unsubscribeApiUrl(email: string, siteUrl: string = siteConfig.url): string {
  const token = createUnsubscribeToken(email);
  return `${siteUrl.replace(/\/$/, "")}/api/unsubscribe?token=${encodeURIComponent(token)}`;
}

/** RFC 8058 One-Click List-Unsubscribe headers for Gmail / Yahoo / Apple Mail. */
export function listUnsubscribeHeaders(email: string, siteUrl: string = siteConfig.url): Record<string, string> {
  const api = unsubscribeApiUrl(email, siteUrl);
  return {
    "List-Unsubscribe": `<${api}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}
