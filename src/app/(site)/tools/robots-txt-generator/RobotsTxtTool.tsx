"use client";

import React, { useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, CheckCircle2, Download, Info, Loader2, Plus, Trash2, XCircle } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { ToolFrame, ghostBtn, hint, input, label, panel, primaryBtn, segment, smallInput } from "@/components/seo-tools/ui";
import {
  AI_CRAWLERS,
  PRESETS,
  TEST_AGENTS,
  buildRobots,
  checkConfig,
  checkRobots,
  originOf,
  pathOf,
  presetById,
  type PresetId,
  type RobotsGroupInput,
  type RobotsNote,
} from "@/lib/seo-tools/robots-builder";
import { explainRobots, parseRobots } from "@/lib/audit/robots";
import { downloadText, postJson } from "@/lib/seo-tools/client";
import { toolUse } from "@/lib/analytics/toolUse";
import { ResultGate, type GateUnlockPayload } from "@/components/tools/ResultGate";
import { useActionGate } from "@/components/tools/ActionGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "robots-txt-generator";
const AI_TOKENS = new Set(AI_CRAWLERS.map((c) => c.token.toLowerCase()));
const KIND_LABEL = { training: "AI training", search: "AI search", user: "Fetch when a user asks" } as const;

type Tab = "generate" | "test";

interface EditorState {
  preset: PresetId | "custom";
  groups: RobotsGroupInput[];
  /** AI crawlers blocked with Disallow: / in their own group. */
  ai: string[];
  sitemaps: string;
}

/** A preset as editor state: a group made only of AI crawlers becomes the checklist. */
function fromPreset(id: PresetId, origin: string): EditorState {
  const config = presetById(id)!.build(origin);
  const ai: string[] = [];
  const groups = config.groups.filter((g) => {
    const allAi = g.agents.length > 0 && g.agents.every((a) => AI_TOKENS.has(a.toLowerCase()));
    if (allAi && g.rules.length === 1 && g.rules[0].type === "disallow" && g.rules[0].path === "/") {
      ai.push(...g.agents);
      return false;
    }
    return true;
  });
  return { preset: id, groups, ai, sitemaps: config.sitemaps.join("\n") };
}

function NoteList({ notes }: { notes: RobotsNote[] }) {
  if (notes.length === 0) return null;
  return (
    <ul className="space-y-2" data-testid="robots-notes">
      {notes.map((n, i) => (
        <li key={i} className="flex gap-2 text-sm text-[#d2d5d7]">
          {n.severity === "error" ? (
            <XCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-400" aria-hidden="true" />
          ) : n.severity === "warning" ? (
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-amber-300" aria-hidden="true" />
          ) : (
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-sky-300" aria-hidden="true" />
          )}
          <span>
            <span className="sr-only">{n.severity === "error" ? "Error: " : n.severity === "warning" ? "Warning: " : "Note: "}</span>
            {n.message}
          </span>
        </li>
      ))}
    </ul>
  );
}

