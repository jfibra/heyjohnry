"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { ShieldAlert } from "lucide-react";
import type { ToolChromeProps } from "../ToolChrome";
import { CopyButton, ToolFrame, ghostBtn, hint, label, panel, textarea } from "@/components/seo-tools/ui";
import { claimRows, decodeJwt, describeAlg, exampleToken, timeState, type TimeState } from "@/lib/tools/jwt";
import { toolUse } from "@/lib/analytics/toolUse";

const TOOL = "jwt-decoder";
const PART_COLORS = ["text-[#ff6b81]", "text-[#c792ea]", "text-[#5fd3c6]", "text-[#ffcb6b]", "text-[#82aaff]"];
const STATE_STYLE: Record<TimeState, string> = {
  valid: "border-emerald-400/30 bg-emerald-400/10 text-emerald-200",
  expired: "border-red-400/30 bg-red-400/10 text-red-200",
  "not-yet": "border-amber-400/30 bg-amber-400/10 text-amber-200",
  "no-expiry": "border-white/15 bg-white/5 text-[#d2d5d7]",
};

function JsonBlock({ title, value, id }: { title: string; value: string; id: string }) {
  return (
    <section className={panel} aria-labelledby={id}>
      <div className="flex items-center justify-between gap-3">
        <h2 id={id} className="text-lg font-bold text-white">
          {title}
        </h2>
        <CopyButton text={value} label="Copy" />
      </div>
      <pre className="mt-4 overflow-x-auto rounded-xl bg-black/40 border border-white/10 p-4 font-mono text-sm leading-relaxed text-[#e6e8e9]" data-testid={id}>
        {value}
      </pre>
    </section>
  );
}

export default function JwtDecoderTool({ breadcrumb, heading }: ToolChromeProps) {
  const [text, setText] = useState("");
  // The current time, refreshed every 30 s so "expires in…" stays right.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const tracked = useRef(false);

  const result = useMemo(() => (text.trim() ? decodeJwt(text) : null), [text]);
  const token = result?.ok ? result.token : null;
  useEffect(() => {
    if (!token || tracked.current) return;
    tracked.current = true;
    toolUse(TOOL, token.kind === "jwe" ? "jwe" : token.alg ?? "unknown");
  }, [token]);

  const rows = token?.payload ? claimRows(token.payload, now) : [];
  const status = token?.kind === "jws" ? timeState(token.payload, now) : null;

  return (
    <ToolFrame breadcrumb={breadcrumb} heading={heading}>
      <div className={panel}>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-2">
          <label htmlFor="jwt-input" className={`${label} mb-0`}>
            Token
          </label>
          <button type="button" className={ghostBtn} onClick={() => setText(exampleToken(Date.now()))}>
            Try an example
          </button>
        </div>
        <textarea
          id="jwt-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={5}
          spellCheck={false}
          autoComplete="off"
          placeholder="eyJhbGciOi…"
          className={`${textarea} min-h-32 break-all`}
        />
        <p className={hint} data-testid="security-never-sent-note">
          Decoded in your browser. For your security, results from this tool are never sent or stored.
        </p>
        {result && !result.ok && (
          <p className="mt-3 text-sm text-red-300" data-testid="jwt-error" aria-live="polite">
            {result.error}
          </p>
        )}
        {token && (
          <p className="mt-4 font-mono text-sm break-all leading-relaxed" data-testid="jwt-parts" aria-label="The token split into its parts">
            {token.parts.map((p, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span className="text-[#878c8f]">.</span>}
                <span className={PART_COLORS[i % PART_COLORS.length]}>{p}</span>
              </React.Fragment>
            ))}
          </p>
        )}
      </div>

      {token && (
        <div className="mt-6 grid gap-6">
          {status && (
            <p className={`rounded-xl border px-4 py-3 text-sm font-semibold ${STATE_STYLE[status.state]}`} data-testid="jwt-status" data-state={status.state} aria-live="polite">
              {status.text}
            </p>
          )}
          {token.kind === "jwe" && (
            <p className="rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm text-[#d2d5d7]" data-testid="jwt-jwe">
              This is an encrypted token (JWE). Only its header can be read; the contents need the recipient&apos;s key.
            </p>
          )}
          {token.alg === "none" && (
            <p className="flex items-start gap-3 rounded-xl border border-red-400/30 bg-red-400/10 px-4 py-3 text-sm text-red-200" data-testid="jwt-none">
              <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
              This token is unsigned (alg &quot;none&quot;). Anyone could have written it, so a server should never accept it.
            </p>
          )}

          <JsonBlock title="Header" id="jwt-header" value={JSON.stringify(token.header, null, 2)} />
          <p className="-mt-3 text-sm text-[#b4b8bb]" data-testid="jwt-alg">
            <span className="font-semibold text-white">{token.alg ?? "No alg"}</span>: {describeAlg(token.alg)}
          </p>

          {token.payload && <JsonBlock title="Payload" id="jwt-payload" value={JSON.stringify(token.payload, null, 2)} />}
          {token.payloadText !== null && <JsonBlock title="Payload (not JSON)" id="jwt-payload" value={token.payloadText} />}

          {rows.length > 0 && (
            <section className={panel} aria-labelledby="jwt-claims-label">
              <h2 id="jwt-claims-label" className="text-lg font-bold text-white">
                Standard claims
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-sm" data-testid="jwt-claims">
                  <caption className="sr-only">The token&apos;s registered claims and what they mean</caption>
                  <thead>
                    <tr className="text-left text-[#878c8f]">
                      <th scope="col" className="py-2 pr-4 font-semibold">
                        Claim
                      </th>
                      <th scope="col" className="py-2 pr-4 font-semibold">
                        Value
                      </th>
                      <th scope="col" className="py-2 font-semibold">
                        Meaning
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.claim} className="border-t border-white/5 align-top" data-claim={r.claim}>
                        <td className="py-2 pr-4 font-mono text-white">{r.claim}</td>
                        <td className="py-2 pr-4 text-[#d2d5d7]">
                          <span className="font-mono break-all">{r.value}</span>
                          {r.iso && (
                            <span className="block text-xs text-[#b4b8bb] mt-1">
                              {new Date(r.iso).toLocaleString()} ({r.relative})
                            </span>
                          )}
                        </td>
                        <td className="py-2 text-[#b4b8bb]">{r.meaning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {token.kind === "jws" && (
            <section className={panel} aria-labelledby="jwt-sig-label">
              <h2 id="jwt-sig-label" className="text-lg font-bold text-white">
                Signature
              </h2>
              <p className="mt-3 font-mono text-sm break-all text-[#5fd3c6]">{token.parts[2] || "(empty)"}</p>
              <p className={hint}>
                This decoder doesn&apos;t check the signature: that needs the secret or public key, and must happen on your server. A decoded token tells you what it says, not that it&apos;s genuine.
              </p>
            </section>
          )}
        </div>
      )}
    </ToolFrame>
  );
}
