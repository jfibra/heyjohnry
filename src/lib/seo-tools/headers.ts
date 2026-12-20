/**
 * HTTP header and SSL checker: grades the security headers of a response and
 * describes its certificate. Plain functions and types with no imports, used
 * by the API route, the page and unit tests. Thresholds match the website
 * audit (security.ts): HSTS counts as good from 6 months, a certificate is a
 * warning with 20 days or fewer left and a problem with 7 or fewer.
 */

export type HeaderGrade = "good" | "warn" | "missing" | "info";

export interface HeaderFinding {
  id: string;
  /** What it protects, for people. */
  name: string;
  /** The header that was looked at. */
  header: string;
  grade: HeaderGrade;
  value: string | null;
  summary: string;
  fix?: string;
  /** Counted in "N of 5 key security headers". */
  key: boolean;
}

export interface Disclosure {
  header: string;
  value: string;
}

export interface CertInfo {
  subject: string;
  organization: string | null;
  issuer: string;
  issuerOrganization: string | null;
  validFrom: string;
  validTo: string;
  daysLeft: number;
  lifetimeDays: number;
  altNames: string[];
  serialNumber: string;
  fingerprint256: string;
  signatureAlgorithm: string | null;
  key: string | null;
  selfSigned: boolean;
  ca: boolean;
}

export interface TlsReport {
  host: string;
  port: number;
  protocol: string | null;
  cipher: string | null;
  /** Protocol agreed through ALPN: "h2" means HTTP/2 works. */
  alpn: string | null;
  /** The chain is trusted and the certificate covers the host. */
  trusted: boolean;
  errorCode: string | null;
  hostnameMatch: boolean;
  /** The site's certificate first, then each issuer. */
  chain: CertInfo[];
  ms: number;
}

export interface HeaderHop {
  url: string;
  status: number;
  location: string | null;
  ms: number;
}

export interface HeaderCheckResult {
  url: string;
  finalUrl: string;
  status: number;
  agent: string;
  hops: HeaderHop[];
  /** Headers of the last response, lower-case names. */
  headers: Record<string, string>;
  https: boolean;
  security: HeaderFinding[];
  disclosures: Disclosure[];
  tls: TlsReport | null;
  tlsError: string | null;
  totalMs: number;
  /** Set when following the address stopped early (a loop, too many redirects…). */
  error?: string;
}

const DAY = 86_400;
const HALF_YEAR = 180 * DAY;
const YEAR = 365 * DAY;

/** "1 year", "6 months", "30 days". */
export function describeSeconds(seconds: number): string {
  if (seconds >= YEAR) {
    const years = Math.floor(seconds / YEAR);
    return `${years} year${years === 1 ? "" : "s"}`;
  }
  if (seconds >= 30 * DAY) {
    const months = Math.floor(seconds / (30 * DAY));
    return `${months} month${months === 1 ? "" : "s"}`;
  }
  const days = Math.floor(seconds / DAY);
  if (days >= 1) return `${days} day${days === 1 ? "" : "s"}`;
  return `${seconds} second${seconds === 1 ? "" : "s"}`;
}

export function parseHsts(value: string): { maxAge: number | null; includeSubDomains: boolean; preload: boolean } {
  const parts = value.split(";").map((p) => p.trim().toLowerCase());
  const age = parts.find((p) => p.startsWith("max-age"));
  const m = age ? /^max-age\s*=\s*"?(\d+)"?$/.exec(age) : null;
  return { maxAge: m ? Number(m[1]) : null, includeSubDomains: parts.includes("includesubdomains"), preload: parts.includes("preload") };
}

/** Directive name → its values, lower-cased names. The first of a repeated directive wins, as in browsers. */
export function cspDirectives(policy: string): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const part of policy.split(";")) {
    const [name, ...values] = part.trim().split(/\s+/);
    if (!name) continue;
    const key = name.toLowerCase();
    if (!out.has(key)) out.set(key, values);
  }
  return out;
}

