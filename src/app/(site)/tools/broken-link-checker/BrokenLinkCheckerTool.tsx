"use client";

import React, { useRef, useState } from "react";
import { ArrowRight, Download, Loader2, Square } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { ToolFrame, ghostBtn, hint, input, label, panel, primaryBtn, segment } from "@/components/seo-tools/ui";
import { downloadText, streamNdjson } from "@/lib/seo-tools/client";
import { linksCsv, type LinkCheckSummary, type LinkResult } from "@/lib/seo-tools/link-report";
import { toolUse } from "@/lib/analytics/toolUse";
import { ResultGate, type GateUnlockPayload } from "@/components/tools/ResultGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "broken-link-checker";

type Filter = "broken" | "unverified";

interface RunState {
  status: "idle" | "running" | "done" | "error";
  phase: "opening" | "crawling" | "checking";
  host?: string;
  pages: number;
  lastPage?: string;
  total: number;
  checked: number;
  links: LinkResult[];
  summary?: LinkCheckSummary;
  stopped?: boolean;
  error?: string;
}

const EMPTY: RunState = { status: "idle", phase: "opening", pages: 0, total: 0, checked: 0, links: [] };

const CRAWL_STOPPED: Record<LinkCheckSummary["crawlStopped"], string | null> = {
  finished: null,
  "page-limit": "The crawl stopped at 100 pages, so links on the site's other pages weren't checked.",
  "time-limit": "The crawl stopped after 2½ minutes, so links on pages it didn't reach weren't checked.",
  cancelled: null,
  "site-busy": "Your site answered 429 or 503, which asks crawlers to slow down, so the crawl stopped there. Try again later.",
};
const CHECKS_STOPPED: Record<LinkCheckSummary["checksStopped"], string | null> = {
  finished: null,
  "link-limit": "Each check tests up to 300 addresses besides the crawled pages, so some links weren't tested. Fix these, then check again.",
  "time-limit": "The check stopped after 4½ minutes, so some links weren't tested.",
  cancelled: null,
};
const FILTER_LABEL: Record<Filter, string> = { broken: "Broken", unverified: "Couldn't check" };

function badge(link: LinkResult): string {
  return link.state === "broken" ? "bg-red-500/15 border-red-500/40 text-red-200" : "bg-amber-500/15 border-amber-500/40 text-amber-100";
}

