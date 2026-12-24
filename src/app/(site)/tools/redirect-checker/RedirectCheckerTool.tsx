"use client";

import React, { useRef, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowRight, CheckCircle2, Info, Loader2, XCircle } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { ToolFrame, hint, input, label, panel, primaryBtn, segment } from "@/components/seo-tools/ui";
import { postJson } from "@/lib/seo-tools/client";
import {
  AGENTS,
  hopChange,
  isRedirect,
  redirectKind,
  redirectNotes,
  statusText,
  type AgentId,
  type NoteLevel,
  type RedirectHop,
  type RedirectResult,
} from "@/lib/seo-tools/redirects";
import { toolUse } from "@/lib/analytics/toolUse";
import { ResultGate, type GateUnlockPayload } from "@/components/tools/ResultGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "redirect-checker";

function statusStyle(status: number): string {
  if (status >= 200 && status < 300) return "bg-emerald-500/15 border-emerald-500/40 text-emerald-200";
  if (status >= 300 && status < 400) return "bg-sky-500/15 border-sky-500/40 text-sky-200";
  return "bg-red-500/15 border-red-500/40 text-red-200";
}

const NOTE_ICON: Record<NoteLevel, React.ReactNode> = {
  critical: <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-400" aria-hidden="true" />,
  warning: <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />,
  info: <Info className="w-4 h-4 mt-0.5 shrink-0 text-sky-300" aria-hidden="true" />,
  good: <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-400" aria-hidden="true" />,
};
const NOTE_PREFIX: Record<NoteLevel, string> = { critical: "Problem: ", warning: "Warning: ", info: "Note: ", good: "Good: " };

