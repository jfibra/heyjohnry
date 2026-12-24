"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Info, Loader2, Lock, XCircle } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { CopyButton, ToolFrame, hint, input, label, panel, primaryBtn, segment } from "@/components/seo-tools/ui";
import { postJson } from "@/lib/seo-tools/client";
import { AGENTS, statusText, type AgentId } from "@/lib/seo-tools/redirects";
import {
  certificateVerdict,
  keyHeaderScore,
  type CertGrade,
  type CertInfo,
  type HeaderCheckResult,
  type HeaderFinding,
  type HeaderGrade,
} from "@/lib/seo-tools/headers";
import { toolUse } from "@/lib/analytics/toolUse";
import { ResultGate, type GateUnlockPayload } from "@/components/tools/ResultGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "http-header-checker";

const GRADE_ICON: Record<HeaderGrade | CertGrade, React.ReactNode> = {
  good: <CheckCircle2 className="w-5 h-5 mt-0.5 shrink-0 text-emerald-400" aria-hidden="true" />,
  warn: <AlertTriangle className="w-5 h-5 mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />,
  missing: <XCircle className="w-5 h-5 mt-0.5 shrink-0 text-red-400" aria-hidden="true" />,
  bad: <XCircle className="w-5 h-5 mt-0.5 shrink-0 text-red-400" aria-hidden="true" />,
  info: <Info className="w-5 h-5 mt-0.5 shrink-0 text-sky-300" aria-hidden="true" />,
};
const GRADE_TEXT: Record<HeaderGrade, string> = { good: "Good", warn: "Needs work", missing: "Missing", info: "Optional" };
const GRADE_STYLE: Record<HeaderGrade, string> = {
  good: "text-emerald-300",
  warn: "text-amber-200",
  missing: "text-red-300",
  info: "text-sky-200",
};

