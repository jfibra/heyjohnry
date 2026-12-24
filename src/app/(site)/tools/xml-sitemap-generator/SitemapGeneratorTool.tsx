"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, Loader2, Square } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { ToolFrame, CopyButton, ghostBtn, hint, input, label, panel, primaryBtn, segment } from "@/components/seo-tools/ui";
import { buildSitemapXml } from "@/lib/seo-tools/sitemap-xml";
import { downloadText, streamNdjson } from "@/lib/seo-tools/client";
import type { CrawledPage, CrawlSummary } from "@/lib/seo-tools/crawl";
import { toolUse } from "@/lib/analytics/toolUse";
import { ResultGate, type GateUnlockPayload } from "@/components/tools/ResultGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "xml-sitemap-generator";

type Filter = "included" | "excluded" | "failed";

interface RunState {
  status: "idle" | "running" | "done" | "error";
  baseUrl?: string;
  robotsTxt?: CrawlSummary["robotsTxt"];
  pages: CrawledPage[];
  summary?: CrawlSummary;
  error?: string;
}

const STOPPED: Record<CrawlSummary["stopped"], string | null> = {
  finished: null,
  "page-limit": "The crawl stopped at 500 addresses, so a larger site has pages this sitemap doesn't list.",
  "time-limit": "The crawl stopped after 4½ minutes, so some pages may be missing. A slow server makes each page take longer.",
  cancelled: "You stopped the crawl, so the sitemap lists only the pages found so far.",
  "site-busy": "The site answered 429 or 503, which asks crawlers to slow down, so the crawl stopped there. The sitemap lists only the pages found so far; try again later.",
};

const FILTER_LABEL: Record<Filter, string> = { included: "In the sitemap", excluded: "Left out", failed: "Errors" };

