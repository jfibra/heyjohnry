"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Monitor, Smartphone } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { CopyButton, ToolFrame, hint, input, label, panel, segment, smallInput } from "@/components/seo-tools/ui";
import {
  DESCRIPTION_FONT,
  LIMITS,
  PREVIEW_FONT_FAMILY,
  TITLE_FONT,
  boldWords,
  displayUrl,
  PHONE,
  fitLines,
  fitToWidth,
  metaTags,
  siteNameFrom,
  snippetDate,
  verdict,
  type Device,
  type Verdict,
} from "@/lib/seo-tools/serp";
import { toolUse } from "@/lib/analytics/toolUse";
import { OptionalEmailResult } from "@/components/tools/OptionalEmailResult";
import type { ToolGateClientConfig } from "@/lib/gate/config";
import { useTextMeasure } from "@/components/seo-tools/useTextMeasure";

const TOOL = "serp-snippet-preview";

const VERDICT_STYLE: Record<Verdict, { bar: string; text: string }> = {
  empty: { bar: "bg-white/20", text: "text-[#878c8f]" },
  short: { bar: "bg-amber-400", text: "text-amber-200" },
  good: { bar: "bg-emerald-500", text: "text-emerald-300" },
  long: { bar: "bg-red-500", text: "text-red-300" },
};

