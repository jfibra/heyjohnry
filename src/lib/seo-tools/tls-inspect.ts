/**
 * Opens a TLS connection to a site and reads its certificate chain, for the
 * HTTP header and SSL checker. The address goes through the audit's URL rules
 * and guardedLookup, like every other request the tools make, so private and
 * local addresses are refused. The handshake doesn't reject bad certificates:
 * it reports them, so people can see what's wrong.
 *
 * Plain TypeScript with relative imports, so it can be unit tested.
 */
import { connect, type TLSSocket } from "node:tls";
import { isIP } from "node:net";
import type { X509Certificate } from "node:crypto";
import { guardedLookup, type Resolve } from "../audit/net.ts";
import { checkAuditUrl, isLocalTestTarget } from "../audit/url.ts";
import type { CertInfo, TlsReport } from "./headers.ts";

export type TlsResult = { ok: true; report: TlsReport } | { ok: false; error: string };

/** "C=US\nO=Let's Encrypt\nCN=R11" → { C: "US", O: "Let's Encrypt", CN: "R11" }. */
export function parseDn(dn: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of dn.split("\n")) {
    const at = line.indexOf("=");
    if (at > 0) out[line.slice(0, at).trim()] = line.slice(at + 1).trim();
  }
  return out;
}

/** "DNS:example.com, DNS:www.example.com, IP Address:192.0.2.1" → the names and addresses. */
export function parseAltNames(san: string | undefined): string[] {
  if (!san) return [];
  return san
    .split(/,\s*/)
    .map((part) => part.replace(/^(DNS|IP Address):/i, "").replace(/^"|"$/g, "").trim())
    .filter(Boolean);
}

const CURVES: Record<string, string> = { prime256v1: "P-256", secp384r1: "P-384", secp521r1: "P-521" };

export function keyLabel(type: string | undefined, details: { modulusLength?: number; namedCurve?: string } | undefined): string | null {
  if (type === "rsa" || type === "rsa-pss") return details?.modulusLength ? `RSA ${details.modulusLength}-bit` : "RSA";
  if (type === "ec") return `ECDSA ${CURVES[details?.namedCurve ?? ""] ?? details?.namedCurve ?? ""}`.trim();
  if (type === "ed25519") return "Ed25519";
  if (type === "ed448") return "Ed448";
  return type ?? null;
}

const DAY_MS = 86_400_000;

export function certInfo(cert: X509Certificate, now = Date.now()): CertInfo {
  const subject = parseDn(cert.subject);
  const issuer = parseDn(cert.issuer);
  const from = new Date(cert.validFrom);
  const to = new Date(cert.validTo);
  let key: string | null = null;
  try {
    key = keyLabel(cert.publicKey.asymmetricKeyType, cert.publicKey.asymmetricKeyDetails as { modulusLength?: number; namedCurve?: string });
  } catch {
    key = null;
  }
  return {
    subject: subject.CN ?? cert.subject.replace(/\n/g, ", "),
    organization: subject.O ?? null,
    issuer: issuer.CN ?? cert.issuer.replace(/\n/g, ", "),
    issuerOrganization: issuer.O ?? null,
    validFrom: from.toISOString(),
    validTo: to.toISOString(),
    daysLeft: Math.floor((to.getTime() - now) / DAY_MS),
    lifetimeDays: Math.round((to.getTime() - from.getTime()) / DAY_MS),
    altNames: parseAltNames(cert.subjectAltName),
    serialNumber: cert.serialNumber,
    fingerprint256: cert.fingerprint256,
    signatureAlgorithm: (cert as X509Certificate & { signatureAlgorithm?: string }).signatureAlgorithm ?? null,
    key,
    selfSigned: cert.subject === cert.issuer && cert.checkIssued(cert),
    ca: cert.ca,
  };
}

/** The site's certificate, then each issuer the handshake made available (at most 6). */
export function chainOf(leaf: X509Certificate | undefined, now = Date.now()): CertInfo[] {
  const out: CertInfo[] = [];
  let cert = leaf;
  while (cert && out.length < 6) {
    out.push(certInfo(cert, now));
    const next: X509Certificate | undefined = cert.issuerCertificate;
    if (!next || next.fingerprint256 === cert.fingerprint256) break;
    cert = next;
  }
  return out;
}

function describeError(error: unknown, host: string): string {
  const e = error as { code?: string; message?: string; name?: string };
  const code = e?.code ?? "";
  if (code === "ETIMEDOUT" || e?.name === "TimeoutError") return "The secure connection took too long to open.";
  if (code === "EBLOCKED") return "This address points to a private network, so it can't be checked.";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return `${host} doesn't exist or has no DNS records.`;
  if (code === "ECONNREFUSED") return `Nothing answers for HTTPS on ${host}, so the site has no working SSL certificate there.`;
  if (code === "ECONNRESET" || code === "EPROTO" || code.startsWith("ERR_SSL")) {
    return "The server closed the secure connection during the handshake. It may not support TLS 1.2 or newer, or HTTPS may not be set up for this name.";
  }
  return e?.message ? `The secure connection failed: ${e.message}` : "The secure connection failed.";
}

/** Connects to the URL's host (port 443 unless the URL says otherwise) and reports the certificate. */
export function inspectTls(url: URL, options: { timeoutMs?: number; resolve?: Resolve; now?: number } = {}): Promise<TlsResult> {
  const shape = checkAuditUrl(url);
  if (!shape.ok) return Promise.resolve({ ok: false, error: shape.error });
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const port = Number(url.port || 443);
  const start = performance.now();
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: TlsResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.destroy();
      resolve(result);
    };
    const socket: TLSSocket = connect({
      host,
      port,
      ...(isIP(host) ? {} : { servername: host }),
      rejectUnauthorized: false,
      ALPNProtocols: ["h2", "http/1.1"],
      // Only end-to-end tests may reach their local server (see isLocalTestTarget).
      ...(isLocalTestTarget(url) ? {} : { lookup: guardedLookup(options.resolve) as never }),
    });
    const timer = setTimeout(() => finish({ ok: false, error: describeError({ code: "ETIMEDOUT" }, host) }), options.timeoutMs ?? 10_000);
    socket.once("secureConnect", () => {
      const now = options.now ?? Date.now();
      const leaf = socket.getPeerX509Certificate();
      const chain = chainOf(leaf, now);
      const cipher = socket.getCipher();
      const authError = socket.authorizationError as unknown;
      const errorCode = socket.authorized ? null : String((authError as { code?: string })?.code ?? authError ?? "UNKNOWN");
      finish({
        ok: true,
        report: {
          host,
          port,
          protocol: socket.getProtocol() ?? null,
          cipher: cipher ? (cipher.standardName ?? cipher.name) : null,
          alpn: typeof socket.alpnProtocol === "string" ? socket.alpnProtocol : null,
          trusted: socket.authorized,
          errorCode,
          hostnameMatch: leaf ? leaf.checkHost(host) !== undefined : false,
          chain,
          ms: Math.round(performance.now() - start),
        },
      });
    });
    socket.once("error", (error) => finish({ ok: false, error: describeError(error, host) }));
  });
}