export default function SitemapGeneratorTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [url, setUrl] = useState("");
  const [skipQuery, setSkipQuery] = useState(true);
  const [lastmod, setLastmod] = useState(false);
  const [filter, setFilter] = useState<Filter>("included");
  const [state, setState] = useState<RunState>({ status: "idle", pages: [] });
  const [unlocked, setUnlocked] = useState(!gate || gate.mode !== "required");
  const abortRef = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  const start = async () => {
    abortRef.current?.abort();
    const abort = new AbortController();
    abortRef.current = abort;
    setState({ status: "running", pages: [] });
    setFilter("included");
    toolUse(TOOL, skipQuery ? "skip-parameters" : "include-parameters");
    const pages: CrawledPage[] = [];
    let flushAt = 0;
    try {
      await streamNdjson(
        "/api/tools/sitemap",
        { url, skipQuery },
        (e) => {
          if (e.type === "start") setState((s) => ({ ...s, baseUrl: String(e.baseUrl), robotsTxt: e.robotsTxt as CrawlSummary["robotsTxt"] }));
          else if (e.type === "page") {
            pages.push(e.page as CrawledPage);
            // Redraw a few times a second, not once per page.
            if (performance.now() - flushAt > 250) {
              flushAt = performance.now();
              setState((s) => ({ ...s, pages: [...pages] }));
            }
          } else if (e.type === "summary") setState((s) => ({ ...s, status: "done", pages: [...pages], summary: e.summary as CrawlSummary }));
          else if (e.type === "error") setState((s) => ({ ...s, status: "error", pages: [...pages], error: String(e.error) }));
        },
        abort.signal,
      );
    } catch {
      if (abort.signal.aborted) {
        setState((s) => ({
          ...s,
          status: "done",
          pages: [...pages],
          summary: {
            startUrl: url,
            baseUrl: s.baseUrl ?? url,
            checked: pages.length,
            included: pages.filter((p) => p.verdict === "included").length,
            stopped: "cancelled",
            robotsTxt: s.robotsTxt ?? "missing",
            skippedQuery: 0,
            otherHosts: 0,
          },
        }));
      } else {
        setState((s) => (s.status === "done" ? s : { ...s, status: "error", error: "The connection dropped. Please try again." }));
      }
    }
    requestAnimationFrame(() => resultRef.current?.focus());
  };

  const included = state.pages.filter((p) => p.verdict === "included");
  const counts = {
    included: included.length,
    excluded: state.pages.filter((p) => p.verdict === "excluded").length,
    failed: state.pages.filter((p) => p.verdict === "failed").length,
  };
  const hasLastmod = included.some((p) => p.lastModified);
  const xml = useMemo(() => {
    const pages = state.pages.filter((p) => p.verdict === "included");
    return buildSitemapXml(
      pages.map((p) => ({ url: p.url, lastmod: p.lastModified })),
      { lastmod: lastmod && pages.some((p) => p.lastModified) },
    );
  }, [state.pages, lastmod]);
  const shown = state.pages.filter((p) => p.verdict === filter);
  const origin = state.baseUrl ? new URL(state.baseUrl).origin : "https://example.com";

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <form
        className={panel}
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
        data-testid="sitemap-form"
      >
        <label htmlFor="sitemap-url" className={label}>
          Website to crawl
        </label>
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            id="sitemap-url"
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
            aria-describedby="sitemap-hint"
          />
          {state.status === "running" ? (
            <button type="button" className={primaryBtn} onClick={() => abortRef.current?.abort()}>
              <Square className="w-4 h-4" aria-hidden="true" /> Stop
            </button>
          ) : (
            <button type="submit" className={primaryBtn}>
              <ArrowRight className="w-4 h-4" aria-hidden="true" /> Generate sitemap
            </button>
          )}
        </div>
        <label className="mt-4 flex items-start gap-3 text-sm text-[#d2d5d7]">
          <input type="checkbox" checked={skipQuery} onChange={(e) => setSkipQuery(e.target.checked)} className="mt-0.5 w-5 h-5 accent-[#e40a2d] shrink-0" />
          <span>Skip addresses with ?parameters (sorting, filters, tracking). Usually the same pages under another address.</span>
        </label>
        <p id="sitemap-hint" className={hint}>
          Crawls up to 500 pages on the same domain, following links from the address you enter, at most 2 pages a second so your server isn&apos;t strained. Free crawl preview; enter your email to download sitemap.xml and receive a copy. Up to 5 crawls an hour.
        </p>
      </form>

      <div ref={resultRef} tabIndex={-1} className="mt-8 outline-none space-y-6">
        {state.status === "running" && (
          <div className={panel} aria-live="polite" data-testid="sitemap-progress">
            <p className="flex items-center gap-2 text-white font-semibold">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              {state.baseUrl ? `Crawling ${new URL(state.baseUrl).host}…` : "Opening the site…"}
            </p>
            <p className="mt-2 text-sm text-[#b4b8bb]">
              {state.pages.length} checked, {counts.included} for the sitemap
              {state.robotsTxt === "found" ? ". Following robots.txt." : "."}
            </p>
            {state.pages.length > 0 && <p className="mt-1 text-xs font-mono text-[#878c8f] truncate">{state.pages[state.pages.length - 1].url}</p>}
          </div>
        )}

        {state.status === "error" && (
          <div role="alert" className={`${panel} border-red-500/40 text-red-200`}>
            {state.error}
          </div>
        )}

        {state.status === "done" && state.summary && (() => {
          const host = new URL(state.summary.baseUrl).host;
          const problemPages = state.pages.filter((p) => p.verdict === "failed" || p.verdict === "excluded");
          const topIssues = problemPages.slice(0, 3);
          const buildPayload = (): GateUnlockPayload => {
            const issues = problemPages.slice(0, 80).map((p) => ({
              severity: p.verdict === "failed" ? ("critical" as const) : ("warning" as const),
              title: `${p.reason || (p.status ? `HTTP ${p.status}` : p.verdict)} — ${p.url}`,
              found: p.reason || `Status ${p.status ?? "unknown"}`,
            }));
            return {
              checkedUrl: state.summary!.baseUrl,
              checkedDomain: host,
              headline: `${counts.included} page${counts.included === 1 ? "" : "s"} found for sitemap.xml`,
              counts: { critical: counts.failed, warning: counts.excluded, passed: counts.included },
              topFixes: issues.slice(0, 3),
              issues,
              passedSummary: [`${counts.included} indexable pages included in sitemap.xml`],
              includePdf: true,
              csv: {
                filename: `sitemap-urls-${host}.csv`,
                headers: ["URL", "Verdict", "Status", "Reason"],
                rows: state.pages.map((p) => [p.url, p.verdict, p.status ?? "", p.reason ?? ""]),
              },
              attachments: counts.included > 0
                ? [{ filename: "sitemap.xml", contentType: "application/xml; charset=utf-8", text: xml }]
                : undefined,
              sharePayload: {
                baseUrl: state.summary!.baseUrl,
                counts: { critical: counts.failed, warning: counts.excluded, passed: counts.included },
                issues: issues.slice(0, 50),
              },
              resultFingerprint: `sitemap:${host}:${counts.included}:${counts.excluded}:${counts.failed}`,
            };
          };

          const fullOutput = (
            <div className="space-y-6" data-testid="sitemap-full-result">
              {counts.included > 0 && (
                <div className={panel}>
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <h2 className="text-lg font-bold text-white">sitemap.xml</h2>
                    <div className="flex flex-wrap gap-2">
                      <CopyButton text={xml} />
                      <button type="button" className={ghostBtn} onClick={() => downloadText("sitemap.xml", xml, "application/xml;charset=utf-8")}>
                        <Download className="w-4 h-4" aria-hidden="true" /> Download sitemap.xml
                      </button>
                    </div>
                  </div>
                  {hasLastmod && (
                    <label className="mb-3 flex items-start gap-3 text-sm text-[#d2d5d7]">
                      <input type="checkbox" checked={lastmod} onChange={(e) => setLastmod(e.target.checked)} className="mt-0.5 w-5 h-5 accent-[#e40a2d] shrink-0" />
                      <span>Add lastmod dates from the server&apos;s Last-Modified header. Only tick this if the dates change when a page&apos;s content changes.</span>
                    </label>
                  )}
                  <pre data-testid="sitemap-xml" className="max-h-80 overflow-auto rounded-xl bg-black/50 border border-white/10 p-4 text-xs text-emerald-200 font-mono whitespace-pre">
                    {xml}
                  </pre>
                  <p className={hint}>
                    Upload it so it opens at {origin}/sitemap.xml, add a Sitemap line to your robots.txt (the{" "}
                    <Link href="/tools/robots-txt-generator" className="underline hover:text-white">
                      robots.txt generator
                    </Link>{" "}
                    does it for you), then submit it in Google Search Console.
                  </p>
                </div>
              )}

              {state.pages.length > 0 && (
                <div className={panel}>
                  <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Show pages">
                    {(Object.keys(FILTER_LABEL) as Filter[]).map((f) => (
                      <button key={f} type="button" aria-pressed={filter === f} className={segment(filter === f)} onClick={() => setFilter(f)}>
                        {FILTER_LABEL[f]} ({counts[f]})
                      </button>
                    ))}
                  </div>
                  {shown.length === 0 ? (
                    <p className="text-sm text-[#878c8f]">None.</p>
                  ) : (
                    <ul className="max-h-[32rem] overflow-auto divide-y divide-white/5 text-sm" data-testid="sitemap-pages">
                      {shown.map((p) => (
                        <li key={p.url} className="py-2 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
                          <span className="font-mono text-white break-all flex-1">{p.url}</span>
                          <span className="text-xs text-[#878c8f] sm:text-right sm:max-w-[45%] break-words">{p.reason ?? (p.status ? `Status ${p.status}` : "")}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          );

          return (
            <>
              <div className={panel} data-testid="sitemap-summary">
                <h2 className="text-xl font-bold text-white">
                  {counts.included} page{counts.included === 1 ? "" : "s"} found for your sitemap
                </h2>
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-emerald-200">{counts.included} included</span>
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-amber-200">{counts.excluded} left out</span>
                  <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-rose-200">{counts.failed} errors</span>
                </div>
                <p className="mt-2 text-sm text-[#b4b8bb]">
                  Checked {state.summary.checked} address{state.summary.checked === 1 ? "" : "es"} on {host}: {counts.included} included, {counts.excluded} left out
                  {counts.failed ? `, ${counts.failed} with errors` : ""}.{" "}
                  {state.summary.robotsTxt === "found" ? "Pages blocked by robots.txt were skipped." : state.summary.robotsTxt === "missing" ? "The site has no robots.txt." : "robots.txt couldn't be read."}
                  {state.summary.skippedQuery ? ` ${state.summary.skippedQuery} links with ?parameters were skipped.` : ""}
                </p>
                {STOPPED[state.summary.stopped] && <p className="mt-2 text-sm text-amber-200">{STOPPED[state.summary.stopped]}</p>}
                {!unlocked && topIssues.length > 0 && (
                  <div className="mt-4 border-t border-white/10 pt-4" data-testid="sitemap-teaser-issues">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#878c8f] mb-2">
                      Top {topIssues.length} crawl exclusions &amp; errors
                    </p>
                    <ol className="space-y-1.5 text-sm text-white">
                      {topIssues.map((p, i) => (
                        <li key={p.url} className="flex items-center gap-2">
                          <span className="text-xs font-bold text-[#ff5a73]">{i + 1}.</span>
                          <span className="font-semibold">{p.reason || (p.status ? `HTTP ${p.status}` : p.verdict)}</span>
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
                    "Ready-to-upload sitemap.xml (copy & download)",
                    `Full URL list (${state.pages.length} addresses checked)`,
                    "sitemap.xml + CSV + PDF emailed to you",
                  ]}
                  getPayload={buildPayload}
                  onUnlocked={() => setUnlocked(true)}
                >
                  {fullOutput}
                </ResultGate>
              ) : (
                fullOutput
              )}
            </>
          );
        })()}
      </div>
    </ToolFrame>
  );
}