function Meter({ id, width, limit, chars, state, message }: { id: string; width: number; limit: number; chars: number; state: Verdict; message: string }) {
  const style = VERDICT_STYLE[state];
  return (
    <div id={id} className="mt-2">
      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden" aria-hidden="true">
        <div className={`h-full rounded-full ${style.bar}`} style={{ width: `${Math.min(100, (width / limit) * 100)}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-[#878c8f]">
        {chars} characters · {Math.round(width)} of about {limit} pixels.{" "}
        <span className={style.text} data-testid={`${id}-verdict`}>
          {message}
        </span>
      </p>
    </div>
  );
}

/** Lays its children out at `width` pixels and shrinks them (CSS zoom) when the space is narrower, as on phones. */
function FitWidth({ width, children }: { width: number; children: React.ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    const el = outer.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setZoom(Math.min(1, entry.contentRect.width / width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);
  return (
    <div ref={outer} className="w-full overflow-hidden">
      <div style={{ width, zoom }} className={width < 400 ? "mx-auto" : ""}>
        {children}
      </div>
    </div>
  );
}

function Bolded({ text, query }: { text: string; query: string }) {
  return (
    <>
      {boldWords(text, query).map((p, i) =>
        p.bold ? (
          <b key={i} className="font-bold text-[#202124]">
            {p.text}
          </b>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        ),
      )}
    </>
  );
}

export default function SerpPreviewTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [siteName, setSiteName] = useState("");
  const [date, setDate] = useState("");
  const [query, setQuery] = useState("");
  const [device, setDevice] = useState<Device>("desktop");
  const tracked = useRef(false);

  const measure = useTextMeasure();

  const edited = (set: (v: string) => void) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    set(e.target.value);
    if (!tracked.current) {
      tracked.current = true;
      toolUse(TOOL, device);
    }
  };

  const dateText = snippetDate(date);
  const datePrefix = dateText ? `${dateText} — ` : "";
  const shownTitle = title.trim() || "Your page title appears here";
  const shownDescription = description.trim() || "Your meta description appears here. Write one or two sentences that tell searchers what the page gives them and why to click.";
  const url = displayUrl(address || "example.com/page");
  const name = siteName.trim() || siteNameFrom(address) || "Example";

  const fitted = useMemo(() => {
    const titleFit = fitToWidth(shownTitle, LIMITS.title, TITLE_FONT, measure);
    const phoneTitle = fitLines(shownTitle, PHONE.width, PHONE.titleLines, TITLE_FONT, measure);
    const prefixWidth = datePrefix ? measure(datePrefix, DESCRIPTION_FONT) : 0;
    const desc = {
      desktop: fitToWidth(shownDescription, LIMITS.description.desktop - prefixWidth, DESCRIPTION_FONT, measure),
      mobile: fitToWidth(shownDescription, LIMITS.description.mobile - prefixWidth, DESCRIPTION_FONT, measure),
    };
    return { titleFit, phoneTitle, desc };
  }, [shownTitle, shownDescription, datePrefix, measure]);

  const titleWidth = title.trim() ? fitted.titleFit.width : 0;
  const descWidth = description.trim() ? measure(description.replace(/\s+/g, " ").trim(), DESCRIPTION_FONT) : 0;
  const titleState = verdict("title", title, titleWidth);
  const descState = verdict("description", description, descWidth, device);
  const descDesktopState = verdict("description", description, descWidth, "desktop");
  const descMobileState = verdict("description", description, descWidth, "mobile");

  const titleMessage = {
    empty: "Type a title to measure it.",
    short: "Short: there's room for a keyword or your brand name.",
    good: "Fits: Google should show it in full.",
    long: "Too long: Google will likely cut it off.",
  }[titleState];
  const descMessage =
    descState === "empty"
      ? "Type a description to measure it."
      : descState === "short"
        ? "Short: Google may write its own snippet from the page instead."
        : descDesktopState === "long" && descMobileState === "long"
          ? "Too long for desktop and phones: the end will be cut."
          : descMobileState === "long"
            ? "Fits on desktop; phones will cut the end."
            : "Fits on desktop and phones.";
  const descLimit = LIMITS.description[device];
  const fontStyle = { fontFamily: PREVIEW_FONT_FAMILY };
  const desc = fitted.desc[device];

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <div className={panel} data-testid="serp-form">
        <div>
          <label htmlFor="serp-title" className={label}>
            Title tag
          </label>
          <input id="serp-title" type="text" value={title} onChange={edited(setTitle)} placeholder="Free Website Audit: SEO, Speed and Security in One Report" className={input} aria-describedby="serp-title-meter" />
          <Meter id="serp-title-meter" width={titleWidth} limit={LIMITS.title} chars={title.trim().length} state={titleState} message={titleMessage} />
        </div>
        <div className="mt-5">
          <label htmlFor="serp-description" className={label}>
            Meta description
          </label>
          <textarea
            id="serp-description"
            rows={3}
            value={description}
            onChange={edited(setDescription)}
            placeholder="One or two sentences that tell searchers what the page offers and why to click."
            className={`${input} py-3 min-h-24`}
            aria-describedby="serp-description-meter"
          />
          <Meter id="serp-description-meter" width={descWidth} limit={descLimit} chars={description.trim().length} state={descState} message={descMessage} />
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="serp-url" className={label}>
              Page address
            </label>
            <input
              id="serp-url"
              type="text"
              inputMode="url"
              autoCapitalize="none"
              spellCheck={false}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="example.com/services/web-design"
              className={smallInput}
            />
          </div>
          <div>
            <label htmlFor="serp-site" className={label}>
              Site name <span className="font-normal text-[#878c8f]">(optional)</span>
            </label>
            <input id="serp-site" type="text" value={siteName} onChange={(e) => setSiteName(e.target.value)} placeholder={siteNameFrom(address) || "Example"} className={smallInput} />
          </div>
          <div>
            <label htmlFor="serp-query" className={label}>
              Search words to bold <span className="font-normal text-[#878c8f]">(optional)</span>
            </label>
            <input id="serp-query" type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="web design cebu" className={smallInput} />
          </div>
          <div>
            <label htmlFor="serp-date" className={label}>
              Date shown <span className="font-normal text-[#878c8f]">(optional)</span>
            </label>
            <input id="serp-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className={`${smallInput} [color-scheme:dark]`} aria-describedby="serp-date-hint" />
            <p id="serp-date-hint" className={hint}>
              Google sometimes shows a publish date before the description, which takes up room.
            </p>
          </div>
        </div>
      </div>

      <div className={`${panel} mt-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold text-white">Preview</h2>
          <div className="flex gap-2" role="group" aria-label="Device">
            <button type="button" aria-pressed={device === "desktop"} className={segment(device === "desktop")} onClick={() => setDevice("desktop")}>
              <Monitor className="inline w-4 h-4 mr-1.5 -mt-0.5" aria-hidden="true" /> Desktop
            </button>
            <button type="button" aria-pressed={device === "mobile"} className={segment(device === "mobile")} onClick={() => setDevice("mobile")}>
              <Smartphone className="inline w-4 h-4 mr-1.5 -mt-0.5" aria-hidden="true" /> Phone
            </button>
          </div>
        </div>
        <div className="rounded-xl bg-white p-3 sm:p-6" data-testid="serp-preview">
          <FitWidth width={device === "desktop" ? 600 : PHONE.width}>
          <div style={fontStyle}>
            <p className="sr-only">Approximate Google result on {device === "desktop" ? "desktop" : "a phone"}:</p>
            <div className="flex items-center gap-3">
              <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#dadce0] bg-[#f1f3f4] text-xs font-bold text-[#5f6368]">
                {name.charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0 leading-tight">
                <span className="block truncate text-sm text-[#202124]">{name}</span>
                <span className="block truncate text-xs text-[#4d5156]">
                  {url ? [url.origin, ...url.path].join(" › ") : address}
                </span>
              </span>
            </div>
            <p className={`mt-2 text-[20px] leading-[26px] text-[#1a0dab] ${device === "desktop" ? "whitespace-nowrap" : ""}`} data-testid="serp-title">
              {device === "desktop" ? fitted.titleFit.text : fitted.phoneTitle.text}
            </p>
            <p className="mt-1 text-sm leading-[22px] text-[#4d5156]" data-testid="serp-description">
              {datePrefix && <span className="text-[#70757a]">{datePrefix}</span>}
              <Bolded text={desc.text} query={query} />
            </p>
          </div>
          </FitWidth>
        </div>
        <p className={hint}>
          An approximation. Google doesn&apos;t publish its limits, uses its own fonts and may rewrite titles and descriptions, so treat about {LIMITS.title} pixels for a title and{" "}
          {LIMITS.description.desktop} (desktop) or {LIMITS.description.mobile} (phone) for a description as working targets. On phones the preview wraps the title onto two lines.
        </p>
      </div>

      <div className={`${panel} mt-6`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h2 className="text-lg font-bold text-white">HTML tags</h2>
          <CopyButton text={metaTags(title, description)} label="Copy tags" onCopy={() => toolUse(TOOL, "copy-tags")} />
        </div>
        <pre data-testid="serp-tags" className="overflow-auto rounded-xl bg-black/50 border border-white/10 p-4 text-xs text-emerald-200 font-mono whitespace-pre-wrap break-all">
          {metaTags(title, description)}
        </pre>
        <p className={hint}>Paste these into the page&apos;s head, replacing the existing title and description.</p>
      </div>
      {(title.trim() || description.trim()) && (
        <OptionalEmailResult
          gate={gate}
          getPayload={() => ({
            summaryNote: "Here are your Google SERP title and meta description tags.",
            resultText: metaTags(title, description),
            resultFingerprint: `serp:${title.slice(0, 60)}:${description.slice(0, 60)}`,
          })}
        />
      )}
    </ToolFrame>
  );
}