function LinkCard({ link }: { link: LinkResult }) {
  const [first, ...rest] = link.sources;
  const more = link.sourceCount - 1;
  return (
    <li className="py-4" data-testid="link-result">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex rounded-lg border px-2.5 py-1 text-xs font-bold ${badge(link)}`}>{link.note}</span>
        <span className="text-xs text-[#878c8f]">{link.internal ? "Your site" : "Other site"}</span>
      </div>
      <p className="mt-2 font-mono text-sm text-white break-all">{link.url}</p>
      {first && (
        <div className="mt-2 text-sm text-[#b4b8bb]">
          <p className="break-words">
            <span className="text-[#878c8f]">On </span>
            <a href={first.page} target="_blank" rel="noopener noreferrer nofollow" className="font-mono underline break-all hover:text-white">
              {first.page}
            </a>
            {first.text && <span className="text-[#878c8f]"> as “{first.text}”</span>}
          </p>
          {more > 0 && (
            <details className="mt-1">
              <summary className="cursor-pointer min-h-11 flex items-center font-semibold text-[#d2d5d7] hover:text-white">
                And {more} more page{more === 1 ? "" : "s"}
              </summary>
              <ul className="mt-1 space-y-1">
                {rest.map((s) => (
                  <li key={s.page} className="break-words">
                    <a href={s.page} target="_blank" rel="noopener noreferrer nofollow" className="font-mono underline break-all hover:text-white">
                      {s.page}
                    </a>
                    {s.text && <span className="text-[#878c8f]"> as “{s.text}”</span>}
                  </li>
                ))}
                {link.sourceCount > link.sources.length && <li className="text-[#878c8f]">Only the first {link.sources.length} pages are listed.</li>}
              </ul>
            </details>
          )}
        </div>
      )}
    </li>
  );
}

export default function BrokenLinkCheckerTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [url, setUrl] = useState("");
  const [otherSites, setOtherSites] = useState(true);
  const [filter, setFilter] = useState<Filter>("broken");
  const [state, setState] = useState<RunState>(EMPTY);
  const [unlocked, setUnlocked] = useState(!gate || gate.mode !== "required");
  const abortRef = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const start = async () => {
    abortRef.current?.abort();
    const abort = new AbortController();
    abortRef.current = abort;
    setState({ ...EMPTY, status: "running" });
    setFilter("broken");
    toolUse(TOOL, otherSites ? "all-links" : "same-site-only");
    const found: LinkResult[] = [];
    let flushAt = 0;
    const flush = (force = false) => {
      if (!force && performance.now() - flushAt < 250) return;
      flushAt = performance.now();
      setState((s) => ({ ...s, links: [...found] }));
    };
    try {
      await streamNdjson(
        "/api/tools/broken-links",
        { url, checkOtherSites: otherSites },
        (e) => {
          if (e.type === "start") setState((s) => ({ ...s, phase: "crawling", host: new URL(String(e.baseUrl)).host }));
          else if (e.type === "page") {
            const page = String(e.url);
            setState((s) => ({ ...s, pages: s.pages + 1, lastPage: page }));
          } else if (e.type === "checking") setState((s) => ({ ...s, phase: "checking", total: Number(e.total) }));
          else if (e.type === "progress") setState((s) => ({ ...s, checked: Number(e.checked), total: Number(e.total) }));
          else if (e.type === "link") {
            found.push(e.link as LinkResult);
            flush();
          } else if (e.type === "result") {
            setState((s) => ({ ...s, status: "done", links: e.links as LinkResult[], summary: e.summary as LinkCheckSummary }));
          } else if (e.type === "error") setState((s) => ({ ...s, status: "error", error: String(e.error) }));
        },
        abort.signal,
      );
    } catch {
      if (abort.signal.aborted) {
        setState((s) => ({ ...s, status: "done", stopped: true, links: [...found] }));
      } else {
        setState((s) => (s.status === "done" ? s : { ...s, status: "error", error: "The connection dropped. Please try again." }));
      }
    }
    requestAnimationFrame(() => resultRef.current?.focus());
  };

  const counts = {
    broken: state.links.filter((l) => l.state === "broken").length,
    unverified: state.links.filter((l) => l.state === "unverified").length,
  };
  const shown = state.links.filter((l) => l.state === filter);
  const s = state.summary;
  const notes = s
    ? [
        CRAWL_STOPPED[s.crawlStopped],
        CHECKS_STOPPED[s.checksStopped],
        s.busySites.length ? `${s.busySites.join(", ")} asked to slow down (429 or 503), so ${s.busySites.length === 1 ? "its" : "their"} other links weren't checked.` : null,
      ].filter(Boolean)
    : [];

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <form
        className={panel}
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
        data-testid="links-form"
      >
        <label htmlFor="links-url" className={label}>
          Website to check
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="links-url"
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
            aria-describedby="links-hint"
          />
          {state.status === "running" ? (
            <button type="button" className={primaryBtn} onClick={() => abortRef.current?.abort()}>
              <Square className="w-4 h-4" aria-hidden="true" /> Stop
            </button>
          ) : (
            <button type="submit" className={primaryBtn}>
              <ArrowRight className="w-4 h-4" aria-hidden="true" /> Check links
            </button>
          )}
        </div>
        <label className="mt-4 flex items-start gap-3 text-sm text-[#d2d5d7]">
          <input type="checkbox" checked={otherSites} onChange={(e) => setOtherSites(e.target.checked)} className="mt-0.5 w-5 h-5 accent-[#e40a2d] shrink-0" />
          <span>Also check links to other websites. Untick for a faster check of your own pages only.</span>
        </label>
        <p id="links-hint" className={hint}>
          Crawls up to 100 pages on the same domain and tests every link on them, at most 2 requests a second to any one site. Free instant summary; enter your email for the full list, CSV and PDF report. Up to 5 checks an hour.
        </p>
      </form>

      <div ref={resultRef} tabIndex={-1} className="mt-8 outline-none space-y-6">
        {state.status === "running" && (
          <div className={panel} aria-live="polite" data-testid="links-progress">
            <p className="flex items-center gap-2 text-white font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              {state.phase === "opening" ? "Opening the site…" : state.phase === "crawling" ? `Crawling ${state.host}…` : "Testing links…"}
            </p>
            {state.phase === "crawling" && (
              <>
                <p className="mt-2 text-sm text-[#b4b8bb]">{state.pages} pages read</p>
                {state.lastPage && <p className="mt-1 text-xs font-mono text-[#878c8f] truncate">{state.lastPage}</p>}
              </>
            )}
            {state.phase === "checking" && (
              <>
                <p className="mt-2 text-sm text-[#b4b8bb]">
                  {state.pages} pages read. Tested {state.checked} of {state.total} other addresses.
                </p>
                <progress className="mt-3 w-full h-2 accent-[#e40a2d]" max={Math.max(1, state.total)} value={state.checked} aria-label="Links tested" />
              </>
            )}
            {state.links.length > 0 && (
              <p className="mt-2 text-sm text-[#b4b8bb]">
                So far: {counts.broken} broken, {counts.unverified} couldn&apos;t be checked.
              </p>
            )}
          </div>
        )}

        {state.status === "error" && (
          <div role="alert" className={`${panel} border-red-500/40 text-red-200`}>
            {state.error}
          </div>
        )}

        {state.status === "done" && (
          <>
            <div className={panel} data-testid="links-summary">
              <h2 className="text-xl font-bold text-white">
                {counts.broken === 0 ? "No broken links found" : `${counts.broken} broken link${counts.broken === 1 ? "" : "s"} found`}
              </h2>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-rose-200">{counts.broken} broken</span>
                <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-amber-200">{counts.unverified} couldn&apos;t check</span>
                {s && <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-emerald-200">{s.ok} working</span>}
              </div>
              {s ? (
                <p className="mt-2 text-sm text-[#b4b8bb]">
                  Read {s.pagesCrawled} page{s.pagesCrawled === 1 ? "" : "s"} on {new URL(s.baseUrl).host} and found {s.linksFound} different link
                  {s.linksFound === 1 ? "" : "s"}: {s.ok} work, {s.broken} {s.broken === 1 ? "is" : "are"} broken and {s.unverified} couldn&apos;t be checked.
                  {s.blockedByRobots ? ` ${s.blockedByRobots} on your site ${s.blockedByRobots === 1 ? "is" : "are"} blocked by robots.txt, so ${s.blockedByRobots === 1 ? "it wasn't" : "they weren't"} tested.` : ""}
                  {s.notChecked ? ` ${s.notChecked} weren't tested (see below).` : ""}
                  {s.checkOtherSites ? "" : " Links to other sites weren't tested."}
                </p>
              ) : (
                <p className="mt-2 text-sm text-[#b4b8bb]">You stopped the check, so this lists only what was found before you stopped.</p>
              )}
              {notes.map((n) => (
                <p key={n} className="mt-2 text-sm text-amber-200">
                  {n}
                </p>
              ))}
              {!unlocked && state.links.length > 0 && (
                <div className="mt-4 border-t border-white/10 pt-4" data-testid="links-teaser-issues">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#878c8f] mb-2">
                    Top {Math.min(3, state.links.length)} issues found
                  </p>
                  <ol className="space-y-1.5 text-sm text-white">
                    {state.links.slice(0, 3).map((l, i) => (
                      <li key={l.url} className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#ff5a73]">{i + 1}.</span>
                        <span className="truncate font-semibold">{l.note} ({l.internal ? "internal link" : "external link"})</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            {(() => {
              const buildPayload = (): GateUnlockPayload => {
                const base = s?.baseUrl || url;
                let host = state.host || "";
                try {
                  host = host || new URL(base.startsWith("http") ? base : `https://${base}`).hostname;
                } catch {
                  // ignore
                }
                const headline = counts.broken === 0
                  ? `No broken links found across ${s?.pagesCrawled ?? state.pages} pages`
                  : `${counts.broken} broken link${counts.broken === 1 ? "" : "s"} found`;
                const issues = state.links.slice(0, 100).map((l) => ({
                  severity: l.state === "broken" ? ("critical" as const) : ("warning" as const),
                  title: `${l.note} — ${l.url}`,
                  found: l.sources[0] ? `Linked from ${l.sources[0].page}${l.sourceCount > 1 ? ` (+${l.sourceCount - 1} more)` : ""}` : l.note,
                  fix: l.internal ? "Fix the link target or add a 301 redirect from the broken path." : "Update or remove the broken external link.",
                }));
                return {
                  checkedUrl: base,
                  checkedDomain: host || undefined,
                  headline,
                  counts: { critical: counts.broken, warning: counts.unverified, passed: s?.ok ?? 0 },
                  topFixes: issues.slice(0, 3),
                  issues,
                  includePdf: true,
                  csv: state.links.length > 0
                    ? {
                        filename: `broken-links-${host || "report"}.csv`,
                        headers: ["State", "Status", "Scope", "Broken URL", "Source Page", "Link Text", "Pages Linking"],
                        rows: state.links.map((l) => [
                          l.state,
                          l.note,
                          l.internal ? "Internal" : "External",
                          l.url,
                          l.sources[0]?.page ?? "",
                          l.sources[0]?.text ?? "",
                          l.sourceCount,
                        ]),
                      }
                    : undefined,
                  sharePayload: {
                    summary: s,
                    counts: { critical: counts.broken, warning: counts.unverified, passed: s?.ok ?? 0 },
                    issues: issues.slice(0, 50),
                  },
                  resultFingerprint: `broken-links:${host}:${counts.broken}:${counts.unverified}:${s?.pagesCrawled ?? 0}`,
                };
              };

              const fullDetails = (
                <div className="space-y-6" data-testid="links-full-result">
                  {state.links.length > 0 && (
                    <div className={panel}>
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                        <div className="flex flex-wrap gap-2" role="group" aria-label="Show links">
                          {(Object.keys(FILTER_LABEL) as Filter[]).map((f) => (
                            <button key={f} type="button" aria-pressed={filter === f} className={segment(filter === f)} onClick={() => setFilter(f)}>
                              {FILTER_LABEL[f]} ({counts[f]})
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          className={ghostBtn}
                          onClick={() => downloadText(`broken-links-${s ? new URL(s.baseUrl).hostname : "report"}.csv`, linksCsv(state.links), "text/csv;charset=utf-8")}
                        >
                          <Download className="w-4 h-4" aria-hidden="true" /> Download CSV
                        </button>
                      </div>
                      {filter === "unverified" && (
                        <p className={hint}>
                          Many sites refuse automated checks or ask them to slow down, so these may work fine in a browser. Open them to be sure.
                        </p>
                      )}
                      {shown.length === 0 ? (
                        <p className="mt-3 text-sm text-[#878c8f]">None.</p>
                      ) : (
                        <ul className="divide-y divide-white/5" data-testid="links-list">
                          {shown.map((l) => (
                            <LinkCard key={l.url} link={l} />
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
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
                      "Full list of broken & unverified links",
                      "Exact source pages & anchor text",
                      "CSV spreadsheet & PDF report emailed to you",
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
