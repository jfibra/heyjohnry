"use client";

import React, { useMemo, useRef, useState } from "react";
import { ArrowDownUp } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { CopyButton, ToolFrame, ghostBtn, hint, label, panel, segment, textarea } from "@/components/seo-tools/ui";
import { looksEncodedTwice, urlDecode, urlEncode, urlParts, type EncodeMode } from "@/lib/tools/url-codec";
import { toolUse } from "@/lib/analytics/toolUse";
import { OptionalEmailResult } from "@/components/tools/OptionalEmailResult";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "url-encode-decode";
type Mode = "encode" | "decode";

export default function UrlCodecTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [mode, setMode] = useState<Mode>("encode");
  const [text, setText] = useState("");
  const [encodeMode, setEncodeMode] = useState<EncodeMode>("component");
  const [plusForSpace, setPlusForSpace] = useState(false);
  const [plusAsSpace, setPlusAsSpace] = useState(true);
  const tracked = useRef(false);

  const result = useMemo(() => {
    if (!text) return null;
    return mode === "encode" ? urlEncode(text, { mode: encodeMode, plusForSpace }) : urlDecode(text, { plusAsSpace });
  }, [text, mode, encodeMode, plusForSpace, plusAsSpace]);
  const output = result?.ok ? result.text : "";
  const twice = mode === "decode" && result?.ok && looksEncodedTwice(result.text);
  // The breakdown of whichever side is a readable absolute URL.
  const parts = useMemo(() => urlParts(text) ?? (output ? urlParts(output) : null), [text, output]);

  const onType = (value: string) => {
    setText(value);
    if (value && !tracked.current) {
      tracked.current = true;
      toolUse(TOOL, mode === "encode" ? `encode-${encodeMode}` : "decode");
    }
  };
  const swap = () => {
    if (!output) return;
    setText(output);
    setMode(mode === "encode" ? "decode" : "encode");
  };

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <div className={panel}>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Direction">
          <button type="button" aria-pressed={mode === "encode"} className={segment(mode === "encode")} onClick={() => setMode("encode")}>
            Encode
          </button>
          <button type="button" aria-pressed={mode === "decode"} className={segment(mode === "decode")} onClick={() => setMode("decode")}>
            Decode
          </button>
        </div>

        <div className="mt-5">
          <label htmlFor="url-input" className={label}>
            {mode === "encode" ? "Text or URL to encode" : "Encoded text or URL to decode"}
          </label>
          <textarea
            id="url-input"
            value={text}
            onChange={(e) => onType(e.target.value)}
            rows={5}
            spellCheck={false}
            autoComplete="off"
            placeholder={mode === "encode" ? "café & tea = 100%" : "caf%C3%A9%20%26%20tea"}
            className={`${textarea} min-h-32`}
          />
        </div>

        {mode === "encode" ? (
          <fieldset className="mt-4">
            <legend className="text-sm font-semibold text-white mb-1">What are you encoding?</legend>
            <label className="flex min-h-11 items-center gap-3 text-sm text-[#d2d5d7] cursor-pointer">
              <input type="radio" name="encode-mode" checked={encodeMode === "component"} onChange={() => setEncodeMode("component")} className="w-5 h-5 shrink-0 accent-[#e40a2d]" />
              A value for a query string or path segment (encodes / ? &amp; = # too)
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm text-[#d2d5d7] cursor-pointer">
              <input type="radio" name="encode-mode" checked={encodeMode === "uri"} onChange={() => setEncodeMode("uri")} className="w-5 h-5 shrink-0 accent-[#e40a2d]" />
              A whole URL (keeps : / ? &amp; = # so the link still works)
            </label>
            <label className="flex min-h-11 items-center gap-3 text-sm text-[#d2d5d7] cursor-pointer">
              <input type="checkbox" checked={plusForSpace} onChange={(e) => setPlusForSpace(e.target.checked)} className="w-5 h-5 shrink-0 accent-[#e40a2d]" />
              Spaces as + (HTML form style) instead of %20
            </label>
          </fieldset>
        ) : (
          <label className="mt-4 flex min-h-11 items-center gap-3 text-sm text-[#d2d5d7] cursor-pointer">
            <input type="checkbox" checked={plusAsSpace} onChange={(e) => setPlusAsSpace(e.target.checked)} className="w-5 h-5 shrink-0 accent-[#e40a2d]" />
            Read + as a space (as in query strings from forms)
          </label>
        )}
        <p className={hint}>Converted in your browser as you type. Nothing is uploaded.</p>
      </div>

      <section className={`${panel} mt-6`} aria-labelledby="url-output-label">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="url-output-label" className="text-lg font-bold text-white">
            {mode === "encode" ? "Encoded" : "Decoded"}
          </h2>
          <div className="flex flex-wrap gap-2">
            {output && (
              <button type="button" className={ghostBtn} onClick={swap}>
                <ArrowDownUp className="w-4 h-4" aria-hidden="true" />
                {mode === "encode" ? "Decode this" : "Encode this"}
              </button>
            )}
            {output && <CopyButton text={output} label="Copy" />}
          </div>
        </div>
        {result && !result.ok && (
          <p className="mt-4 text-sm text-red-300" data-testid="url-error" aria-live="polite">
            {result.error}
          </p>
        )}
        <textarea
          aria-labelledby="url-output-label"
          value={output}
          readOnly
          rows={5}
          spellCheck={false}
          placeholder={mode === "encode" ? "The encoded text appears here." : "The decoded text appears here."}
          className={`${textarea} min-h-32 mt-4`}
          data-testid="url-output"
        />
        {twice && (
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-3" data-testid="url-twice">
            <p className="text-sm text-amber-200">This still has %-codes in it, so it was probably encoded twice.</p>
            <button type="button" className={ghostBtn} onClick={() => setText(output)}>
              Decode again
            </button>
          </div>
        )}
      </section>

      {parts && (
        <section className={`${panel} mt-6`} aria-labelledby="url-parts-label" data-testid="url-parts">
          <h2 id="url-parts-label" className="text-lg font-bold text-white">
            URL breakdown
          </h2>
          <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-[auto_1fr] text-sm">
            <dt className="text-[#878c8f]">Protocol</dt>
            <dd className="font-mono text-white break-all">{parts.protocol}</dd>
            <dt className="text-[#878c8f]">Host</dt>
            <dd className="font-mono text-white break-all">{parts.host}</dd>
            <dt className="text-[#878c8f]">Path</dt>
            <dd className="font-mono text-white break-all">{parts.pathname}</dd>
            {parts.hash && (
              <>
                <dt className="text-[#878c8f]">Fragment</dt>
                <dd className="font-mono text-white break-all">#{parts.hash}</dd>
              </>
            )}
          </dl>
          {parts.params.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-sm" data-testid="url-params">
                <caption className="sr-only">Query parameters, decoded</caption>
                <thead>
                  <tr className="text-left text-[#878c8f]">
                    <th scope="col" className="py-2 pr-4 font-semibold">
                      Parameter
                    </th>
                    <th scope="col" className="py-2 font-semibold">
                      Value (decoded)
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {parts.params.map(([k, v], i) => (
                    <tr key={`${k}-${i}`} className="border-t border-white/5">
                      <td className="py-2 pr-4 font-mono text-white break-all">{k}</td>
                      <td className="py-2 font-mono text-[#d2d5d7] break-all">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
      {output && (
        <OptionalEmailResult
          gate={gate}
          getPayload={() => ({
            summaryNote: `Here is your URL ${mode === "encode" ? "encoded" : "decoded"} output.`,
            resultText: output.slice(0, 12000),
            resultFingerprint: `url-codec:${mode}:${output.length}:${output.slice(0, 64)}`,
          })}
        />
      )}
    </ToolFrame>
  );
}
