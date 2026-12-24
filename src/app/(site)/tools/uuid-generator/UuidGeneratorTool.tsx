"use client";

import React, { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Download, RefreshCw } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { CopyButton, ToolFrame, ghostBtn, hint, label, panel, primaryBtn, segment, smallInput, textarea } from "@/components/seo-tools/ui";
import { MAX_COUNT, NAMESPACES, createV7, formatUuid, inspectUuid, uuidV4, uuidV5, type UuidFormat } from "@/lib/tools/uuid";
import { isoIn, readableIn } from "@/lib/tools/timestamp";
import { toolUse } from "@/lib/analytics/toolUse";
import { OptionalEmailResult } from "@/components/tools/OptionalEmailResult";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "uuid-generator";
type Version = "v4" | "v7" | "v5";
type Namespace = keyof typeof NAMESPACES | "custom";
const VERSION_LABEL: Record<Version, string> = { v4: "Version 4 (random)", v7: "Version 7 (time-ordered)", v5: "Version 5 (from a name)" };
const NAMESPACE_LABEL: Record<Namespace, string> = { DNS: "DNS (domain names)", URL: "URL", OID: "OID", X500: "X.500", custom: "Custom namespace UUID" };

const noop = () => () => {};
const useIsClient = () => useSyncExternalStore(noop, () => true, () => false);

