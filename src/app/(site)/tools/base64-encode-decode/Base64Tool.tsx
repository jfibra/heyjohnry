"use client";

import React, { useMemo, useRef, useState } from "react";
import { ArrowDownUp, Download, FileUp, X } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { CopyButton, ToolFrame, ghostBtn, hint, label, panel, segment, textarea } from "@/components/seo-tools/ui";
import { bytesToBase64, bytesToText, decodeBase64, encodeText, extensionFor, formatBytes, hexPreview, sniffFile } from "@/lib/tools/base64";
import { toolUse } from "@/lib/analytics/toolUse";
import { OptionalEmailResult } from "@/components/tools/OptionalEmailResult";
import type { ToolGateClientConfig } from "@/lib/gate/config";

const TOOL = "base64-encode-decode";
const MAX_FILE = 5 * 1024 * 1024;
type Mode = "encode" | "decode";

function download(bytes: Uint8Array, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Base64Tool({ breadcrumb, heading, gate }: ToolChromeProps & { gate?: ToolGateClientConfig }) {
  const [mode, setMode] = useState<Mode>("encode");
  const [text, setText] = useState("");
  const [urlSafe, setUrlSafe] = useState(false);
  const [wrap, setWrap] = useState(false);
  const [asDataUri, setAsDataUri] = useState(false);
  const [file, setFile] = useState<{ name: string; type: string; bytes: Uint8Array } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const tracked = useRef(false);
  const track = (option: string) => {
    if (tracked.current) return;
    tracked.current = true;
    toolUse(TOOL, option);
  };

  const encoded = useMemo(() => {
    if (mode !== "encode") return "";
    if (file) {
      if (asDataUri) return `data:${file.type || "application/octet-stream"};base64,${bytesToBase64(file.bytes)}`;
      return bytesToBase64(file.bytes, { urlSafe, wrap });
    }
    return text ? encodeText(text, { urlSafe, wrap }) : "";
  }, [mode, file, asDataUri, text, urlSafe, wrap]);

  const decoded = useMemo(() => (mode === "decode" && text.trim() ? decodeBase64(text) : null), [mode, text]);
  const decodedBytes = decoded?.ok ? decoded.bytes : null;
  const decodedText = decodedBytes ? bytesToText(decodedBytes) : null;
  const binary = decodedBytes !== null && decodedText === null;
  const kind = binary ? sniffFile(decodedBytes) : null;
  const mime = kind?.mime ?? (decoded?.ok ? decoded.mime : null);
  // A data: URL for decoded images (the CSP allows data: images).
  const previewUrl = useMemo(
    () => (binary && decodedBytes && mime?.startsWith("image/") ? `data:${mime};base64,${bytesToBase64(decodedBytes)}` : null),
    [binary, decodedBytes, mime]
  );

  const switchMode = (next: Mode) => {
    setMode(next);
    setFile(null);
    setFileError(null);
  };
  const swap = () => {
    const out = mode === "encode" ? encoded : decodedText;
    if (out === null) return;
    setFile(null);
    setText(out);
    setMode(mode === "encode" ? "decode" : "encode");
  };
  const pickFile = async (f: File | undefined) => {
    setFileError(null);
    if (!f) return;
    if (f.size > MAX_FILE) {
      setFileError(`${f.name} is ${formatBytes(f.size)}. Files up to 5 MB can be encoded here.`);
      return;
    }
    setFile({ name: f.name, type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) });
    track("encode-file");
  };

  const inputBytes = mode === "encode" ? (file ? file.bytes.length : new TextEncoder().encode(text).length) : 0;
  const output = mode === "encode" ? encoded : decodedText ?? "";

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <div className={panel}>
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Direction">
          <button type="button" aria-pressed={mode === "encode"} className={segment(mode === "encode")} onClick={() => switchMode("encode")}>
            Encode to Base64
          </button>
          <button type="button" aria-pressed={mode === "decode"} className={segment(mode === "decode")} onClick={() => switchMode("decode")}>
            Decode Base64
          </button>
        </div>

        <div className="mt-5">
          <label htmlFor="b64-input" className={label}>
            {mode === "encode" ? "Text to encode" : "Base64 to decode"}
          </label>
          {file ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-black/40 px-4 py-3" data-testid="b64-file">
              <span className="text-sm text-white break-all">{file.name}</span>
              <span className="text-xs text-[#878c8f]">{formatBytes(file.bytes.length)}</span>
              <button type="button" className={`${ghostBtn} ml-auto`} onClick={() => setFile(null)}>
                <X className="w-4 h-4" aria-hidden="true" />
                Remove file
              </button>
            </div>
          ) : (
            <textarea
              id="b64-input"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                if (e.target.value.trim()) track(mode);
              }}
              rows={7}
              spellCheck={false}
              autoComplete="off"
              placeholder={mode === "encode" ? "Type or paste text" : "Paste Base64 or a data: URI"}
              className={textarea}
            />
          )}
          {mode === "encode" && !file && (
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <input id="b64-file-input" type="file" className="sr-only peer" onChange={(e) => pickFile(e.target.files?.[0] ?? undefined)} />
              <label htmlFor="b64-file-input" className={`${ghostBtn} cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-[#e40a2d]`}>
                <FileUp className="w-4 h-4" aria-hidden="true" />
                Or encode a file
              </label>
              <span className="text-xs text-[#878c8f]">Images, PDFs or any file up to 5 MB</span>
            </div>
          )}
          {fileError && (
            <p className="mt-2 text-sm text-red-300" role="alert">
              {fileError}
            </p>
          )}
        </div>

        {mode === "encode" && (
          <div className="mt-4 flex flex-col gap-1">
            {file && (
              <label className="inline-flex min-h-11 items-center gap-3 text-sm text-[#d2d5d7] cursor-pointer">
                <input type="checkbox" checked={asDataUri} onChange={(e) => setAsDataUri(e.target.checked)} className="w-5 h-5 shrink-0 accent-[#e40a2d]" />
                As a data URI (data:{file.type || "application/octet-stream"};base64,…) for HTML or CSS
              </label>
            )}
            <label className="inline-flex min-h-11 items-center gap-3 text-sm text-[#d2d5d7] cursor-pointer">
              <input type="checkbox" checked={urlSafe && !asDataUri} disabled={asDataUri} onChange={(e) => setUrlSafe(e.target.checked)} className="w-5 h-5 shrink-0 accent-[#e40a2d]" />
              URL-safe Base64 (- and _ instead of + and /, no = padding)
            </label>
            <label className="inline-flex min-h-11 items-center gap-3 text-sm text-[#d2d5d7] cursor-pointer">
              <input type="checkbox" checked={wrap && !asDataUri} disabled={asDataUri} onChange={(e) => setWrap(e.target.checked)} className="w-5 h-5 shrink-0 accent-[#e40a2d]" />
              Line break every 76 characters (email format)
            </label>
          </div>
        )}
        <p className={hint}>Converted in your browser as you type. Nothing is uploaded.</p>
      </div>

      <section className={`${panel} mt-6`} aria-labelledby="b64-output-label" data-testid="b64-output-panel">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="b64-output-label" className="text-lg font-bold text-white">
            {mode === "encode" ? "Base64" : binary ? "Decoded file" : "Decoded text"}
          </h2>
          <div className="flex flex-wrap gap-2">
            {output && (mode === "encode" || decodedText !== null) && (
              <button type="button" className={ghostBtn} onClick={swap}>
                <ArrowDownUp className="w-4 h-4" aria-hidden="true" />
                {mode === "encode" ? "Decode this" : "Encode this"}
              </button>
            )}
            {output && <CopyButton text={output} label="Copy" />}
            {mode === "encode" && file && encoded && (
              <button type="button" className={ghostBtn} onClick={() => download(new TextEncoder().encode(encoded), `${file.name}.b64.txt`, "text/plain")}>
                <Download className="w-4 h-4" aria-hidden="true" />
                Download
              </button>
            )}
          </div>
        </div>

        {decoded && !decoded.ok && (
          <p className="mt-4 text-sm text-red-300" data-testid="b64-error" aria-live="polite">
            {decoded.error}
          </p>
        )}

        {binary && decodedBytes ? (
          <div className="mt-4" data-testid="b64-binary">
            <p className="text-sm text-[#d2d5d7]">
              This decodes to {kind ? `a ${kind.label}` : "binary data, not text"} ({formatBytes(decodedBytes.length)}).
            </p>
            {previewUrl && (
              // A decoded image from the visitor's own input, shown from a data: URL.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={previewUrl} alt="Preview of the decoded image" className="mt-3 max-h-64 max-w-full rounded-lg border border-white/10 bg-[repeating-conic-gradient(#2a2a2a_0%_25%,#1c1c1c_0%_50%)] [background-size:16px_16px]" />
            )}
            <p className="mt-3 font-mono text-xs text-[#878c8f] break-all">First bytes: {hexPreview(decodedBytes)}</p>
            <button
              type="button"
              className={`${ghostBtn} mt-3`}
              onClick={() => {
                download(decodedBytes, `decoded.${kind?.ext ?? extensionFor(mime)}`, mime ?? "application/octet-stream");
                toolUse(TOOL, "decode-file");
              }}
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              Download file
            </button>
          </div>
        ) : (
          <textarea
            id="b64-output"
            aria-labelledby="b64-output-label"
            value={output}
            readOnly
            rows={7}
            spellCheck={false}
            placeholder={mode === "encode" ? "The Base64 appears here." : "The decoded text appears here."}
            className={`${textarea} mt-4`}
            data-testid="b64-output"
          />
        )}
        {mode === "encode" && encoded && (
          <p className={hint} data-testid="b64-sizes">
            {formatBytes(inputBytes)} in, {encoded.length.toLocaleString("en-US")} characters of Base64 out.
          </p>
        )}
        {decoded?.ok && decoded.urlSafe && <p className={hint}>Read as URL-safe Base64.</p>}
      </section>
      {output && (
        <OptionalEmailResult
          gate={gate}
          getPayload={() => ({
            summaryNote: `Here is your Base64 ${mode === "encode" ? "encoded" : "decoded"} result.`,
            resultText: output.slice(0, 12000),
            resultFingerprint: `base64:${mode}:${output.length}:${output.slice(0, 64)}`,
          })}
        />
      )}
    </ToolFrame>
  );
}