function statusStyle(status: number): string {
  if (status >= 200 && status < 300) return "bg-emerald-500/15 border-emerald-500/40 text-emerald-200";
  if (status >= 300 && status < 400) return "bg-sky-500/15 border-sky-500/40 text-sky-200";
  return "bg-red-500/15 border-red-500/40 text-red-200";
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

function FindingRow({ finding }: { finding: HeaderFinding }) {
  return (
    <li className="flex gap-3 py-4 border-t border-white/10 first:border-t-0 first:pt-0" data-testid="header-finding" data-grade={finding.grade} data-id={finding.id}>
      {GRADE_ICON[finding.grade]}
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="font-bold text-white">{finding.name}</span>
          <span className={`text-xs font-semibold ${GRADE_STYLE[finding.grade]}`}>{GRADE_TEXT[finding.grade]}</span>
        </p>
        <p className="mt-0.5 text-xs font-mono text-[#878c8f]">{finding.header}</p>
        {finding.value && <p className="mt-2 rounded-lg bg-black/40 px-3 py-2 font-mono text-xs text-[#d2d5d7] break-all">{finding.value}</p>}
        <p className="mt-2 text-sm text-[#d2d5d7]">{finding.summary}</p>
        {finding.fix && (
          <p className="mt-1 text-sm text-[#b4b8bb]">
            <span className="font-semibold text-white">Fix: </span>
            {finding.fix}
          </p>
        )}
      </div>
    </li>
  );
}

function Detail({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="text-sm text-[#878c8f]">{term}</dt>
      <dd className="text-sm text-white break-words mb-2 sm:mb-0 min-w-0">{children}</dd>
    </>
  );
}

function AltNames({ names }: { names: string[] }) {
  if (!names.length) return <>None listed</>;
  const shown = names.slice(0, 6);
  const rest = names.slice(6);
  return (
    <>
      <span className="font-mono text-xs">{shown.join(", ")}</span>
      {rest.length > 0 && (
        <details className="mt-1">
          <summary className="cursor-pointer text-xs font-semibold text-[#d2d5d7] hover:text-white">And {rest.length} more</summary>
          <p className="mt-1 font-mono text-xs break-all">{rest.join(", ")}</p>
        </details>
      )}
    </>
  );
}

function chainRole(index: number, cert: CertInfo, total: number): string {
  if (index === 0) return "Your site's certificate";
  if (index === total - 1 && cert.selfSigned) return "Root";
  return "Intermediate";
}

function CertificatePanel({ result }: { result: HeaderCheckResult }) {
  const tls = result.tls;
  if (!tls) {
    return (
      <section className={panel} data-testid="certificate" aria-labelledby="cert-heading">
        <h2 id="cert-heading" className="text-xl font-bold text-white">
          SSL certificate
        </h2>
        <div className="mt-4 flex gap-3">
          {GRADE_ICON.bad}
          <p className="text-sm text-[#d2d5d7]" data-testid="certificate-verdict">
            {result.https ? "" : "This address doesn't use HTTPS. "}
            {result.tlsError}
          </p>
        </div>
      </section>
    );
  }
  const verdict = certificateVerdict(tls);
  const leaf = tls.chain[0];
  return (
    <section className={panel} data-testid="certificate" aria-labelledby="cert-heading">
      <h2 id="cert-heading" className="text-xl font-bold text-white">
        SSL certificate
      </h2>
      <div className="mt-4 flex gap-3">
        {GRADE_ICON[verdict.grade]}
        <p className="text-sm text-[#d2d5d7]" data-testid="certificate-verdict" data-grade={verdict.grade}>
          {verdict.summary}
        </p>
      </div>
      {!result.https && tls.trusted && (
        <p className="mt-3 flex gap-3 text-sm text-amber-200">
          <AlertTriangle className="w-5 h-5 shrink-0 text-amber-300" aria-hidden="true" />
          HTTPS works on {tls.host}, but the address you checked stays on http://. Redirect it to https:// so visitors and Google use the secure version.
        </p>
      )}
      {leaf && (
        <dl className="mt-5 grid grid-cols-1 sm:grid-cols-[11rem_minmax(0,1fr)] gap-x-4 gap-y-2">
          <Detail term="Issued to">
            {leaf.subject}
            {leaf.organization ? ` (${leaf.organization})` : ""}
          </Detail>
          <Detail term="Names it covers">
            <AltNames names={leaf.altNames} />
          </Detail>
          <Detail term="Issued by">
            {leaf.issuer}
            {leaf.issuerOrganization ? ` (${leaf.issuerOrganization})` : ""}
          </Detail>
          <Detail term="Valid from">{formatDate(leaf.validFrom)}</Detail>
          <Detail term="Expires">
            {formatDate(leaf.validTo)}{" "}
            <span className="text-[#b4b8bb]">({leaf.daysLeft >= 0 ? `${leaf.daysLeft} day${leaf.daysLeft === 1 ? "" : "s"} left` : "expired"})</span>
          </Detail>
          <Detail term="Key and signature">
            {[leaf.key, leaf.signatureAlgorithm].filter(Boolean).join(", ") || "Unknown"}
          </Detail>
          <Detail term="Connection">
            {[tls.protocol, tls.cipher].filter(Boolean).join(", ") || "Unknown"}
            {tls.alpn === "h2" ? ", HTTP/2" : ""}
          </Detail>
          <Detail term="Serial number">
            <span className="font-mono text-xs break-all">{leaf.serialNumber}</span>
          </Detail>
          <Detail term="SHA-256 fingerprint">
            <span className="font-mono text-xs break-all">{leaf.fingerprint256}</span>
          </Detail>
        </dl>
      )}
      {tls.chain.length > 0 && (
        <>
          <h3 className="mt-6 text-sm font-bold text-white">Certificate chain</h3>
          <ol className="mt-2 space-y-2" data-testid="certificate-chain">
            {tls.chain.map((c, i) => (
              <li key={c.fingerprint256} className="rounded-xl border border-white/10 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#878c8f]">{chainRole(i, c, tls.chain.length)}</p>
                <p className="mt-1 text-sm font-semibold text-white break-words">{c.subject}</p>
                <p className="text-xs text-[#b4b8bb]">
                  Issued by {c.issuer} · expires {formatDate(c.validTo)}
                </p>
              </li>
            ))}
          </ol>
          {tls.trusted && !tls.chain[tls.chain.length - 1].selfSigned && (
            <p className="mt-2 text-xs text-[#878c8f]">Browsers complete the chain with {tls.chain[tls.chain.length - 1].issuer}, a root certificate they already trust.</p>
          )}
        </>
      )}
    </section>
  );
}

export default function HeaderCheckerTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [url, setUrl] = useState("");
  const [agent, setAgent] = useState<AgentId>("bot");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<HeaderCheckResult | null>(null);
  const [unlocked, setUnlocked] = useState(!gate || gate.mode !== "required");
  const resultRef = useRef<HTMLDivElement>(null);

  const check = async () => {
    setRunning(true);
    setError(null);
    setResult(null);
    toolUse(TOOL, agent);
    const res = await postJson<HeaderCheckResult>("/api/tools/headers", { url, agent });
    setRunning(false);
    if (!res.ok) setError(res.error);
    else setResult(res.data);
    requestAnimationFrame(() => resultRef.current?.focus());
  };

  const score = result ? keyHeaderScore(result.security) : null;
  const redirects = result ? result.hops.filter((h) => h.status >= 300 && h.status < 400 && h.location).length : 0;
  const headerList = result ? Object.entries(result.headers) : [];
  const verdict = result?.tls ? certificateVerdict(result.tls) : null;

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <form
        className={panel}
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
        data-testid="headers-form"
      >
        <label htmlFor="headers-url" className={label}>
          Address to check
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="headers-url"
            type="text"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="example.com"
            className={`${input} flex-1`}
            aria-describedby="headers-hint"
          />
          <button type="submit" disabled={running} className={primaryBtn}>
            {running ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="w-4 h-4" aria-hidden="true" />}
            Check headers
          </button>
        </div>
        <p className="mt-4 text-sm font-semibold text-white" id="headers-agent-label">
          Visit as
        </p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="headers-agent-label">
          {AGENTS.map((a) => (
            <button key={a.id} type="button" aria-pressed={agent === a.id} className={segment(agent === a.id)} onClick={() => setAgent(a.id)}>
              {a.label}
            </button>
          ))}
        </div>
        <p id="headers-hint" className={hint}>
          Follows redirects to the final page, then shows its response headers, grades its security headers and reads the SSL certificate of that host.
        </p>
      </form>

      <div ref={resultRef} tabIndex={-1} className="mt-8 outline-none space-y-6" aria-live="polite">
        {error && (
          <div role="alert" className={`${panel} border-red-500/40 text-red-200`}>
            {error}
          </div>
        )}
        {result && score && (
          <>
            <div className={panel} data-testid="headers-summary">
              <div className="flex flex-wrap items-center gap-3">
                <span className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-sm font-bold ${statusStyle(result.status)}`}>
                  {result.status} {statusText(result.status)}
                </span>
                <span className="text-xs text-[#878c8f]">{result.totalMs} ms</span>
              </div>
              <p className="mt-3 font-mono text-sm text-white break-all">{result.finalUrl}</p>
              <ul className="mt-4 flex flex-wrap gap-2 text-xs">
                <li className="rounded-full border border-white/10 px-3 py-1 text-[#d2d5d7]" data-testid="headers-score">
                  {score.good} of {score.total} key security headers set well
                </li>
                <li className="rounded-full border border-white/10 px-3 py-1 text-[#d2d5d7] inline-flex items-center gap-1">
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                  {verdict ? (verdict.grade === "bad" ? "Certificate problem" : `Certificate: ${result.tls!.chain[0]?.daysLeft ?? 0} days left`) : "No SSL certificate"}
                </li>
                {redirects > 0 && (
                  <li className="rounded-full border border-white/10 px-3 py-1 text-[#d2d5d7]">
                    {redirects} redirect{redirects === 1 ? "" : "s"} first ·{" "}
                    <Link href="/tools/redirect-checker" className="underline hover:text-white">
                      see each one
                    </Link>
                  </li>
                )}
              </ul>
              {result.error && (
                <p className="mt-4 flex gap-2 text-sm text-amber-200">
                  <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
                  {result.error} The headers below are from the last response.
                </p>
              )}
              {(() => {
                const missingFindings = result.security.filter((f) => f.grade === "missing");
                const warnFindings = result.security.filter((f) => f.grade === "warn");
                const goodFindings = result.security.filter((f) => f.grade === "good");
                const topIssues = [...missingFindings, ...warnFindings].slice(0, 3);
                return (
                  <>
                    <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                      <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-rose-200">{missingFindings.length} missing</span>
                      <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-amber-200">{warnFindings.length} needs work</span>
                      <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-emerald-200">{goodFindings.length} passed</span>
                    </div>
                    {!unlocked && topIssues.length > 0 && (
                      <div className="mt-4 border-t border-white/10 pt-4" data-testid="headers-teaser-issues">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#878c8f] mb-2">
                          Top {topIssues.length} issues found
                        </p>
                        <ol className="space-y-1.5 text-sm text-white">
                          {topIssues.map((f, i) => (
                            <li key={f.id} className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#ff5a73]">{i + 1}.</span>
                              <span className="font-semibold">{f.name}</span>
                              <span className={`ml-auto text-xs font-semibold ${GRADE_STYLE[f.grade]}`}>{GRADE_TEXT[f.grade]}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>

            {(() => {
              const missingCount = result.security.filter((f) => f.grade === "missing").length;
              const warnCount = result.security.filter((f) => f.grade === "warn").length;
              const goodCount = result.security.filter((f) => f.grade === "good").length;
              const buildPayload = (): GateUnlockPayload => {
                let host = "";
                try {
                  host = new URL(result.finalUrl).hostname;
                } catch {
                  // ignore
                }
                const issues = result.security
                  .filter((f) => f.grade === "missing" || f.grade === "warn")
                  .map((f) => ({
                    severity: f.grade === "missing" ? ("critical" as const) : ("warning" as const),
                    title: `${f.name} (${f.header})`,
                    found: f.value || f.summary,
                    why: f.summary,
                    fix: f.fix || undefined,
                  }));
                const headline = `${score.total - score.good} of ${score.total} key security headers missing or need work`;
                return {
                  checkedUrl: result.finalUrl,
                  checkedDomain: host || undefined,
                  headline,
                  counts: { critical: missingCount, warning: warnCount, passed: goodCount },
                  topFixes: issues.slice(0, 3),
                  issues,
                  passedSummary: result.security.filter((f) => f.grade === "good").map((f) => `${f.name} (${f.header})`),
                  includePdf: true,
                  sharePayload: {
                    finalUrl: result.finalUrl,
                    status: result.status,
                    counts: { critical: missingCount, warning: warnCount, passed: goodCount },
                    issues,
                  },
                  resultFingerprint: `headers:${result.finalUrl}:${result.status}:${missingCount}:${warnCount}`,
                };
              };

              const fullDetails = (
                <div className="space-y-6" data-testid="headers-full-result">
                  <section className={panel} data-testid="security-headers" aria-labelledby="security-heading">
                    <h2 id="security-heading" className="text-xl font-bold text-white">
                      Security headers
                    </h2>
                    <p className="mt-1 text-sm text-[#b4b8bb]">The first five are the ones most sites should send. The rest are optional extras.</p>
                    <ul className="mt-5">
                      {result.security.map((f) => (
                        <FindingRow key={f.id} finding={f} />
                      ))}
                    </ul>
                    {result.disclosures.length > 0 && (
                      <div className="mt-6 border-t border-white/10 pt-5" data-testid="disclosures">
                        <h3 className="text-sm font-bold text-white">Software on show</h3>
                        <ul className="mt-3 space-y-2">
                          {result.disclosures.map((d) => (
                            <li key={d.header} className="flex gap-3 text-sm text-[#d2d5d7]">
                              {GRADE_ICON.info}
                              <span className="min-w-0">
                                <span className="font-mono text-xs break-all text-white">
                                  {d.header}: {d.value}
                                </span>
                                <span className="block mt-0.5">
                                  {/\d/.test(d.value)
                                    ? "Version numbers help attackers look up known flaws in that version. Hide the version in your server settings."
                                    : "It tells everyone which software runs the site, one more clue for attackers. You can usually turn it off in your server or framework settings."}
                                </span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>

                  <CertificatePanel result={result} />

                  <section className={panel} data-testid="all-headers" aria-labelledby="all-headers-heading">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h2 id="all-headers-heading" className="text-xl font-bold text-white">
                        Response headers ({headerList.length})
                      </h2>
                      <CopyButton text={headerList.map(([n, v]) => `${n}: ${v}`).join("\n")} label="Copy headers" onCopy={() => toolUse(TOOL, "copy-headers")} />
                    </div>
                    <dl className="mt-4 grid grid-cols-1 sm:grid-cols-[minmax(10rem,auto)_1fr] gap-x-4 gap-y-1 text-xs font-mono">
                      {headerList.map(([name, value]) => (
                        <React.Fragment key={name}>
                          <dt className="text-[#878c8f]">{name}</dt>
                          <dd className="text-[#d2d5d7] break-all mb-2 sm:mb-0">{value}</dd>
                        </React.Fragment>
                      ))}
                    </dl>
                  </section>
                </div>
              );

              if (gate && gate.mode !== "off") {
                return (
                  <ResultGate
                    tool={TOOL}
                    mode={gate.mode}
                    heading={gate.heading}
                    buttonText={gate.buttonText}
                    lockedSectionHeadings={[
                      "Security header grades & exact fix instructions",
                      "SSL certificate chain & expiry details",
                      `All ${headerList.length} raw response headers & PDF report`,
                    ]}
                    getPayload={buildPayload}
                    onUnlocked={() => setUnlocked(true)}
                  >
                    {fullDetails}
                  </ResultGate>
                );
              }
              return fullDetails;
            })()}
          </>
        )}
      </div>
    </ToolFrame>
  );
}
