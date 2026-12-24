"use client";

import React, { useDeferredValue, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Eraser } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { ToolFrame, ghostBtn, hint, label, panel, segment, smallInput } from "@/components/seo-tools/ui";
import { useTextMeasure } from "@/components/seo-tools/useTextMeasure";
import { DESCRIPTION_FONT, LIMITS, TITLE_FONT } from "@/lib/seo-tools/serp";
import {
  PLATFORM_LIMITS,
  countHashtags,
  countMentions,
  formatDuration,
  graphemes,
  keywordDensity,
  phraseCount,
  textStats,
  xLength,
} from "@/lib/seo-tools/text-stats";
import { toolUse } from "@/lib/analytics/toolUse";
import { OptionalEmailResult } from "@/components/tools/OptionalEmailResult";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "word-counter";
const number = (n: number) => n.toLocaleString("en-US");

type LimitState = "empty" | "fits" | "over";
const BAR: Record<LimitState, string> = { empty: "bg-white/20", fits: "bg-emerald-500", over: "bg-red-500" };
const TEXT: Record<LimitState, string> = { empty: "text-[#878c8f]", fits: "text-emerald-300", over: "text-red-300" };

function LimitRow({
  id,
  name,
  used,
  limit,
  unit,
  state,
  message,
  children,
}: {
  id: string;
  name: string;
  used: number;
  limit: number;
  unit: string;
  state: LimitState;
  message: string;
  children?: React.ReactNode;
}) {
  return (
    <li className="py-4 border-t border-white/10 first:border-t-0 first:pt-0" data-testid={`limit-${id}`} data-state={state}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="font-semibold text-white">{name}</span>
        <span className="text-sm text-[#b4b8bb]">
          {number(Math.round(used))} of {number(limit)} {unit}
        </span>
      </div>
      <div className="mt-2 h-1.5 rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
        <div className={`h-full rounded-full ${BAR[state]}`} style={{ width: `${Math.min(100, (used / limit) * 100)}%` }} />
      </div>
      <p className={`mt-1.5 text-xs ${TEXT[state]}`} data-testid={`limit-${id}-message`}>
        {message}
      </p>
      {children}
    </li>
  );
}

const tooMany = (n: number, what: string) => `${number(n)} ${what}${n === 1 ? "" : "s"} too many.`;

function left(used: number, limit: number, unit: string): { state: LimitState; message: string } {
  if (used === 0) return { state: "empty", message: "Nothing to check yet." };
  const diff = Math.round(limit - used);
  return diff >= 0 ? { state: "fits", message: `Fits, with ${number(diff)} ${unit} to spare.` } : { state: "over", message: `${number(-diff)} ${unit} too long.` };
}

