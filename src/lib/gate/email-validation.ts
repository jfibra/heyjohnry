import { resolveMx, resolve4, resolve6 } from "node:dns/promises";
import { DISPOSABLE_EMAIL_DOMAINS } from "./disposable-domains.ts";

const EMAIL_RE =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

export interface EmailValidationResult {
  ok: boolean;
  normalized: string;
  error?: string;
  code?: "invalid_syntax" | "disposable_domain" | "no_mx_record";
}

export interface MxResolver {
  resolveMx: (domain: string) => Promise<{ exchange: string; priority: number }[]>;
  resolve4?: (domain: string) => Promise<string[]>;
  resolve6?: (domain: string) => Promise<string[]>;
}

export function normalizeEmail(raw: string): string {
  return raw.replace(/[\r\n\t]+/g, "").trim().toLowerCase();
}

export function isValidEmailSyntax(email: string): boolean {
  if (!email || email.length > 254) return false;
  if (!EMAIL_RE.test(email)) return false;
  const [local, domain] = email.split("@");
  if (!local || !domain || local.length > 64 || domain.length > 253) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;
  return true;
}

export function isDisposableEmail(email: string): boolean {
  const domain = normalizeEmail(email).split("@")[1];
  if (!domain) return false;
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) return true;
  // Also catch subdomains of disposable providers (e.g. sub.mailinator.com)
  const parts = domain.split(".");
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join(".");
    if (DISPOSABLE_EMAIL_DOMAINS.has(parent)) return true;
  }
  return false;
}

async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("DNS timeout")), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function domainAcceptsMail(
  domain: string,
  resolver: MxResolver = { resolveMx, resolve4, resolve6 }
): Promise<boolean> {
  try {
    const records = await withTimeout(resolver.resolveMx(domain), 3000);
    // RFC 7505 null MX: single record with empty exchange "." means domain explicitly refuses mail.
    if (records.length > 0) {
      return records.some((r) => r.exchange && r.exchange !== ".");
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOTFOUND" || code === "NXDOMAIN") return false;
    // NODATA / ENODATA: fall back to A/AAAA per RFC 5321 §5.1
  }

  try {
    if (resolver.resolve4) {
      const a = await withTimeout(resolver.resolve4(domain), 2000);
      if (a.length > 0) return true;
    }
  } catch {
    // ignore and try AAAA
  }

  try {
    if (resolver.resolve6) {
      const aaaa = await withTimeout(resolver.resolve6(domain), 2000);
      if (aaaa.length > 0) return true;
    }
  } catch {
    // ignore
  }

  return false;
}

/**
 * Full server-side email validation: syntax + disposable domain block + MX record check.
 */
export async function validateGateEmail(
  rawEmail: string,
  options?: { skipMx?: boolean; resolver?: MxResolver }
): Promise<EmailValidationResult> {
  const normalized = normalizeEmail(rawEmail);

  if (!isValidEmailSyntax(normalized)) {
    return {
      ok: false,
      normalized,
      code: "invalid_syntax",
      error: "Please enter a valid email address.",
    };
  }

  if (isDisposableEmail(normalized)) {
    return {
      ok: false,
      normalized,
      code: "disposable_domain",
      error: "Disposable or temporary email addresses are not accepted. Please use a real email address.",
    };
  }

  if (!options?.skipMx) {
    const domain = normalized.split("@")[1]!;
    const ok = await domainAcceptsMail(domain, options?.resolver);
    if (!ok) {
      return {
        ok: false,
        normalized,
        code: "no_mx_record",
        error: "That email domain doesn't appear to accept mail. Double-check for typos.",
      };
    }
  }

  return { ok: true, normalized };
}