function HopCard({ hop, index, next }: { hop: RedirectHop; index: number; next: string | null }) {
  const redirect = isRedirect(hop);
  const kind = redirect ? redirectKind(hop.status) : null;
  const changes = redirect && next ? hopChange(hop.url, next) : [];
  const headers = Object.entries(hop.headers);
  return (
    <li data-testid="redirect-hop">
      {index > 0 && (
        <div aria-hidden="true" className="flex justify-center py-2 text-[#6b7073]">
          <ArrowDown className="w-5 h-5" />
        </div>
      )}
      <div className={panel}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-xs font-bold uppercase tracking-wide text-[#878c8f]">Step {index + 1}</span>
        <span className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-sm font-bold ${statusStyle(hop.status)}`}>
          {hop.status} {statusText(hop.status)}
        </span>
        {kind && kind !== "other" && <span className="text-xs text-[#b4b8bb]">{kind === "permanent" ? "Permanent redirect" : "Temporary redirect"}</span>}
        <span className="text-xs text-[#878c8f] ml-auto">{hop.ms} ms</span>
      </div>
      <p className="mt-3 font-mono text-sm text-white break-all">{hop.url}</p>
      {redirect && next && (
        <p className="mt-2 text-sm text-[#b4b8bb] break-all">
          <span className="text-[#878c8f]">Location:</span> <span className="font-mono">{hop.location}</span>
        </p>
      )}
      {changes.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2" aria-label="What this redirect changes">
          {changes.map((c) => (
            <li key={c} className="rounded-full border border-white/10 px-2.5 py-0.5 text-xs text-[#d2d5d7]">
              {c}
            </li>
          ))}
        </ul>
      )}
      {headers.length > 0 && (
        <details className="mt-3 group">
          <summary className="cursor-pointer text-sm font-semibold text-[#d2d5d7] hover:text-white min-h-11 flex items-center">Response headers ({headers.length})</summary>
          <dl className="mt-2 grid grid-cols-1 sm:grid-cols-[minmax(10rem,auto)_1fr] gap-x-4 gap-y-1 text-xs font-mono">
            {headers.map(([name, value]) => (
              <React.Fragment key={name}>
                <dt className="text-[#878c8f]">{name}</dt>
                <dd className="text-[#d2d5d7] break-all mb-1 sm:mb-0">{value}</dd>
              </React.Fragment>
            ))}
          </dl>
        </details>
      )}
      </div>
    </li>
  );
}

function resolve(location: string | null, base: string): string | null {
  if (!location) return null;
  try {
    return new URL(location, base).href;
  } catch {
    return null;
  }
}

export default function RedirectCheckerTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [url, setUrl] = useState("");
  const [agent, setAgent] = useState<AgentId>("bot");
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RedirectResult | null>(null);
  const [unlocked, setUnlocked] = useState(!gate || gate.mode !== "required");
  const resultRef = useRef<HTMLDivElement>(null);

  const check = async () => {
    setRunning(true);
    setError(null);
    setResult(null);
    toolUse(TOOL, agent);
    const res = await postJson<RedirectResult>("/api/tools/redirects", { url, agent });
    setRunning(false);
    if (!res.ok) setError(res.error);
    else setResult(res.data);
    requestAnimationFrame(() => resultRef.current?.focus());
  };

  const redirects = result ? result.hops.filter(isRedirect).length : 0;
  const totalMs = result ? result.hops.reduce((sum, h) => sum + h.ms, 0) : 0;
  const notes = result ? redirectNotes(result) : [];

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <form
        className={panel}
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
        data-testid="redirect-form"
      >
        <label htmlFor="redirect-url" className={label}>
          Address to check
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="redirect-url"
            type="text"
            inputMode="url"
            autoComplete="url"
            autoCapitalize="none"
            spellCheck={false}
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="http://example.com/old-page"
            className={`${input} flex-1`}
            aria-describedby="redirect-hint"
          />
          <button type="submit" disabled={running} className={primaryBtn}>
            {running ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="w-4 h-4" aria-hidden="true" />}
            Check redirects
          </button>
        </div>
        <p className="mt-4 text-sm font-semibold text-white" id="agent-label">
          Visit as
        </p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="agent-label">
          {AGENTS.map((a) => (
            <button key={a.id} type="button" aria-pressed={agent === a.id} className={segment(agent === a.id)} onClick={() => setAgent(a.id)}>
              {a.label}
            </button>
          ))}
        </div>
        <p id="redirect-hint" className={hint}>
          Follows up to 10 redirects and shows each response with its headers. Some sites send phones to a different address, so try Phone browser too.
        </p>
      </form>

      <div ref={resultRef} tabIndex={-1} className="mt-8 outline-none space-y-6" aria-live="polite">
        {error && (
          <div role="alert" className={`${panel} border-red-500/40 text-red-200`}>
            {error}
          </div>
        )}
        {result && (() => {
          const finalStatus = result.hops[result.hops.length - 1]?.status ?? 0;
          const criticalNotes = notes.filter((n) => n.level === "critical");
          const warningNotes = notes.filter((n) => n.level === "warning");
          const goodNotes = notes.filter((n) => n.level === "good");
          const topIssues = [...criticalNotes, ...warningNotes].slice(0, 3);
          const headline = `${redirects === 0 ? "No redirects" : `${redirects} redirect${redirects === 1 ? "" : "s"}`}${finalStatus ? `, final status ${finalStatus}` : ""}`;

          const buildPayload = (): GateUnlockPayload => {
            const target = result.finalUrl || url;
            let host = "";
            try {
              host = new URL(target.startsWith("http") ? target : `https://${target}`).hostname;
            } catch {
              // ignore
            }
            const issues = [...criticalNotes, ...warningNotes].map((n) => ({
              severity: n.level === "critical" ? ("critical" as const) : ("warning" as const),
              title: n.text,
              found: `Chain length: ${redirects} redirect${redirects === 1 ? "" : "s"} (${totalMs} ms)`,
            }));
            return {
              checkedUrl: target,
              checkedDomain: host || undefined,
              headline,
              counts: { critical: criticalNotes.length, warning: warningNotes.length, passed: goodNotes.length },
              topFixes: issues.slice(0, 3),
              issues,
              passedSummary: goodNotes.map((n) => n.text),
              includePdf: true,
              sharePayload: {
                finalUrl: result.finalUrl,
                redirects,
                totalMs,
                counts: { critical: criticalNotes.length, warning: warningNotes.length, passed: goodNotes.length },
                issues,
              },
              resultFingerprint: `redirects:${target}:${redirects}:${finalStatus}`,
            };
          };

          const fullChain = (
            <div className="space-y-6" data-testid="redirect-full-result">
              {notes.length > 0 && (
                <div className={panel}>
                  <h3 className="text-sm font-bold text-white mb-3">Redirect analysis</h3>
                  <ul className="space-y-2">
                    {notes.map((n, i) => (
                      <li key={i} className="flex gap-2 text-sm text-[#d2d5d7]">
                        {NOTE_ICON[n.level]}
                        <span>
                          <span className="sr-only">{NOTE_PREFIX[n.level]}</span>
                          {n.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <ol aria-label="Each response, in order">
                {result.hops.map((hop, i) => (
                  <HopCard key={`${hop.url}-${i}`} hop={hop} index={i} next={result.hops[i + 1]?.url ?? (isRedirect(hop) ? resolve(hop.location, hop.url) : null)} />
                ))}
              </ol>
            </div>
          );

          return (
            <>
              <div className={panel} data-testid="redirect-summary">
                <h2 className="text-xl font-bold text-white">{headline}</h2>
                {result.finalUrl && (
                  <p className="mt-2 text-sm text-[#b4b8bb]">
                    Ends at <span className="font-mono text-white break-all">{result.finalUrl}</span> in {totalMs} ms.
                  </p>
                )}
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-rose-200">{criticalNotes.length} critical</span>
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-amber-200">{warningNotes.length} warning{warningNotes.length === 1 ? "" : "s"}</span>
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-emerald-200">{goodNotes.length} passed</span>
                </div>
                {!unlocked && topIssues.length > 0 && (
                  <div className="mt-4 border-t border-white/10 pt-4" data-testid="redirect-teaser-issues">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#878c8f] mb-2">
                      Top {topIssues.length} issues found
                    </p>
                    <ol className="space-y-1.5 text-sm text-white">
                      {topIssues.map((n, i) => (
                        <li key={i} className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#ff5a73]">{i + 1}.</span>
                          <span className="font-semibold">{n.text}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>

              {gate && gate.mode !== "off" ? (
                <ResultGate
                  tool={TOOL}
                  mode={gate.mode}
                  heading={gate.heading}
                  buttonText={gate.buttonText}
                  lockedSectionHeadings={[
                    `Hop-by-hop redirect chain (${result.hops.length} step${result.hops.length === 1 ? "" : "s"})`,
                    "Response headers & status codes per hop",
                    "PDF report emailed to you",
                  ]}
                  getPayload={buildPayload}
                  onUnlocked={() => setUnlocked(true)}
                >
                  {fullChain}
                </ResultGate>
              ) : (
                fullChain
              )}
            </>
          );
        })()}
      </div>
    </ToolFrame>
  );
}