export default function WordCounterTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [text, setText] = useState("");
  const [focus, setFocus] = useState("");
  const [n, setN] = useState<1 | 2 | 3>(1);
  const [ignoreCommon, setIgnoreCommon] = useState(true);
  const tracked = useRef({ text: false, focus: false });
  const measure = useTextMeasure();

  // Long texts are counted after the keystroke has been drawn, so typing stays smooth.
  const value = useDeferredValue(text);
  const deferredFocus = useDeferredValue(focus);
  const stats = useMemo(() => textStats(value), [value]);
  const rows = useMemo(() => keywordDensity(value, { n, ignoreCommon }), [value, n, ignoreCommon]);
  const focusResult = useMemo(() => (deferredFocus.trim() ? phraseCount(value, deferredFocus) : null), [value, deferredFocus]);

  const limits = useMemo(() => {
    const oneLine = value.replace(/\s+/g, " ").trim();
    const characters = graphemes(value.trim()).length;
    return {
      titleWidth: oneLine ? measure(oneLine, TITLE_FONT) : 0,
      descriptionWidth: oneLine ? measure(oneLine, DESCRIPTION_FONT) : 0,
      oneLineChars: graphemes(oneLine).length,
      x: value.trim() ? xLength(value.trim()) : 0,
      characters,
      hashtags: countHashtags(value),
      mentions: countMentions(value),
    };
  }, [value, measure]);

  const title = left(limits.titleWidth, LIMITS.title, "pixels");
  const description = left(limits.descriptionWidth, LIMITS.description.desktop, "pixels");
  const x = left(limits.x, PLATFORM_LIMITS.x, "characters");
  const linkedin = left(limits.characters, PLATFORM_LIMITS.linkedin, "characters");
  const ig = PLATFORM_LIMITS.instagram;
  const igCaption = left(limits.characters, ig.caption, "characters");
  const igExtra = limits.hashtags > ig.hashtags || limits.mentions > ig.mentions;
  const instagram = igExtra ? { state: "over" as const, message: limits.hashtags > ig.hashtags ? tooMany(limits.hashtags - ig.hashtags, "hashtag") : tooMany(limits.mentions - ig.mentions, "@ tag") } : igCaption;

  const statList: [string, string, string][] = [
    ["characters-no-spaces", "Characters without spaces", number(stats.charactersNoSpaces)],
    ["sentences", "Sentences", number(stats.sentences)],
    ["paragraphs", "Paragraphs", number(stats.paragraphs)],
    ["reading", "Reading time", formatDuration(stats.readingSeconds)],
    ["speaking", "Reading aloud", formatDuration(stats.speakingSeconds)],
    ["average-sentence", "Words per sentence", stats.sentences ? String(stats.averageSentence) : "0"],
    ["longest-sentence", "Longest sentence", `${number(stats.longestSentence)} word${stats.longestSentence === 1 ? "" : "s"}`],
  ];

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] items-start">
        <div className={panel}>
          <div className="flex items-center justify-between gap-3 mb-2">
            <label htmlFor="counter-text" className={`${label} mb-0`}>
              Your text
            </label>
            <button
              type="button"
              className={ghostBtn}
              disabled={!text}
              onClick={() => {
                setText("");
                document.getElementById("counter-text")?.focus();
              }}
            >
              <Eraser className="w-4 h-4" aria-hidden="true" />
              Clear
            </button>
          </div>
          <textarea
            id="counter-text"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (!tracked.current.text && e.target.value.trim()) {
                tracked.current.text = true;
                toolUse(TOOL, (e.nativeEvent as InputEvent).inputType === "insertFromPaste" ? "paste" : "type");
              }
            }}
            rows={14}
            placeholder="Type or paste your text here."
            className="w-full min-h-72 rounded-xl bg-black/40 border border-white/15 p-4 text-base leading-relaxed text-white placeholder:text-[#6b7073] focus:border-[#e40a2d] focus:outline-none resize-y"
            aria-describedby="counter-hint"
          />
          <p id="counter-hint" className={hint}>
            Counted as you type, in your browser. Your text isn&apos;t sent anywhere.
          </p>
        </div>

        <section className={`${panel} lg:sticky lg:top-24`} aria-labelledby="counts-heading" data-testid="text-stats">
          <h2 id="counts-heading" className="text-sm font-bold uppercase tracking-wide text-[#878c8f]">
            Counts
          </h2>
          <dl className="mt-3 grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs text-[#878c8f]">Words</dt>
              <dd className="text-3xl font-bold text-white" data-testid="stat-words">
                {number(stats.words)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#878c8f]">Characters</dt>
              <dd className="text-3xl font-bold text-white" data-testid="stat-characters">
                {number(stats.characters)}
              </dd>
            </div>
          </dl>
          <dl className="mt-4 divide-y divide-white/10 border-t border-white/10">
            {statList.map(([id, name, shown]) => (
              <div key={id} className="flex items-baseline justify-between gap-3 py-2">
                <dt className="text-sm text-[#b4b8bb]">{name}</dt>
                <dd className="text-sm font-semibold text-white text-right" data-testid={`stat-${id}`}>
                  {shown}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      <section className={`${panel} mt-6`} aria-labelledby="limits-heading" data-testid="text-limits">
        <h2 id="limits-heading" className="text-xl font-bold text-white">
          Does it fit?
        </h2>
        <p className="mt-1 text-sm text-[#b4b8bb]">
          Your whole text, checked against each limit. Title and description widths are estimates; see the full result in the{" "}
          <Link href="/tools/serp-snippet-preview" className="underline hover:text-white">
            SERP preview
          </Link>
          .
        </p>
        <ul className="mt-5">
          <LimitRow id="title" name="Page title (Google)" used={limits.titleWidth} limit={LIMITS.title} unit="pixels" {...title}>
            <p className="mt-1 text-xs text-[#878c8f]">{number(limits.oneLineChars)} characters on one line. Google measures titles in pixels, so wide letters such as W and M fill the space faster than narrow ones.</p>
          </LimitRow>
          <LimitRow id="description" name="Meta description (Google, desktop)" used={limits.descriptionWidth} limit={LIMITS.description.desktop} unit="pixels" {...description}>
            {limits.descriptionWidth > LIMITS.description.mobile && limits.descriptionWidth <= LIMITS.description.desktop && (
              <p className="mt-1 text-xs text-amber-200">On phones, Google shows about {LIMITS.description.mobile} pixels, so the end will be cut there.</p>
            )}
          </LimitRow>
          <LimitRow id="x" name="X post" used={limits.x} limit={PLATFORM_LIMITS.x} unit="characters" {...x}>
            <p className="mt-1 text-xs text-[#878c8f]">Counted the way X counts: links 23 each, emoji and Chinese, Japanese or Korean characters 2 each.</p>
          </LimitRow>
          <LimitRow id="instagram" name="Instagram caption" used={limits.characters} limit={ig.caption} unit="characters" {...instagram}>
            <p className="mt-1 text-xs text-[#878c8f]">
              {limits.hashtags} of {ig.hashtags} hashtags · {limits.mentions} of {ig.mentions} @ tags
            </p>
          </LimitRow>
          <LimitRow id="linkedin" name="LinkedIn post" used={limits.characters} limit={PLATFORM_LIMITS.linkedin} unit="characters" {...linkedin} />
        </ul>
      </section>

      <section className={`${panel} mt-6`} aria-labelledby="density-heading" data-testid="keyword-density">
        <h2 id="density-heading" className="text-xl font-bold text-white">
          Keyword density
        </h2>
        <div className="mt-4 flex flex-wrap items-center gap-2" role="group" aria-label="Show">
          {([1, 2, 3] as const).map((size) => (
            <button key={size} type="button" aria-pressed={n === size} className={segment(n === size)} onClick={() => setN(size)}>
              {size === 1 ? "Single words" : `${size}-word phrases`}
            </button>
          ))}
        </div>
        <label className="mt-3 inline-flex min-h-11 items-center gap-3 text-sm text-[#d2d5d7] cursor-pointer">
          <input type="checkbox" checked={ignoreCommon} onChange={(e) => setIgnoreCommon(e.target.checked)} className="w-5 h-5 shrink-0 accent-[#e40a2d]" />
          Ignore common words (English and Filipino), such as &ldquo;the&rdquo; and &ldquo;ang&rdquo;
        </label>
        {rows.length === 0 ? (
          <p className="mt-4 text-sm text-[#878c8f]">
            {stats.words === 0 ? "Add some text to see the words you use most." : n === 1 ? "No words left once common words are ignored." : "No phrase is used twice yet."}
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm" data-testid="density-table">
              <caption className="sr-only">Most used {n === 1 ? "words" : `${n}-word phrases`}</caption>
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-[#878c8f]">
                  <th scope="col" className="py-2 pr-4 font-semibold">
                    {n === 1 ? "Word" : "Phrase"}
                  </th>
                  <th scope="col" className="py-2 pr-4 font-semibold text-right">
                    Times
                  </th>
                  <th scope="col" className="py-2 font-semibold text-right">
                    Density
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.phrase} className="border-t border-white/10">
                    <td className="py-2 pr-4 text-white break-words">{r.phrase}</td>
                    <td className="py-2 pr-4 text-right text-[#d2d5d7]">{r.count}</td>
                    <td className="py-2 text-right text-[#d2d5d7]">{r.density}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-6 border-t border-white/10 pt-5">
          <label htmlFor="focus-keyword" className={label}>
            Focus keyword (optional)
          </label>
          <input
            id="focus-keyword"
            type="text"
            value={focus}
            onChange={(e) => {
              setFocus(e.target.value);
              if (!tracked.current.focus && e.target.value.trim()) {
                tracked.current.focus = true;
                toolUse(TOOL, "focus-keyword");
              }
            }}
            placeholder="e.g. web design philippines"
            className={`${smallInput} max-w-md`}
            aria-describedby="focus-result"
          />
          <p id="focus-result" className="mt-2 text-sm text-[#d2d5d7]" data-testid="focus-result" aria-live="polite">
            {focusResult
              ? `“${deferredFocus.trim()}” appears ${focusResult.count} time${focusResult.count === 1 ? "" : "s"}, ${focusResult.density}% of your words.`
              : "Counts whole words, in any case."}
          </p>
        </div>
        <p className={`${hint} mt-4`}>Density is the number of times used divided by your total word count. Google has no target density: write for readers and use your keyword where it fits naturally.</p>
      </section>
      {stats.words > 0 && (
        <OptionalEmailResult
          gate={gate}
          getPayload={() => ({
            summaryNote: `Text summary: ${stats.words} words, ${stats.characters} characters, ${stats.sentences} sentences.`,
            resultText: `Words: ${stats.words}\nCharacters: ${stats.characters}\nCharacters (no spaces): ${stats.charactersNoSpaces}\nSentences: ${stats.sentences}\nParagraphs: ${stats.paragraphs}`,
            resultFingerprint: `word-count:${stats.words}:${stats.characters}:${stats.sentences}`,
          })}
        />
      )}
    </ToolFrame>
  );
}