function GroupEditor({ group, index, onChange, onRemove }: { group: RobotsGroupInput; index: number; onChange: (g: RobotsGroupInput) => void; onRemove?: () => void }) {
  const id = `group-${index}`;
  return (
    <fieldset className="rounded-xl border border-white/10 p-4 space-y-4" data-testid="robots-group">
      <legend className="px-1 text-sm font-bold text-white">Group {index + 1}</legend>
      <div>
        <label htmlFor={`${id}-agents`} className={label}>
          User agents <span className="font-normal text-[#878c8f]">(one per line; * means every crawler)</span>
        </label>
        <textarea
          id={`${id}-agents`}
          rows={Math.min(6, Math.max(1, group.agents.length))}
          value={group.agents.join("\n")}
          onChange={(e) => onChange({ ...group, agents: e.target.value.split("\n") })}
          spellCheck={false}
          className={`${smallInput} py-2 font-mono`}
        />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold text-white">Rules</p>
        {group.rules.length === 0 && <p className="text-xs text-[#878c8f]">No rules: these crawlers may visit every page.</p>}
        {group.rules.map((rule, r) => (
          <div key={r} className="flex gap-2 items-center">
            <label className="sr-only" htmlFor={`${id}-type-${r}`}>
              Rule {r + 1} type
            </label>
            <select
              id={`${id}-type-${r}`}
              value={rule.type}
              onChange={(e) => onChange({ ...group, rules: group.rules.map((x, j) => (j === r ? { ...x, type: e.target.value as "allow" | "disallow" } : x)) })}
              className="min-h-11 rounded-lg bg-black/40 border border-white/15 px-2 text-white text-sm"
            >
              <option value="disallow">Disallow</option>
              <option value="allow">Allow</option>
            </select>
            <label className="sr-only" htmlFor={`${id}-path-${r}`}>
              Rule {r + 1} path
            </label>
            <input
              id={`${id}-path-${r}`}
              value={rule.path}
              onChange={(e) => onChange({ ...group, rules: group.rules.map((x, j) => (j === r ? { ...x, path: e.target.value } : x)) })}
              placeholder="/private/"
              spellCheck={false}
              autoCapitalize="none"
              className={`${smallInput} font-mono`}
            />
            <button
              type="button"
              aria-label={`Remove rule ${r + 1}`}
              onClick={() => onChange({ ...group, rules: group.rules.filter((_, j) => j !== r) })}
              className="shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-lg border border-white/10 text-[#b4b8bb] hover:text-white hover:border-white/30"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ))}
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className={ghostBtn} onClick={() => onChange({ ...group, rules: [...group.rules, { type: "disallow", path: "" }] })}>
            <Plus className="w-4 h-4" aria-hidden="true" /> Add rule
          </button>
          {onRemove && (
            <button type="button" className={ghostBtn} onClick={onRemove}>
              <Trash2 className="w-4 h-4" aria-hidden="true" /> Remove group
            </button>
          )}
        </div>
      </div>
      <div className="max-w-xs">
        <label htmlFor={`${id}-delay`} className={label}>
          Crawl-delay <span className="font-normal text-[#878c8f]">(seconds, optional)</span>
        </label>
        <input
          id={`${id}-delay`}
          type="number"
          min={0}
          max={60}
          inputMode="numeric"
          value={group.crawlDelay ?? ""}
          onChange={(e) => onChange({ ...group, crawlDelay: e.target.value === "" ? null : Number(e.target.value) })}
          className={smallInput}
        />
        <p className={hint}>Bing follows it; Google ignores it.</p>
      </div>
    </fieldset>
  );
}

