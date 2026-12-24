"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { ToolChromeProps } from "../ToolChrome";
import { CopyButton, ToolFrame, ghostBtn, hint, label, panel, segment, textarea } from "@/components/seo-tools/ui";
import { FLAGS, MAX_MATCHES, compile, normalizeFlags, segments, type RunResult } from "@/lib/tools/regex/run";
import { FLAG_INFO, countText, explainRegex, type ExplainKind } from "@/lib/tools/regex/explain";
import { REGEX_EXAMPLES } from "@/lib/tools/regex/examples";
import { createRegexRunner, type RegexRunner } from "@/lib/tools/regex/client";
import { toolUse } from "@/lib/analytics/toolUse";
import { OptionalEmailResult } from "@/components/tools/OptionalEmailResult";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "regex-tester";
const START = REGEX_EXAMPLES.find((e) => e.id === "date") ?? REGEX_EXAMPLES[0];
const LIST_LIMIT = 50;
const MARKS = ["bg-[#e40a2d]/40", "bg-[#5fd3c6]/30"];
const TOKEN_COLOR: Record<ExplainKind, string> = {
  text: "text-[#e6e8e9]",
  class: "text-[#82aaff]",
  set: "text-[#82aaff]",
  any: "text-[#82aaff]",
  anchor: "text-[#ffcb6b]",
  group: "text-[#c792ea]",
  look: "text-[#c792ea]",
  option: "text-[#ff6b81]",
  backref: "text-[#5fd3c6]",
};