/** True when scripts may run inline: 'unsafe-inline' without a nonce, hash or 'strict-dynamic' (which make browsers ignore it). */
function allowsInlineScripts(sources: string[]): boolean {
  const lower = sources.map((s) => s.toLowerCase());
  if (!lower.includes("'unsafe-inline'")) return false;
  return !lower.some((s) => s.startsWith("'nonce-") || /^'sha(256|384|512)-/.test(s) || s === "'strict-dynamic'");
}

function hsts(h: Record<string, string>, https: boolean): HeaderFinding {
  const base = { id: "hsts", name: "Force HTTPS (HSTS)", header: "Strict-Transport-Security", key: true };
  const value = h["strict-transport-security"] ?? null;
  const fix = "Send Strict-Transport-Security: max-age=31536000; includeSubDomains once every page and subdomain works over HTTPS.";
  if (!https) {
    return { ...base, grade: "missing", value, summary: "The page isn't served over HTTPS, so HSTS can't work: browsers ignore it on http:// responses.", fix: "Move the site to HTTPS first, then add HSTS." };
  }
  if (!value) return { ...base, grade: "missing", value, summary: "Browsers aren't told to always use HTTPS, so a first visit can still start on an insecure http:// connection.", fix };
  const p = parseHsts(value);
  if (p.maxAge === null) return { ...base, grade: "warn", value, summary: "max-age is missing or malformed, so browsers ignore the header.", fix };
  if (p.maxAge === 0) return { ...base, grade: "warn", value, summary: "max-age=0 tells browsers to forget HSTS for this site.", fix };
  if (p.maxAge < HALF_YEAR) {
    return { ...base, grade: "warn", value, summary: `Browsers remember it for only ${describeSeconds(p.maxAge)}. At least 6 months is recommended, and the HSTS preload list asks for 1 year.`, fix };
  }
  const preloadReady = p.maxAge >= YEAR && p.includeSubDomains && p.preload;
  return {
    ...base,
    grade: "good",
    value,
    summary: `Browsers will use HTTPS for ${describeSeconds(p.maxAge)}${p.includeSubDomains ? ", subdomains included" : ""}.${preloadReady ? " The header has everything the HSTS preload list asks for." : ""}`,
  };
}

function csp(h: Record<string, string>): HeaderFinding {
  const base = { id: "csp", name: "Content Security Policy", header: "Content-Security-Policy", key: true };
  const value = h["content-security-policy"] ?? null;
  const reportOnly = h["content-security-policy-report-only"] ?? null;
  if (!value) {
    if (reportOnly) {
      return { ...base, header: "Content-Security-Policy-Report-Only", grade: "warn", value: reportOnly, summary: "Only a report-only policy is set: browsers report what it would block, but block nothing.", fix: "Once the reports look clean, send the same policy as Content-Security-Policy." };
    }
    return { ...base, grade: "missing", value, summary: "Nothing limits which scripts can run on the page, which is the main defense against injected code (XSS).", fix: "Start with Content-Security-Policy-Report-Only to see what would break, then enforce it. At minimum, send object-src 'none' and frame-ancestors 'self'." };
  }
  const d = cspDirectives(value);
  const scripts = d.get("script-src") ?? d.get("default-src");
  if (!scripts) {
    return { ...base, grade: "warn", value, summary: "A policy is set, but it has no script-src or default-src, so it doesn't limit scripts.", fix: "Add script-src (or default-src) with the places your scripts load from." };
  }
  if (allowsInlineScripts(scripts)) {
    return { ...base, grade: "warn", value, summary: "A policy is set, but its script rules allow 'unsafe-inline', so injected inline scripts can still run.", fix: "Replace 'unsafe-inline' with nonces or hashes for the inline scripts you need." };
  }
  const evalNote = scripts.some((s) => s.toLowerCase() === "'unsafe-eval'") ? " It allows 'unsafe-eval', which you can remove if nothing needs it." : "";
  return { ...base, grade: "good", value, summary: `Scripts can only run from the sources the policy lists.${evalNote}` };
}

function framing(h: Record<string, string>): HeaderFinding {
  const base = { id: "framing", name: "Clickjacking protection", header: "X-Frame-Options", key: true };
  const policy = h["content-security-policy"];
  const ancestors = policy ? cspDirectives(policy).get("frame-ancestors") : undefined;
  if (ancestors) {
    return { ...base, header: "CSP frame-ancestors", grade: "good", value: `frame-ancestors ${ancestors.join(" ")}`, summary: "The policy's frame-ancestors decides which sites may show the page in a frame." };
  }
  const xfo = h["x-frame-options"] ?? null;
  const fix = "Send X-Frame-Options: SAMEORIGIN, or frame-ancestors 'self' in your Content-Security-Policy.";
  if (!xfo) return { ...base, grade: "missing", value: null, summary: "Any site can load the page in an invisible frame and trick visitors into clicking on it.", fix };
  const v = xfo.trim().toUpperCase();
  if (v === "DENY" || v === "SAMEORIGIN") {
    return { ...base, grade: "good", value: xfo, summary: v === "DENY" ? "No site can show the page in a frame." : "Only your own site can show the page in a frame." };
  }
  if (v.startsWith("ALLOW-FROM")) {
    return { ...base, grade: "warn", value: xfo, summary: "ALLOW-FROM is obsolete and current browsers ignore it, so the page can be framed anywhere.", fix: "Use frame-ancestors in your Content-Security-Policy to name the sites allowed to frame it." };
  }
  return { ...base, grade: "warn", value: xfo, summary: "The value isn't DENY or SAMEORIGIN, so browsers ignore it.", fix };
}

function nosniff(h: Record<string, string>): HeaderFinding {
  const base = { id: "nosniff", name: "MIME-type sniffing", header: "X-Content-Type-Options", key: true };
  const value = h["x-content-type-options"] ?? null;
  const fix = "Send X-Content-Type-Options: nosniff on every response.";
  if (!value) return { ...base, grade: "missing", value, summary: "Browsers may guess file types, so an uploaded file could be run as a script.", fix };
  if (value.trim().toLowerCase() !== "nosniff") return { ...base, grade: "warn", value, summary: "The only valid value is nosniff, so browsers ignore this one.", fix };
  return { ...base, grade: "good", value, summary: "Browsers use the content type the server declares instead of guessing." };
}

function referrer(h: Record<string, string>): HeaderFinding {
  const base = { id: "referrer", name: "Referrer policy", header: "Referrer-Policy", key: true };
  const value = h["referrer-policy"] ?? null;
  const fix = "Send Referrer-Policy: strict-origin-when-cross-origin.";
  if (!value) {
    return { ...base, grade: "missing", value, summary: "Browsers fall back to their default, strict-origin-when-cross-origin in current browsers. Setting it keeps older browsers in line too.", fix };
  }
  // With a list, browsers use the last value they understand.
  const policy = value.split(",").map((v) => v.trim().toLowerCase()).filter(Boolean).pop() ?? "";
  if (policy === "unsafe-url") {
    return { ...base, grade: "warn", value, summary: "unsafe-url sends the full address, query string included, to every site your pages link to or load from.", fix };
  }
  return { ...base, grade: "good", value, summary: "It limits how much of your page addresses other sites see." };
}

function permissions(h: Record<string, string>): HeaderFinding {
  const base = { id: "permissions", name: "Browser feature permissions", header: "Permissions-Policy", key: false };
  const value = h["permissions-policy"] ?? null;
  if (!value) {
    return { ...base, grade: "info", value, summary: "Optional. It turns off browser features such as the camera, microphone and location for your pages and any frames on them." };
  }
  const floc = /interest-cohort/i.test(value) ? " It still lists interest-cohort, which was for Google's FLoC trial; Chrome dropped FLoC, so you can remove it." : "";
  return { ...base, grade: "good", value, summary: `It limits which browser features the page and its frames can use.${floc}` };
}

function opener(h: Record<string, string>): HeaderFinding {
  const base = { id: "coop", name: "Pop-up isolation", header: "Cross-Origin-Opener-Policy", key: false };
  const value = h["cross-origin-opener-policy"] ?? null;
  if (!value) return { ...base, grade: "info", value, summary: "Optional. It keeps pages from other sites that you open, or that open yours, from reaching into your page." };
  return { ...base, grade: "good", value, summary: "Pages from other sites in the same browsing group can't reach into this one." };
}

function xssProtection(h: Record<string, string>): HeaderFinding | null {
  const value = h["x-xss-protection"];
  if (value === undefined) return null;
  const base = { id: "xss", name: "Old XSS filter", header: "X-XSS-Protection", key: false, value };
  if (value.trim().startsWith("0")) return { ...base, grade: "good", summary: "Turned off, as recommended: current browsers don't use it, and old ones could be tricked by it." };
  return {
    ...base,
    grade: "warn",
    summary: "This header is deprecated: modern browsers ignore it, and in old ones it can open security holes. Content-Security-Policy does the job instead.",
    fix: "Remove it, or send X-XSS-Protection: 0.",
  };
}

/** The security headers of a response, key ones first. */
export function analyzeSecurityHeaders(headers: Record<string, string>, https: boolean): HeaderFinding[] {
  const out = [hsts(headers, https), csp(headers), framing(headers), nosniff(headers), referrer(headers), permissions(headers), opener(headers)];
  const xss = xssProtection(headers);
  if (xss) out.push(xss);
  return out;
}

/** Headers that name the software behind the site, and its version. */
export function versionDisclosures(headers: Record<string, string>): Disclosure[] {
  const out: Disclosure[] = [];
  const server = headers["server"];
  if (server && /\d/.test(server)) out.push({ header: "Server", value: server });
  for (const [name, shown] of [
    ["x-powered-by", "X-Powered-By"],
    ["x-aspnet-version", "X-AspNet-Version"],
    ["x-aspnetmvc-version", "X-AspNetMvc-Version"],
    ["x-generator", "X-Generator"],
  ] as const) {
    if (headers[name]) out.push({ header: shown, value: headers[name] });
  }
  return out;
}

export function keyHeaderScore(findings: HeaderFinding[]): { good: number; total: number } {
  const key = findings.filter((f) => f.key);
  return { good: key.filter((f) => f.grade === "good").length, total: key.length };
}

export type CertGrade = "good" | "warn" | "bad";

const dateText = (iso: string) => new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

/** One line on the certificate, from the TLS check. */
export function certificateVerdict(report: TlsReport): { grade: CertGrade; summary: string } {
  const leaf = report.chain[0];
  if (!leaf) return { grade: "bad", summary: "The server didn't send a certificate." };
  const left = leaf.daysLeft;
  if (!report.trusted) {
    const code = report.errorCode ?? "";
    if (code === "CERT_HAS_EXPIRED" || left < 0) return { grade: "bad", summary: `The certificate expired on ${dateText(leaf.validTo)}. Visitors see a full-page security warning.` };
    if (code === "CERT_NOT_YET_VALID") return { grade: "bad", summary: `The certificate isn't valid until ${dateText(leaf.validFrom)}.` };
    if (!report.hostnameMatch || code === "ERR_TLS_CERT_ALTNAME_INVALID") {
      const names = leaf.altNames.slice(0, 3).join(", ") || leaf.subject;
      return { grade: "bad", summary: `The certificate doesn't cover ${report.host}. It's for ${names}${leaf.altNames.length > 3 ? " and others" : ""}.` };
    }
    if (code === "DEPTH_ZERO_SELF_SIGNED_CERT" || (leaf.selfSigned && report.chain.length === 1)) {
      return { grade: "bad", summary: "The certificate is self-signed, so browsers don't trust it." };
    }
    if (code === "SELF_SIGNED_CERT_IN_CHAIN") return { grade: "bad", summary: "The certificate chain ends at a root that browsers don't trust." };
    if (code === "UNABLE_TO_VERIFY_LEAF_SIGNATURE" || code === "UNABLE_TO_GET_ISSUER_CERT_LOCALLY" || code === "UNABLE_TO_GET_ISSUER_CERT") {
      return {
        grade: "bad",
        summary: "The server doesn't send the intermediate certificate, so the chain can't be checked. Some browsers fill the gap, but many phones, apps and crawlers fail. Install the full chain (often called fullchain.pem or the CA bundle).",
      };
    }
    if (code === "CERT_REVOKED") return { grade: "bad", summary: "The certificate has been revoked by the authority that issued it." };
    return { grade: "bad", summary: `The certificate isn't trusted (${code || "unknown error"}).` };
  }
  const issuer = leaf.issuerOrganization ?? leaf.issuer;
  const expiry = `expires on ${dateText(leaf.validTo)}, in ${left} day${left === 1 ? "" : "s"}`;
  if (left <= 7) return { grade: "bad", summary: `Valid, but it ${expiry}. Renew it now.` };
  if (left <= 20) return { grade: "warn", summary: `Valid, issued by ${issuer}, but it ${expiry}. Make sure it renews.` };
  return { grade: "good", summary: `Valid and trusted, issued by ${issuer}. It ${expiry}.` };
}