function Generator({ onTest, gate }: { onTest: (text: string) => void; gate?: ToolGateClientConfig }) {
  const [site, setSite] = useState("");
  const [state, setState] = useState<EditorState>(() => fromPreset("allow-all", ""));
  const [copied, setCopied] = useState(false);
  const actionGate = useActionGate(gate);
  const origin = originOf(site);

  const config = useMemo(
    () => ({
      groups: [
        ...state.groups,
        ...(state.ai.length ? [{ agents: state.ai, rules: [{ type: "disallow" as const, path: "/" }], comment: "AI crawlers" }] : []),
      ],
      sitemaps: state.sitemaps.split("\n"),
    }),
    [state],
  );
  const text = useMemo(() => buildRobots(config), [config]);
  const notes = useMemo(() => {
    const seen = new Set<string>();
    return [...checkConfig(config), ...checkRobots(text).filter((n) => n.severity !== "info")].filter((n) => {
      // The same problem can be found in the form and in the text.
      const key = n.message.replace(/^Line \d+: /, "").slice(0, 40);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [config, text]);

  const edit = (next: Partial<EditorState>) => setState((s) => ({ ...s, ...next, preset: "custom" }));
  const applyPreset = (id: PresetId) => setState(fromPreset(id, origin));
  const used = (how: string) => toolUse(TOOL, `${state.preset}:${how}`);

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className={`${panel} lg:col-start-1 lg:row-start-1`}>
        <label htmlFor="robots-site" className={label}>
          Your website <span className="font-normal text-[#878c8f]">(for the Sitemap line)</span>
        </label>
        <input
          id="robots-site"
          type="text"
          inputMode="url"
          autoCapitalize="none"
          spellCheck={false}
          value={site}
          onChange={(e) => setSite(e.target.value)}
          onBlur={() => {
            // Fill the sitemap address once the site is known, unless it was typed by hand.
            const o = originOf(site);
            if (o && state.preset !== "custom") setState(fromPreset(state.preset as PresetId, o));
          }}
          placeholder="example.com"
          className={input}
        />

        <p className="mt-5 text-sm font-semibold text-white" id="preset-label">
          Start from a preset
        </p>
        <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="preset-label">
          {PRESETS.map((p) => (
            <button key={p.id} type="button" aria-pressed={state.preset === p.id} className={segment(state.preset === p.id)} onClick={() => applyPreset(p.id)}>
              {p.label}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-[#b4b8bb]" aria-live="polite">
          {state.preset === "custom" ? "Custom rules." : presetById(state.preset)!.description}
        </p>
        {state.preset === "shopify" && (
          <p className={hint}>
            Shopify writes robots.txt for you. To change it, edit the robots.txt.liquid template in your theme; this preset shows the main default rules.
          </p>
        )}
      </div>

      {/* Phones: right after the presets. Wide screens: a sticky column beside the form. */}
      <div className="space-y-4 self-start lg:col-start-2 lg:row-start-1 lg:row-span-4 lg:sticky lg:top-24">
        <div className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h2 className="text-lg font-bold text-white">Your robots.txt</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={ghostBtn}
                onClick={() =>
                  actionGate.runGated(
                    () => {
                      navigator.clipboard.writeText(text);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                      used("copy");
                    },
                    () => ({
                      summaryNote: `Here is your generated robots.txt file${origin ? ` for ${origin}` : ""}.`,
                      resultText: text,
                      attachments: [{ filename: "robots.txt", contentType: "text/plain; charset=utf-8", text }],
                      resultFingerprint: `robots-gen:${text.length}:${text.slice(0, 80)}`,
                    }),
                    ["Copy or download robots.txt", "Email copy with robots.txt attached"]
                  )
                }
              >
                {copied ? <CheckCircle2 className="w-4 h-4 text-emerald-400" aria-hidden="true" /> : null}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                type="button"
                className={ghostBtn}
                onClick={() =>
                  actionGate.runGated(
                    () => {
                      downloadText("robots.txt", text, "text/plain;charset=utf-8");
                      used("download");
                    },
                    () => ({
                      summaryNote: `Here is your generated robots.txt file${origin ? ` for ${origin}` : ""}.`,
                      resultText: text,
                      attachments: [{ filename: "robots.txt", contentType: "text/plain; charset=utf-8", text }],
                      resultFingerprint: `robots-gen:${text.length}:${text.slice(0, 80)}`,
                    }),
                    ["Download robots.txt", "Email copy with robots.txt attached"]
                  )
                }
              >
                <Download className="w-4 h-4" aria-hidden="true" /> Download
              </button>
            </div>
          </div>
          {actionGate.modal}
          <pre data-testid="robots-output" className="max-h-[28rem] overflow-auto rounded-xl bg-black/50 border border-white/10 p-4 text-sm text-emerald-200 font-mono whitespace-pre-wrap break-all">
            {text}
          </pre>
          <button type="button" className={`${ghostBtn} mt-3`} onClick={() => onTest(text)}>
            Test this file <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <p className={hint}>Upload it to the root of your site, so it opens at {origin || "https://example.com"}/robots.txt.</p>
        </div>
        {notes.length > 0 && (
          <div className={panel}>
            <h3 className="text-sm font-bold text-white mb-3">Check before you upload</h3>
            <NoteList notes={notes} />
          </div>
        )}
      </div>

      <div className={`${panel} space-y-4 lg:col-start-1 lg:row-start-2`}>
        <h2 className="text-lg font-bold text-white">Rules</h2>
        {state.groups.map((g, i) => (
          <GroupEditor
            key={i}
            index={i}
            group={g}
            onChange={(next) => edit({ groups: state.groups.map((x, j) => (j === i ? next : x)) })}
            onRemove={state.groups.length > 1 ? () => edit({ groups: state.groups.filter((_, j) => j !== i) }) : undefined}
          />
        ))}
        <button type="button" className={ghostBtn} onClick={() => edit({ groups: [...state.groups, { agents: [""], rules: [{ type: "disallow", path: "" }] }] })}>
          <Plus className="w-4 h-4" aria-hidden="true" /> Add a group for another crawler
        </button>
      </div>

      <section aria-labelledby="ai-crawlers" className={`${panel} space-y-4 lg:col-start-1 lg:row-start-3`}>
        <div>
          <h2 id="ai-crawlers" className="text-lg font-bold text-white">
            AI crawlers to block
          </h2>
          <p className="text-sm text-[#b4b8bb]">Ticked crawlers get Disallow: / in their own group. Names and notes come from each company&apos;s documentation.</p>
        </div>
        {(["training", "search", "user"] as const).map((kind) => (
          <div key={kind}>
            <p className="text-xs font-bold uppercase tracking-wide text-[#878c8f] mb-2">{KIND_LABEL[kind]}</p>
            <ul className="space-y-2">
              {AI_CRAWLERS.filter((c) => c.kind === kind).map((c) => {
                const on = state.ai.some((a) => a.toLowerCase() === c.token.toLowerCase());
                return (
                  <li key={c.token} className="flex gap-3 items-start">
                    <input
                      id={`ai-${c.token}`}
                      type="checkbox"
                      checked={on}
                      onChange={() => edit({ ai: on ? state.ai.filter((a) => a.toLowerCase() !== c.token.toLowerCase()) : [...state.ai, c.token] })}
                      className="mt-1 w-5 h-5 accent-[#e40a2d] shrink-0"
                    />
                    <label htmlFor={`ai-${c.token}`} className="text-sm text-[#d2d5d7] leading-relaxed">
                      <span className="font-mono font-semibold text-white">{c.token}</span> <span className="text-[#878c8f]">({c.company})</span>. {c.note}{" "}
                      <a href={c.source} target="_blank" rel="noopener noreferrer" className="underline text-[#b4b8bb] hover:text-white">
                        Source
                      </a>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </section>

      <div className={`${panel} lg:col-start-1 lg:row-start-4`}>
        <label htmlFor="robots-sitemaps" className={label}>
          Sitemaps <span className="font-normal text-[#878c8f]">(full addresses, one per line)</span>
        </label>
        <textarea
          id="robots-sitemaps"
          rows={2}
          value={state.sitemaps}
          onChange={(e) => edit({ sitemaps: e.target.value })}
          placeholder="https://example.com/sitemap.xml"
          spellCheck={false}
          className={`${smallInput} py-2 font-mono`}
        />
      </div>
    </div>
  );
}

interface FetchInfo {
  url: string;
  status: number;
  html: boolean;
  truncated: boolean;
}

function Tester({ initial, gate }: { initial: string; gate?: ToolGateClientConfig }) {
  const [source, setSource] = useState<"fetch" | "paste">(initial ? "paste" : "fetch");
  const [site, setSite] = useState("");
  const [text, setText] = useState(initial);
  const [fetching, setFetching] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [fetched, setFetched] = useState<FetchInfo | null>(null);
  const [path, setPath] = useState("/");
  const [agent, setAgent] = useState("Googlebot");
  const [custom, setCustom] = useState("");
  const [tested, setTested] = useState(false);
  const [unlocked, setUnlocked] = useState(!gate || gate.mode !== "required");
  const resultRef = useRef<HTMLDivElement>(null);

  const robots = useMemo(() => parseRobots(text), [text]);
  const notes = useMemo(() => checkRobots(text), [text]);
  const token = agent === "other" ? custom.trim() || "*" : agent;
  const testPath = pathOf(path);
  const decision = explainRobots(robots, token, testPath);

  const fetchRobots = async () => {
    setFetching(true);
    setFetchError(null);
    const res = await postJson<FetchInfo & { body: string }>("/api/tools/robots-txt", { url: site });
    setFetching(false);
    if (!res.ok) {
      setFetchError(res.error);
      setFetched(null);
      return;
    }
    setFetched(res.data);
    setText(res.data.body);
    // A full address typed as the site also becomes the address to test.
    try {
      const typed = new URL(/^[a-z]+:\/\//i.test(site.trim()) ? site.trim() : `https://${site.trim()}`);
      if (typed.pathname !== "/" || typed.search) setPath(`${typed.pathname}${typed.search}`);
    } catch {
      // keep the path
    }
  };

  const fetchedNote = (() => {
    if (!fetched) return null;
    if (fetched.status === 200 && fetched.html) return "The site answered with a web page instead of a robots.txt file. Crawlers treat that as no rules, so every page is allowed.";
    if (fetched.status === 200) return `Found ${fetched.url}${fetched.truncated ? " (cut at 512 KB)" : ""}.`;
    if (fetched.status >= 400 && fetched.status < 500) return `No robots.txt (status ${fetched.status}). Google treats a missing file as "allow everything".`;
    if (fetched.status >= 500) return `The server answered with an error (${fetched.status}). Google pauses crawling while robots.txt returns server errors.`;
    return `The server answered with status ${fetched.status}.`;
  })();

  return (
    <div className="space-y-6">
      <div className={panel}>
        <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Where the robots.txt comes from">
          <button type="button" aria-pressed={source === "fetch"} className={segment(source === "fetch")} onClick={() => setSource("fetch")}>
            Fetch from a site
          </button>
          <button type="button" aria-pressed={source === "paste"} className={segment(source === "paste")} onClick={() => setSource("paste")}>
            Paste a file
          </button>
        </div>
        {source === "fetch" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchRobots();
            }}
          >
            <label htmlFor="robots-fetch" className={label}>
              Website
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                id="robots-fetch"
                type="text"
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={site}
                onChange={(e) => setSite(e.target.value)}
                placeholder="example.com"
                className={`${input} flex-1`}
              />
              <button type="submit" disabled={fetching} className={primaryBtn}>
                {fetching ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                Fetch robots.txt
              </button>
            </div>
            <div aria-live="polite">
              {fetchError && (
                <p role="alert" className="mt-3 text-sm text-red-300">
                  {fetchError}
                </p>
              )}
              {fetchedNote && <p className="mt-3 text-sm text-[#d2d5d7]" data-testid="robots-fetched">{fetchedNote}</p>}
            </div>
          </form>
        )}
        <div className={source === "fetch" ? "mt-5" : ""}>
          <label htmlFor="robots-text" className={label}>
            robots.txt {source === "fetch" && <span className="font-normal text-[#878c8f]">(you can edit it to try changes)</span>}
          </label>
          <textarea
            id="robots-text"
            rows={10}
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            placeholder={"User-agent: *\nDisallow: /private/"}
            className={`${smallInput} py-3 font-mono`}
          />
        </div>
      </div>

      <form
        className={panel}
        onSubmit={(e) => {
          e.preventDefault();
          setTested(true);
          toolUse(TOOL, `tester:${source}`);
          requestAnimationFrame(() => resultRef.current?.focus());
        }}
      >
        <div className="grid sm:grid-cols-[1fr_16rem] gap-4">
          <div>
            <label htmlFor="robots-path" className={label}>
              Address or path to test
            </label>
            <input
              id="robots-path"
              type="text"
              autoCapitalize="none"
              spellCheck={false}
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="/blog/my-post or https://example.com/blog/my-post"
              className={`${input} font-mono`}
            />
          </div>
          <div>
            <label htmlFor="robots-agent" className={label}>
              Crawler
            </label>
            <select id="robots-agent" value={agent} onChange={(e) => setAgent(e.target.value)} className={`${input} px-3`}>
              {TEST_AGENTS.map((a) => (
                <option key={a.token} value={a.token}>
                  {a.label}
                </option>
              ))}
              <option value="other">Other…</option>
            </select>
          </div>
        </div>
        {agent === "other" && (
          <div className="mt-4 max-w-sm">
            <label htmlFor="robots-custom" className={label}>
              User-agent name
            </label>
            <input id="robots-custom" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="AhrefsBot" spellCheck={false} className={smallInput} />
          </div>
        )}
        <button type="submit" className={`${primaryBtn} mt-4`}>
          Test <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      {tested && (() => {
        const shouldGate = source === "fetch" && Boolean(fetched) && Boolean(gate) && gate!.mode !== "off";
        const errorNotes = notes.filter((n) => n.severity === "error");
        const warnNotes = notes.filter((n) => n.severity === "warning");
        const topIssues = [...errorNotes, ...warnNotes].slice(0, 3);
        const buildPayload = (): GateUnlockPayload => {
          const targetUrl = fetched?.url || site;
          let host = "";
          try {
            host = new URL(targetUrl.startsWith("http") ? targetUrl : `https://${targetUrl}`).hostname;
          } catch {
            // ignore
          }
          const issues = [...errorNotes, ...warnNotes].map((n) => ({
            severity: n.severity === "error" ? ("critical" as const) : ("warning" as const),
            title: n.message,
          }));
          return {
            checkedUrl: targetUrl,
            checkedDomain: host || undefined,
            headline: `${token}: ${decision.allowed ? "Allowed" : "Blocked"} on ${testPath} (${errorNotes.length} errors, ${warnNotes.length} warnings)`,
            counts: {
              critical: errorNotes.length,
              warning: warnNotes.length,
              passed: decision.allowed ? 1 : 0,
            },
            topFixes: issues.slice(0, 3),
            issues,
            includePdf: true,
            sharePayload: {
              url: targetUrl,
              path: testPath,
              crawler: token,
              allowed: decision.allowed,
              counts: { critical: errorNotes.length, warning: warnNotes.length, passed: decision.allowed ? 1 : 0 },
              issues,
            },
            resultFingerprint: `robots-test:${targetUrl}:${token}:${testPath}:${decision.allowed}`,
          };
        };

        const fullTesterDetails = (
          <div className="space-y-6" data-testid="robots-full-result">
            <div className={panel}>
              <h2 className="text-lg font-bold text-white mb-3">Every common crawler, same path</h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[#878c8f]">
                      <th scope="col" className="py-2 pr-4 font-semibold">
                        Crawler
                      </th>
                      <th scope="col" className="py-2 pr-4 font-semibold">
                        Result
                      </th>
                      <th scope="col" className="py-2 font-semibold">
                        Rule
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {TEST_AGENTS.map((a) => {
                      const d = explainRobots(robots, a.token, testPath);
                      return (
                        <tr key={a.token}>
                          <th scope="row" className="py-2 pr-4 font-mono font-normal text-white text-left">
                            {a.token}
                          </th>
                          <td className={`py-2 pr-4 font-semibold ${d.allowed ? "text-emerald-300" : "text-red-300"}`}>{d.allowed ? "Allowed" : "Blocked"}</td>
                          <td className="py-2 font-mono text-[#b4b8bb] break-all">{d.rule ? `${d.rule.allow ? "Allow" : "Disallow"}: ${d.rule.path}` : "none"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {text.trim() && notes.length > 0 && (
              <div className={panel}>
                <h2 className="text-lg font-bold text-white mb-3">Problems in this file</h2>
                <NoteList notes={notes} />
              </div>
            )}
          </div>
        );

        return (
          <div ref={resultRef} tabIndex={-1} className="space-y-6 outline-none" aria-live="polite" data-testid="robots-result">
            <div className={`${panel} ${decision.allowed ? "border-emerald-500/40" : "border-red-500/50"}`}>
              <p className="flex items-center gap-2 text-2xl font-bold text-white">
                {decision.allowed ? <CheckCircle2 className="w-7 h-7 text-emerald-400" aria-hidden="true" /> : <XCircle className="w-7 h-7 text-red-400" aria-hidden="true" />}
                {decision.allowed ? "Allowed" : "Blocked"}
              </p>
              <p className="mt-2 text-sm text-[#d2d5d7]">
                <span className="font-mono text-white">{token}</span> {decision.allowed ? "may crawl" : "may not crawl"} <span className="font-mono text-white break-all">{testPath}</span>.
              </p>
              <p className="mt-1 text-sm text-[#b4b8bb]">
                {decision.agent === null
                  ? "No group applies to this crawler, so everything is allowed."
                  : decision.rule
                    ? `Rule "${decision.rule.allow ? "Allow" : "Disallow"}: ${decision.rule.path}"${decision.rule.line ? ` on line ${decision.rule.line}` : ""}, in the group for User-agent: ${decision.agent}.`
                    : `The group for User-agent: ${decision.agent} has no rule matching this path, so it's allowed.`}
              </p>
              {shouldGate && (
                <div className="mt-3 flex flex-wrap gap-2 text-xs font-semibold">
                  <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-rose-200">{errorNotes.length} error{errorNotes.length === 1 ? "" : "s"}</span>
                  <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-amber-200">{warnNotes.length} warning{warnNotes.length === 1 ? "" : "s"}</span>
                </div>
              )}
              {shouldGate && !unlocked && topIssues.length > 0 && (
                <div className="mt-4 border-t border-white/10 pt-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#878c8f] mb-2">
                    Top {topIssues.length} file issues
                  </p>
                  <ol className="space-y-1.5 text-sm text-white">
                    {topIssues.map((n, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="text-xs font-bold text-[#ff5a73]">{i + 1}.</span>
                        <span className="font-semibold">{n.message}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            {shouldGate ? (
              <ResultGate
                tool={TOOL}
                mode={gate!.mode}
                heading={gate!.heading}
                buttonText={gate!.buttonText}
                lockedSectionHeadings={[
                  "Every common crawler result table",
                  "Full robots.txt rule & syntax audit",
                  "PDF report emailed to you",
                ]}
                getPayload={buildPayload}
                onUnlocked={() => setUnlocked(true)}
              >
                {fullTesterDetails}
              </ResultGate>
            ) : (
              fullTesterDetails
            )}
          </div>
        );
      })()}

      {!tested && text.trim() && notes.length > 0 && source === "paste" && (
        <div className={panel}>
          <h2 className="text-lg font-bold text-white mb-3">Problems in this file</h2>
          <NoteList notes={notes} />
        </div>
      )}
    </div>
  );
}

export default function RobotsTxtTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [tab, setTab] = useState<Tab>("generate");
  const [testText, setTestText] = useState("");
  const [testKey, setTestKey] = useState(0);
  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <div role="tablist" aria-label="robots.txt tool" className="flex gap-2 mb-6">
        {(
          [
            ["generate", "Generate"],
            ["test", "Test"],
          ] as const
        ).map(([id, text]) => (
          <button
            key={id}
            id={`tab-${id}`}
            role="tab"
            type="button"
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            className={segment(tab === id)}
            onClick={() => setTab(id)}
          >
            {text}
          </button>
        ))}
      </div>
      <div id="panel-generate" role="tabpanel" aria-labelledby="tab-generate" hidden={tab !== "generate"}>
        <Generator
          gate={gate}
          onTest={(text) => {
            setTestText(text);
            setTestKey((k) => k + 1);
            setTab("test");
          }}
        />
      </div>
      <div id="panel-test" role="tabpanel" aria-labelledby="tab-test" hidden={tab !== "test"}>
        <Tester key={testKey} initial={testText} gate={gate} />
      </div>
    </ToolFrame>
  );
}
