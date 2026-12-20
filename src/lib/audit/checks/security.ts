import type { AuditFacts } from "../facts.ts";
import type { Check } from "../types.ts";
import { list, make, plural, shortUrl } from "./shared.ts";

const HALF_YEAR = 180 * 86_400;

export function securityChecks(f: AuditFacts): Check[] {
  const out: Check[] = [];
  const h = f.headers;
  const https = f.finalUrl.startsWith("https://");

  out.push(
    make("security.https", "security", 5, "HTTPS", {
      status: https ? "pass" : "critical",
      found: https ? "The page loads over HTTPS." : "The page loads over plain HTTP; browsers mark it “Not secure”.",
      why: "Browsers warn visitors away from HTTP pages, and Google prefers HTTPS.",
      fix: ["Install a free SSL certificate (Let's Encrypt or your host's) and redirect all http:// traffic to https://."],
      platforms: { wordpress: "Most hosts have a one-click SSL button; then set both addresses in Settings → General to https://.", wix: "Wix turns on HTTPS automatically for connected domains." },
    }),
  );

  if (https) {
    const c = f.certificate;
    const days = c?.daysLeft;
    out.push(
      make("security.certificate", "security", 4, "SSL certificate", {
        status: !c ? "info" : !c.valid ? "critical" : days !== undefined && days <= 7 ? "critical" : days !== undefined && days <= 20 ? "warning" : "pass",
        found: !c
          ? "Couldn't read the certificate."
          : !c.valid
            ? `The certificate isn't trusted (${c.error ?? "invalid"}).`
            : `Valid${c.issuer ? `, issued by ${c.issuer}` : ""}${days !== undefined ? `; expires in ${plural(days, "day")}` : ""}.`,
        why: "An invalid or expired certificate shows visitors a full-page security warning.",
        fix: ["Renew the certificate, and turn on automatic renewal with your host or Let's Encrypt.", "Make sure it covers both the www and non-www addresses."],
      }),
    );

    const hsts = h["strict-transport-security"];
    const maxAge = Number(/max-age=(\d+)/i.exec(hsts ?? "")?.[1] ?? 0);
    out.push(
      make("security.hsts", "security", 2, "HSTS header", {
        status: !hsts ? "warning" : maxAge >= HALF_YEAR ? "pass" : "warning",
        found: hsts ? `Strict-Transport-Security: ${hsts}${maxAge < HALF_YEAR ? " (shorter than 6 months)" : ""}.` : "No Strict-Transport-Security header.",
        why: "HSTS tells browsers to always use HTTPS, so nobody can be pushed onto an insecure connection.",
        fix: ["Send Strict-Transport-Security: max-age=31536000; includeSubDomains once every page works over HTTPS."],
        platforms: { wordpress: "Add it in your host's panel, Cloudflare (SSL/TLS → Edge Certificates → HSTS) or a security plugin." },
      }),
    );
  }

  const csp = h["content-security-policy"] ?? "";
  const cspReportOnly = !csp && !!h["content-security-policy-report-only"];
  out.push(
    make("security.csp", "security", 2, "Content Security Policy", {
      status: csp ? "pass" : "warning",
      found: csp ? "A Content-Security-Policy header is set." : cspReportOnly ? "Only a report-only policy is set, so nothing is enforced yet." : "No Content-Security-Policy header.",
      why: "A CSP limits which scripts can run, which blocks most injected-code attacks.",
      fix: ["Start with Content-Security-Policy-Report-Only to see what would break, then switch to an enforced policy.", "At minimum, send frame-ancestors 'self' and object-src 'none'."],
    }),
  );

  const xfo = h["x-frame-options"];
  const frameAncestors = /frame-ancestors/i.test(csp);
  out.push(
    make("security.framing", "security", 2, "Clickjacking protection", {
      status: xfo || frameAncestors ? "pass" : "warning",
      found: frameAncestors ? "CSP frame-ancestors is set." : xfo ? `X-Frame-Options: ${xfo}.` : "Neither X-Frame-Options nor CSP frame-ancestors is set.",
      why: "Without it, another site can load yours invisibly in a frame and trick people into clicking.",
      fix: ["Send X-Frame-Options: SAMEORIGIN (or frame-ancestors 'self' in your CSP)."],
    }),
  );

  const nosniff = /nosniff/i.test(h["x-content-type-options"] ?? "");
  out.push(
    make("security.nosniff", "security", 1, "X-Content-Type-Options header", {
      status: nosniff ? "pass" : "warning",
      found: nosniff ? "X-Content-Type-Options: nosniff." : "No X-Content-Type-Options: nosniff header.",
      why: "It stops browsers from guessing file types, which closes a class of attacks through uploaded files.",
      fix: ["Send X-Content-Type-Options: nosniff on every response."],
    }),
  );

  const referrer = h["referrer-policy"];
  out.push(
    make("security.referrer", "security", 1, "Referrer-Policy header", {
      status: referrer ? "pass" : "warning",
      found: referrer ? `Referrer-Policy: ${referrer}.` : "No Referrer-Policy header (browsers fall back to their default).",
      why: "It controls how much of your page addresses other sites see when visitors click away.",
      fix: ["Send Referrer-Policy: strict-origin-when-cross-origin."],
    }),
  );

  if (https) {
    const mixed = f.page.mixedContent;
    out.push(
      make("security.mixed_content", "security", 2, "Insecure (http://) files on an HTTPS page", {
        status: mixed.length ? "warning" : "pass",
        found: mixed.length ? `${plural(mixed.length, "file")} load over http://: ${list(mixed.map((u) => shortUrl(u, 60)), 3)}.` : "Every image, script and frame loads over HTTPS.",
        why: "Browsers block or flag insecure files on secure pages, which can break images or scripts.",
        fix: ["Change those addresses to https:// (or to relative paths).", "Search your theme and content for “http://”."],
        platforms: { wordpress: "Run a search-and-replace for http://yourdomain to https://yourdomain (Better Search Replace plugin)." },
      }),
    );
  }

  out.push(
    make("security.web_risk", "security", 3, "Google Safe Browsing status", {
      status: f.webRisk === "safe" ? "pass" : f.webRisk === "unsafe" ? "critical" : "info",
      found: f.webRisk === "safe" ? "Google's Web Risk list has no warnings for this address." : f.webRisk === "unsafe" ? "Google flags this address as unsafe." : "Couldn't reach Google's Web Risk service this time.",
      why: "Flagged sites get a red warning screen in Chrome and most browsers.",
      fix: ["Clean the site, then ask Google for a review in Search Console → Security issues."],
    }),
  );
  return out;
}