export default function UuidGeneratorTool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const isClient = useIsClient();
  const [version, setVersion] = useState<Version>("v4");
  const [countText, setCountText] = useState("1");
  const [format, setFormat] = useState<UuidFormat>({ upper: false, hyphens: true, braces: false });
  const [batch, setBatch] = useState(0);
  const [ns, setNs] = useState<Namespace>("DNS");
  const [customNs, setCustomNs] = useState("");
  const [name, setName] = useState("");
  const [check, setCheck] = useState("");
  const tracked = useRef(false);
  const track = (option: string) => {
    if (tracked.current) return;
    tracked.current = true;
    toolUse(TOOL, option);
  };

  const count = Math.min(MAX_COUNT, Math.max(1, Math.floor(Number(countText)) || 1));
  const customCheck = ns === "custom" ? inspectUuid(customNs) : null;
  const namespace = ns === "custom" ? (customCheck?.ok ? customCheck.uuid : null) : NAMESPACES[ns];

  const ids = useMemo(() => {
    // `batch` changes on every press of Generate, for a fresh list.
    if (!isClient || batch < 0) return [];
    if (version === "v5") return namespace ? [uuidV5(namespace, name)] : [];
    if (version === "v7") {
      const next = createV7();
      return Array.from({ length: count }, () => next());
    }
    return Array.from({ length: count }, () => uuidV4());
  }, [isClient, batch, version, count, namespace, name]);

  const output = ids.map((id) => formatUuid(id, format)).join("\n");
  const inspected = check.trim() ? inspectUuid(check) : null;

  const download = () => {
    track(version);
    const url = URL.createObjectURL(new Blob([output + "\n"], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = ids.length === 1 ? "uuid.txt" : "uuids.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <div className={panel}>
        <fieldset>
          <legend className={label}>Version</legend>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(VERSION_LABEL) as Version[]).map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={version === v}
                className={segment(version === v)}
                onClick={() => {
                  setVersion(v);
                  track(v);
                }}
              >
                {VERSION_LABEL[v]}
              </button>
            ))}
          </div>
          <p className={hint}>
            {version === "v4" && "Random: the usual choice when you just need a unique ID."}
            {version === "v7" && "Starts with the current time, so new IDs sort after older ones. Good for database keys."}
            {version === "v5" && "The same namespace and name always give the same UUID, on any computer."}
          </p>
        </fieldset>

        {version === "v5" ? (
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="uuid-ns" className={label}>
                Namespace
              </label>
              <select id="uuid-ns" value={ns} onChange={(e) => setNs(e.target.value as Namespace)} className={`${smallInput} min-h-12`}>
                {(Object.keys(NAMESPACE_LABEL) as Namespace[]).map((k) => (
                  <option key={k} value={k}>
                    {NAMESPACE_LABEL[k]}
                  </option>
                ))}
              </select>
              {ns === "custom" && (
                <>
                  <input
                    value={customNs}
                    onChange={(e) => setCustomNs(e.target.value)}
                    aria-label="Namespace UUID"
                    placeholder="Your namespace UUID"
                    spellCheck={false}
                    autoComplete="off"
                    className={`${smallInput} mt-2 font-mono`}
                  />
                  {customNs.trim() && customCheck && !customCheck.ok && <p className="mt-2 text-sm text-red-300">{customCheck.error}</p>}
                </>
              )}
            </div>
            <div>
              <label htmlFor="uuid-name" className={label}>
                Name
              </label>
              <input
                id="uuid-name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  track("v5");
                }}
                placeholder={ns === "URL" ? "https://example.com/page" : "example.com"}
                spellCheck={false}
                autoComplete="off"
                className={`${smallInput} min-h-12 font-mono`}
              />
            </div>
          </div>
        ) : (
          <div className="mt-5 flex flex-wrap items-end gap-3">
            <div className="w-40">
              <label htmlFor="uuid-count" className={label}>
                How many
              </label>
              <input
                id="uuid-count"
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_COUNT}
                value={countText}
                onChange={(e) => setCountText(e.target.value)}
                className={`${smallInput} min-h-12`}
              />
            </div>
            <button
              type="button"
              className={primaryBtn}
              onClick={() => {
                setBatch((b) => b + 1);
                track(version);
              }}
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Generate
            </button>
            <p className="w-full text-xs text-[#878c8f]">Up to {MAX_COUNT.toLocaleString("en-US")} at a time, made in your browser with its secure random number generator.</p>
          </div>
        )}

        <fieldset className="mt-5">
          <legend className={label}>Format</legend>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {(
              [
                ["upper", "Uppercase"],
                ["hyphens", "Hyphens"],
                ["braces", "Braces { } (GUID style)"],
              ] as const
            ).map(([key, text]) => (
              <label key={key} className="flex items-center gap-3 text-sm text-[#d2d5d7]">
                <input type="checkbox" checked={format[key]} onChange={(e) => setFormat((f) => ({ ...f, [key]: e.target.checked }))} className="h-5 w-5 shrink-0 accent-[#e40a2d]" />
                {text}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <section className={`${panel} mt-6`} aria-labelledby="uuid-output-label">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="uuid-output-label" className="text-lg font-bold text-white">
            {ids.length === 1 ? "Your UUID" : `Your ${ids.length.toLocaleString("en-US")} UUIDs`}
          </h2>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={output} label={ids.length > 1 ? "Copy all" : "Copy"} onCopy={() => track(version)} />
            <button type="button" className={ghostBtn} onClick={download} disabled={!ids.length}>
              <Download className="w-4 h-4" aria-hidden="true" />
              Download .txt
            </button>
          </div>
        </div>
        <textarea
          readOnly
          value={output}
          aria-labelledby="uuid-output-label"
          rows={Math.min(10, Math.max(2, ids.length))}
          spellCheck={false}
          data-testid="uuid-output"
          placeholder={version === "v5" ? "Type a name to make its UUID" : ""}
          wrap="off"
          className={`${textarea.replace("text-sm", "text-xs sm:text-sm")} mt-4 min-h-24`}
        />
      </section>

      <section className={`${panel} mt-6`} aria-labelledby="uuid-check-label">
        <h2 id="uuid-check-label" className="text-lg font-bold text-white">
          Check a UUID
        </h2>
        <label htmlFor="uuid-check" className={`${label} mt-4`}>
          UUID or GUID
        </label>
        <input
          id="uuid-check"
          value={check}
          onChange={(e) => {
            setCheck(e.target.value);
            track("check");
          }}
          placeholder="018f3c1e-7a42-7cc3-98c4-dc0c0c07398f"
          spellCheck={false}
          autoComplete="off"
          className="w-full min-h-12 rounded-xl bg-black/40 border border-white/15 px-4 font-mono text-base text-white placeholder:text-[#6b7073] focus:border-[#e40a2d] focus:outline-none"
        />
        <p className={hint}>With or without hyphens, braces or urn:uuid: in front.</p>
        {inspected && !inspected.ok && (
          <p className="mt-3 text-sm text-red-300" role="alert" data-testid="uuid-check-error">
            {inspected.error}
          </p>
        )}
        {inspected?.ok && (
          <dl className="mt-4 grid gap-3 text-sm" data-testid="uuid-check-result">
            <div className="grid sm:grid-cols-[9rem_1fr] gap-1">
              <dt className="text-[#878c8f]">Valid</dt>
              <dd className="font-mono text-white break-all">{inspected.uuid}</dd>
            </div>
            <div className="grid sm:grid-cols-[9rem_1fr] gap-1">
              <dt className="text-[#878c8f]">Version</dt>
              <dd className="text-[#d2d5d7]">{inspected.versionText}</dd>
            </div>
            <div className="grid sm:grid-cols-[9rem_1fr] gap-1">
              <dt className="text-[#878c8f]">Variant</dt>
              <dd className="text-[#d2d5d7]">{inspected.variantText}</dd>
            </div>
            {inspected.time !== null && (
              <div className="grid sm:grid-cols-[9rem_1fr] gap-1">
                <dt className="text-[#878c8f]">Made at</dt>
                <dd className="text-[#d2d5d7]">
                  <span className="font-mono text-white">{isoIn(inspected.time, "UTC")}</span>
                  {isClient && <span className="block text-xs text-[#b4b8bb] mt-0.5">{readableIn(inspected.time, Intl.DateTimeFormat().resolvedOptions().timeZone)} in your time zone</span>}
                </dd>
              </div>
            )}
          </dl>
        )}
      </section>
      {output && (
        <OptionalEmailResult
          gate={gate}
          getPayload={() => ({
            summaryNote: `Here are your generated ${version.toUpperCase()} UUIDs (${ids.length}).`,
            resultText: output.slice(0, 12000),
            resultFingerprint: `uuid:${version}:${ids.length}:${output.slice(0, 64)}`,
          })}
        />
      )}
    </ToolFrame>
  );
}