export default function RegexTesterTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [pattern, setPattern] = useState(START.pattern);
  const [flags, setFlags] = useState(START.flags);
  const [text, setText] = useState(START.text);
  const [replaceOn, setReplaceOn] = useState(false);
  const [replacement, setReplacement] = useState(START.replacement ?? "");
  const [result, setResult] = useState<{ key: string; res: RunResult } | null>(null);
  const runner = useRef<RegexRunner | null>(null);
  // One tool_use event, after the visitor has changed something.
  const option = useRef<string | null>(null);
  const tracked = useRef(false);

  useEffect(() => {
    runner.current = createRegexRunner();
    return () => runner.current?.dispose();
  }, []);

  const compiled = useMemo(() => (pattern ? compile(pattern, flags) : null), [pattern, flags]);
  const explained = useMemo(() => (compiled?.ok ? explainRegex(pattern, flags) : null), [compiled, pattern, flags]);
  const replaceWith = replaceOn ? replacement : null;
  const key = `${flags}\u0000${replaceWith ?? "\u0001"}\u0000${pattern}\u0000${text}`;

  useEffect(() => {
    if (!compiled?.ok) return;
    const t = setTimeout(() => {
      void runner.current?.run({ pattern, flags, text, replacement: replaceWith }).then((res) => {
        if (!res.ok && res.stale) return;
        setResult({ key, res });
      });
    }, 120);
    return () => clearTimeout(t);
  }, [compiled, key, pattern, flags, text, replaceWith]);

  const res = compiled?.ok && result?.key === key ? result.res : null;
  useEffect(() => {
    if (!res?.ok || !option.current || tracked.current) return;
    tracked.current = true;
    toolUse(TOOL, option.current);
  }, [res]);

  const touch = (what: string) => {
    if (!option.current) option.current = what;
  };
  const mode = () => (replaceOn ? "replace" : "match");
  const toggleFlag = (f: string) => {
    touch(mode());
    setFlags((cur) => normalizeFlags(cur.includes(f) ? cur.replace(f, "") : cur + f));
  };
  const loadExample = (id: string) => {
    const ex = REGEX_EXAMPLES.find((e) => e.id === id);
    if (!ex) return;
    touch(`example:${id}`);
    setPattern(ex.pattern);
    setFlags(ex.flags);
    setText(ex.text);
    if (ex.replacement) setReplacement(ex.replacement);
  };
  const literal = /^\/(.+)\/([a-z]*)$/.exec(pattern);

  const segs = res?.ok ? segments(text, res.matches) : null;

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <div className={panel}>
        <label htmlFor="regex-pattern" className={label}>
          Regular expression
        </label>
        <div className="flex items-stretch rounded-xl bg-black/40 border border-white/15 focus-within:border-[#e40a2d] font-mono text-base">
          <span className="flex items-center pl-4 pr-1 text-[#878c8f]" aria-hidden="true">
            /
          </span>
          <input
            id="regex-pattern"
            value={pattern}
            onChange={(e) => {
              touch(mode());
              setPattern(e.target.value);
            }}
            spellCheck={false}
            autoComplete="off"
            autoCapitalize="off"
            placeholder="[A-Z]\w+"
            aria-describedby="regex-pattern-hint"
            aria-invalid={compiled ? !compiled.ok : undefined}
            className="min-w-0 flex-1 min-h-12 bg-transparent text-white placeholder:text-[#6b7073] focus:outline-none"
          />
          <span className="flex items-center pl-1 pr-4 text-[#878c8f]" data-testid="regex-flags-suffix">
            /{flags}
          </span>
        </div>
        <p id="regex-pattern-hint" className={hint}>
          Type the pattern without the slashes. It runs on JavaScript&apos;s regex engine, in your browser.
        </p>
        {literal && (
          <p className="mt-2 text-sm text-[#d2d5d7]">
            This looks like a /pattern/flags literal.{" "}
            <button
              type="button"
              className="font-semibold text-white underline underline-offset-2 hover:text-[#ff6b81]"
              onClick={() => {
                setPattern(literal[1]);
                setFlags(normalizeFlags(flags + literal[2]));
              }}
            >
              Remove the slashes
            </button>
          </p>
        )}
        {compiled && !compiled.ok && (
          <p className="mt-3 text-sm text-red-300" role="alert" data-testid="regex-error">
            {compiled.error}
          </p>
        )}

        <fieldset className="mt-5">
          <legend className={label}>Flags</legend>
          <div className="flex flex-wrap gap-2">
            {FLAGS.map((f) => (
              <button key={f} type="button" aria-pressed={flags.includes(f)} className={segment(flags.includes(f))} onClick={() => toggleFlag(f)}>
                <span className="font-mono">{f}</span>
                <span className="ml-1.5 font-normal">{FLAG_INFO[f].name}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-5">
          <p className={label} id="regex-examples-label">
            Try an example
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="regex-examples-label">
            {REGEX_EXAMPLES.map((ex) => (
              <button key={ex.id} type="button" className={ghostBtn} title={ex.note} onClick={() => loadExample(ex.id)}>
                {ex.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={`${panel} mt-6`}>
        <label htmlFor="regex-text" className={label}>
          Test text
        </label>
        <textarea
          id="regex-text"
          value={text}
          onChange={(e) => {
            touch(mode());
            setText(e.target.value);
          }}
          rows={6}
          spellCheck={false}
          className={`${textarea} min-h-36`}
        />
        <label className="mt-4 flex items-center gap-3 text-sm text-[#d2d5d7]">
          <input
            type="checkbox"
            checked={replaceOn}
            onChange={(e) => {
              touch("replace");
              setReplaceOn(e.target.checked);
            }}
            className="h-5 w-5 shrink-0 accent-[#e40a2d]"
          />
          Replace matches
        </label>
        {replaceOn && (
          <div className="mt-3">
            <label htmlFor="regex-replacement" className={label}>
              Replace with
            </label>
            <input
              id="regex-replacement"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              className="w-full min-h-12 rounded-xl bg-black/40 border border-white/15 px-4 font-mono text-base text-white focus:border-[#e40a2d] focus:outline-none"
            />
            <p className={hint}>$1 or $&lt;name&gt; puts in a group, $&amp; the whole match and $$ a dollar sign. Without the g flag, only the first match is replaced.</p>
          </div>
        )}
      </div>

      {compiled?.ok && (
        <section className={`${panel} mt-6`} aria-labelledby="regex-results-label">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="regex-results-label" className="text-lg font-bold text-white">
              Matches
            </h2>
            <p className="text-sm font-semibold text-[#d2d5d7]" aria-live="polite" data-testid="regex-count">
              {res ? (res.ok ? countText(res.total, res.truncated) : res.timedOut ? "Stopped" : "Error") : "Testing…"}
            </p>
          </div>
          {res && !res.ok && (
            <p className={`mt-4 rounded-xl border px-4 py-3 text-sm ${res.timedOut ? "border-amber-400/30 bg-amber-400/10 text-amber-100" : "border-red-400/30 bg-red-400/10 text-red-200"}`} data-testid="regex-run-error">
              {res.error}
            </p>
          )}
          <pre
            className="mt-4 max-h-96 overflow-auto rounded-xl bg-black/40 border border-white/10 p-4 font-mono text-sm leading-relaxed text-[#b4b8bb] whitespace-pre-wrap break-words"
            data-testid="regex-highlight"
            aria-label="Test text with matches highlighted"
            tabIndex={0}
          >
            {segs
              ? segs.map((s, i) =>
                  s.match < 0 ? (
                    <React.Fragment key={i}>{s.text}</React.Fragment>
                  ) : s.text ? (
                    <mark key={i} className={`${MARKS[s.match % 2]} rounded-sm text-white`}>
                      {s.text}
                    </mark>
                  ) : (
                    <mark key={i} className="inline-block w-0.5 h-[1.1em] align-text-bottom bg-[#ffcb6b]" title="Empty match" />
                  )
                )
              : text}
          </pre>

          {res?.ok && res.replaced !== null && (
            <div className="mt-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base font-bold text-white">After replacing</h3>
                <CopyButton text={res.replaced} label="Copy" />
              </div>
              <pre className="mt-3 max-h-72 overflow-auto rounded-xl bg-black/40 border border-white/10 p-4 font-mono text-sm leading-relaxed text-[#e6e8e9] whitespace-pre-wrap break-words" data-testid="regex-replaced">
                {res.replaced}
              </pre>
            </div>
          )}

          {res?.ok && res.matches.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-sm" data-testid="regex-matches">
                <caption className="sr-only">Each match, where it is and what its groups captured</caption>
                <thead>
                  <tr className="text-left text-[#878c8f]">
                    <th scope="col" className="py-2 pr-4 font-semibold">
                      #
                    </th>
                    <th scope="col" className="py-2 pr-4 font-semibold">
                      Match
                    </th>
                    <th scope="col" className="py-2 pr-4 font-semibold whitespace-nowrap">
                      Characters
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      Groups
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {res.matches.slice(0, LIST_LIMIT).map((m, i) => (
                    <tr key={i} className="border-t border-white/5 align-top">
                      <td className="py-2 pr-4 text-[#878c8f] tabular-nums">{i + 1}</td>
                      <td className="py-2 pr-4 font-mono text-white break-all">{m.text === "" ? <span className="text-[#878c8f]">(empty)</span> : m.text}</td>
                      <td className="py-2 pr-4 text-[#b4b8bb] tabular-nums whitespace-nowrap">
                        {m.index}–{m.end}
                      </td>
                      <td className="py-2 text-[#d2d5d7]">
                        {m.groups.length === 0 ? (
                          <span className="text-[#878c8f]">None</span>
                        ) : (
                          <ul className="space-y-0.5">
                            {m.groups.map((g, gi) => {
                              const name = explained?.groups[gi];
                              return (
                                <li key={gi}>
                                  <span className="text-[#878c8f]">
                                    {gi + 1}
                                    {name ? ` ${name}` : ""}:
                                  </span>{" "}
                                  {g === undefined ? <span className="text-[#878c8f]">no part in this match</span> : <span className="font-mono break-all">{g === "" ? "(empty)" : g}</span>}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {res.total > LIST_LIMIT && (
                <p className={hint}>
                  Listing the first {LIST_LIMIT} matches. The text above highlights up to {MAX_MATCHES.toLocaleString("en-US")}.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      {explained && (
        <section className={`${panel} mt-6`} aria-labelledby="regex-explain-label">
          <h2 id="regex-explain-label" className="text-lg font-bold text-white">
            What this pattern means
          </h2>
          {flags && (
            <ul className="mt-3 space-y-1 text-sm text-[#b4b8bb]" data-testid="regex-flag-notes">
              {[...flags].map((f) => (
                <li key={f}>
                  <span className="font-mono font-semibold text-white">{f}</span> ({FLAG_INFO[f]?.name}): {FLAG_INFO[f]?.text}
                </li>
              ))}
            </ul>
          )}
          <ol className="mt-4 space-y-2" data-testid="regex-explain">
            {explained.items.slice(0, 300).map((item, i) => (
              <li key={i} className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4 border-l border-white/10 pl-3" style={{ marginLeft: `${Math.min(item.depth, 6)}rem` }}>
                <code className={`shrink-0 font-mono text-sm break-all sm:max-w-[45%] ${TOKEN_COLOR[item.kind]}`}>{item.token}</code>
                <span className="text-sm text-[#d2d5d7]">{item.text}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {pattern && (
        <OptionalEmailResult
          gate={gate}
          getPayload={() => ({
            summaryNote: `Here is your regular expression pattern /${pattern}/${flags}.`,
            resultText: `Pattern: /${pattern}/${flags}\nSample text:\n${text.slice(0, 4000)}`,
            resultFingerprint: `regex:${pattern}:${flags}:${text.length}`,
          })}
        />
      )}
    </ToolFrame>
  );
}
