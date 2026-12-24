/**
 * Pure domain normalization & matching helpers (no server-only / no network).
 * Handles http/https, uppercase, trailing dots, www., subdomains, and IDN/punycode.
 */

/**
 * Normalizes a domain or URL string to a lowercase ASCII (punycode) bare hostname:
 * - strips scheme, path, query, fragment, port
 * - converts Unicode IDN to ASCII punycode via WHATWG URL
 * - strips trailing dot(s) and leading "www."
 */
export function normalizeDomainHost(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed.replace(/^\/+/, "")}`;
  try {
    const u = new URL(candidate);
    const host = u.hostname
      .toLowerCase()
      .replace(/^\[|\]$/g, "")
      .replace(/\.+$/, "")
      .replace(/^www\./, "");
    if (!host || !host.includes(".") || !/^[a-z0-9.-]+$/.test(host)) return null;
    return host;
  } catch {
    return null;
  }
}

export function normalizeHostFromUrl(input: string | URL): string | null {
  try {
    const u = typeof input === "string" ? new URL(input) : input;
    return normalizeDomainHost(u.hostname);
  } catch {
    return normalizeDomainHost(String(input));
  }
}

/**
 * True if `host` (or its normalized bare form) equals any entry in `list`
 * or is a subdomain of it (e.g. `sub.strategicroots.info` matches `strategicroots.info`).
 */
export function isDomainInList(host: string, list: readonly string[]): boolean {
  const bare = normalizeDomainHost(host);
  if (!bare) return false;
  for (const entry of list) {
    const norm = normalizeDomainHost(entry);
    if (!norm) continue;
    if (bare === norm || bare.endsWith(`.${norm}`)) return true;
  }
  return false;
}

/**
 * Returns true if two URLs/hosts belong to the same normalized domain
 * (or if `candidate` is a subdomain of `target`).
 */
export function isSameOrSubdomain(candidateHost: string, targetHost: string): boolean {
  const c = normalizeDomainHost(candidateHost);
  const t = normalizeDomainHost(targetHost);
  if (!c || !t) return false;
  return c === t || c.endsWith(`.${t}`);
}
