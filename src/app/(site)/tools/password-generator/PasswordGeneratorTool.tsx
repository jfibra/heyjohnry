"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useEffect, useRef, useState } from "react";
import {
  ATTACKS,
  CHAR_SETS,
  activeSets,
  cleanSymbols,
  crackSeconds,
  formatDuration,
  generatePassphrase,
  generatePassword,
  generatePin,
  passphraseEntropyBits,
  passwordEntropyBits,
  strengthFromBits,
  type CharSet,
  type StrengthLabel,
} from "@/lib/tools/password";
import { ShieldAlert, Copy, Check, RefreshCw, ListOrdered } from "lucide-react";

// The checker's word lists (zxcvbn-ts) load only when someone types in it.
import PasswordCheck from "./PasswordCheck";

type Mode = "password" | "passphrase" | "pin";

const MODES: { mode: Mode; label: string }[] = [
  { mode: "password", label: "Password" },
  { mode: "passphrase", label: "Passphrase" },
  { mode: "pin", label: "PIN" },
];

const SET_LABELS: { key: CharSet; label: string }[] = [
  { key: "upper", label: "Uppercase (A-Z)" },
  { key: "lower", label: "Lowercase (a-z)" },
  { key: "digits", label: "Numbers (0-9)" },
  { key: "symbols", label: "Symbols (!@#$%)" },
];

const SEPARATORS = [
  { value: "-", label: "Hyphen" },
  { value: " ", label: "Space" },
  { value: ".", label: "Period" },
  { value: "_", label: "Underscore" },
];

const EFF_WORDS = 7776;

interface Settings {
  mode: Mode;
  length: number;
  sets: Record<CharSet, boolean>;
  excludeLookAlikes: boolean;
  symbols: string;
  words: number;
  separator: string;
  capitalize: boolean;
  addNumber: boolean;
  pinLength: number;
}

const DEFAULTS: Settings = {
  mode: "password",
  length: 18,
  sets: { upper: true, lower: true, digits: true, symbols: true },
  excludeLookAlikes: false,
  symbols: CHAR_SETS.symbols,
  words: 5,
  separator: "-",
  capitalize: false,
  addNumber: false,
  pinLength: 6,
};

const RATING_STYLE: Record<StrengthLabel, string> = {
  "Very Strong": "text-emerald-400 bg-emerald-950 border-emerald-800",
  Strong: "text-[#ff4d6a] bg-[#e40a2d]/15 border-[#e40a2d]/40",
  Moderate: "text-amber-400 bg-[#e40a2d]/15 border-amber-800",
  Weak: "text-rose-400 bg-rose-950 border-rose-800",
};

const passwordOptions = (s: Settings) => ({
  length: s.length,
  sets: s.sets,
  excludeLookAlikes: s.excludeLookAlikes,
  customSymbols: cleanSymbols(s.symbols).chars,
});

/** A new secret for these settings, or null when it can't be made yet. */
function make(s: Settings, wordlist: readonly string[] | null): string | null {
  if (s.mode === "pin") return generatePin(s.pinLength);
  if (s.mode === "passphrase") {
    return wordlist ? generatePassphrase({ words: s.words, separator: s.separator, capitalize: s.capitalize, addNumber: s.addNumber }, wordlist) : null;
  }
  return activeSets(passwordOptions(s)).length ? generatePassword(passwordOptions(s)) : null;
}

function entropyOf(s: Settings): number {
  if (s.mode === "pin") return s.pinLength * Math.log2(10);
  if (s.mode === "passphrase") return passphraseEntropyBits({ words: s.words, addNumber: s.addNumber }, EFF_WORDS);
  const sets = activeSets(passwordOptions(s));
  return passwordEntropyBits(Math.max(s.length, sets.length), sets.map((set) => set.length));
}

export default function PasswordGeneratorTool({ breadcrumb, heading }: ToolChromeProps) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [wordlist, setWordlist] = useState<readonly string[] | null>(null);
  const [setsNotice, setSetsNotice] = useState("");
  // Empty on the server and the first client render, so the HTML matches and
  // no password is ever baked into the cached page; the browser generates it
  // with Web Crypto right after hydration.
  const [secret, setSecret] = useState("");
  const [batch, setBatch] = useState<string[]>([]);
  const [copied, setCopied] = useState<number | null>(null);
  const latest = useRef({ settings: DEFAULTS, batchOpen: false });

  useEffect(() => {
    const frame = requestAnimationFrame(() => setSecret(make(DEFAULTS, null) ?? ""));
    return () => cancelAnimationFrame(frame);
  }, []);

  const regenerate = (s: Settings, list: readonly string[] | null, withBatch: boolean) => {
    const value = make(s, list);
    if (value !== null) setSecret(value);
    if (withBatch) {
      const many = Array.from({ length: 10 }, () => make(s, list)).filter((v): v is string => v !== null);
      setBatch(many);
    }
  };

  const loadWordlist = () => {
    import("@/lib/tools/eff-large-wordlist").then(({ EFF_LARGE_WORDLIST }) => {
      setWordlist(EFF_LARGE_WORDLIST);
      const { settings: now, batchOpen } = latest.current;
      if (now.mode === "passphrase") regenerate(now, EFF_LARGE_WORDLIST, batchOpen);
    });
  };

  /** Applies a settings change and makes a new secret (and a new list of 10, if shown). */
  const apply = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    latest.current = { settings: next, batchOpen: batch.length > 0 };
    if (next.mode === "passphrase" && !wordlist) loadWordlist();
    regenerate(next, wordlist, batch.length > 0);
  };

  /** Ticks or unticks a character type; the last ticked one can't be removed. */
  const toggleSet = (key: CharSet, checked: boolean) => {
    const sets = { ...settings.sets, [key]: checked };
    if (!Object.values(sets).some(Boolean)) {
      setSetsNotice("Pick at least one character type.");
      return;
    }
    setSetsNotice("");
    apply({ sets });
  };

  const copy = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopied(index);
    setTimeout(() => setCopied((c) => (c === index ? null : c)), 2000);
  };

  const generateTen = () => {
    latest.current = { settings, batchOpen: true };
    regenerate(settings, wordlist, true);
  };

  const { mode } = settings;
  const symbolCheck = cleanSymbols(settings.symbols);
  const symbolsEmpty = mode === "password" && settings.sets.symbols && !symbolCheck.chars;
  const bits = entropyOf(settings);
  const rating = strengthFromBits(bits);
  const unitLabel = mode === "passphrase" ? "passphrase" : mode === "pin" ? "PIN" : "password";

  const segment = (active: boolean) =>
    `flex-1 py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
      active ? "bg-[#e40a2d] text-white border-[#e40a2d]" : "bg-[#191919] text-[#b4b8bb] border-white/10 hover:text-white"
    }`;
  const sliderLabel = "font-bold text-[#b4b8bb] uppercase tracking-wider";

  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {breadcrumb}

        {/* Header */}
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-950/60 border border-violet-800/80 text-violet-400 text-xs font-semibold mb-3">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Hardware Cryptographic Entropy</span>
          </div>
          {heading}
          <p className="mt-3 text-xs font-medium text-emerald-300/90" data-testid="security-never-sent-note">
            For your security, results from this tool are never sent or stored.
          </p>
        </div>

        {/* Generator Card */}
        <div className="max-w-2xl mx-auto workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6 shadow-2xl">
          <div role="group" aria-label="What to generate" className="flex gap-2">
            {MODES.map((m) => (
              <button key={m.mode} type="button" aria-pressed={mode === m.mode} onClick={() => apply({ mode: m.mode })} className={segment(mode === m.mode)}>
                {m.label}
              </button>
            ))}
          </div>

          {/* Output */}
          <div className="relative">
            <div className="p-4 sm:p-5 rounded-xl bg-[#0d0d0d] border border-white/12 flex items-center justify-between gap-3">
              <span data-testid="password-output" className="text-base sm:text-xl font-bold font-mono text-white tracking-wider wrap-anywhere select-all min-w-0">
                {secret || " "}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => regenerate(settings, wordlist, false)}
                  className="p-2.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-[#b4b8bb] hover:text-white transition-colors cursor-pointer"
                  title="Regenerate"
                  aria-label={`Generate a new ${unitLabel}`}
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => copy(secret, -1)}
                  disabled={!secret}
                  className="py-2.5 px-4 rounded-lg bg-[#e40a2d] hover:bg-[#ff1e42] disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied === -1 ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copied === -1 ? "Copied!" : "Copy"}</span>
                </button>
              </div>
            </div>

            {/* Strength */}
            <div className="mt-3 space-y-2 text-xs" data-testid="password-strength">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[#878c8f]">Security Rating:</span>
                  <span className={`px-2 py-0.5 rounded-md font-bold text-[11px] border ${RATING_STYLE[rating]}`}>{rating}</span>
                </div>
                <span className="text-[#b4b8bb] font-mono">{Math.floor(bits)} bits of entropy</span>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {ATTACKS.map((a) => (
                  <div key={a.id} className="p-2.5 rounded-lg bg-[#0d0d0d] border border-white/10" title={a.detail}>
                    <dt className="text-[#878c8f]">{a.label}</dt>
                    <dd className="text-white font-semibold mt-0.5">{formatDuration(crackSeconds(bits, a.perSecond))}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-[#878c8f]">
                Average time to guess it at 10 billion, 10,000 and 100-an-hour guesses. Estimates assume the attacker knows how it was made.
                {mode === "pin" && " A PIN is only safe where the bank or device locks after a few wrong tries."}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-5 pt-4 border-t border-white/10">
            {mode === "password" && (
              <>
                <div>
                  <div className="flex justify-between items-center text-xs mb-2">
                    <label htmlFor="password-length" className={sliderLabel}>
                      Password Length ({settings.length} characters)
                    </label>
                    <span className="font-mono font-bold text-[#ff4d6a]" aria-hidden="true">
                      {settings.length}
                    </span>
                  </div>
                  <input
                    id="password-length"
                    type="range"
                    min="8"
                    max="64"
                    value={settings.length}
                    onChange={(e) => apply({ length: Number(e.target.value) })}
                    className="w-full h-2 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                </div>

                <fieldset aria-describedby="password-sets-notice">
                  <legend className="sr-only">Character types</legend>
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    {SET_LABELS.map(({ key, label }) => (
                      <label
                        key={key}
                        className="flex items-center gap-2 p-3 rounded-xl bg-[#191919] border border-white/10 text-xs text-[#b4b8bb] cursor-pointer hover:border-white/12"
                      >
                        <input
                          type="checkbox"
                          checked={settings.sets[key]}
                          onChange={(e) => toggleSet(key, e.target.checked)}
                          className="rounded border-white/12 bg-[#0d0d0d] text-blue-600"
                        />
                        <span>{label}</span>
                      </label>
                    ))}
                  </div>
                  <p id="password-sets-notice" aria-live="polite" className="mt-2 min-h-4 text-xs font-semibold text-amber-300">
                    {setsNotice}
                  </p>
                </fieldset>

                {settings.sets.symbols && (
                  <div>
                    <label htmlFor="password-symbols" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
                      Symbols to use
                    </label>
                    <div className="flex gap-2">
                      <input
                        id="password-symbols"
                        type="text"
                        value={settings.symbols}
                        onChange={(e) => apply({ symbols: e.target.value })}
                        spellCheck={false}
                        autoComplete="off"
                        aria-describedby="password-symbols-help"
                        aria-invalid={symbolsEmpty ? true : undefined}
                        className={`flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#191919] border text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none ${symbolsEmpty ? "border-rose-700" : "border-white/12"}`}
                      />
                      <button
                        type="button"
                        onClick={() => apply({ symbols: CHAR_SETS.symbols })}
                        className="px-3 py-2 rounded-xl bg-[#222222] hover:bg-slate-700 text-xs font-semibold text-[#b4b8bb] hover:text-white cursor-pointer"
                      >
                        Reset
                      </button>
                    </div>
                    <p id="password-symbols-help" aria-live="polite" className={`mt-1 text-xs ${symbolsEmpty || symbolCheck.dropped.length ? "text-amber-300" : "text-[#878c8f]"}`}>
                      {symbolsEmpty
                        ? "Type at least one symbol, or untick Symbols."
                        : symbolCheck.dropped.length
                          ? `Left out ${symbolCheck.dropped.join(" ")}: only symbols on a standard keyboard can be used.`
                          : "Match the symbols a site allows. Only keyboard symbols are used."}
                    </p>
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs text-[#b4b8bb] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.excludeLookAlikes}
                    onChange={(e) => apply({ excludeLookAlikes: e.target.checked })}
                    className="rounded border-white/12 bg-[#0d0d0d] text-blue-600"
                  />
                  <span>Leave out look-alike characters (I, l, 1, |, O, 0, o)</span>
                </label>
              </>
            )}

            {mode === "passphrase" && (
              <>
                <div>
                  <div className="flex justify-between items-center text-xs mb-2">
                    <label htmlFor="passphrase-words" className={sliderLabel}>
                      Number of words ({settings.words})
                    </label>
                    <span className="font-mono font-bold text-[#ff4d6a]" aria-hidden="true">
                      {settings.words}
                    </span>
                  </div>
                  <input
                    id="passphrase-words"
                    type="range"
                    min="4"
                    max="8"
                    value={settings.words}
                    onChange={(e) => apply({ words: Number(e.target.value) })}
                    className="w-full h-2 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-blue-600"
                  />
                </div>
                <div>
                  <div id="passphrase-separator-label" className="block text-xs font-semibold text-[#b4b8bb] mb-2">
                    Between words
                  </div>
                  <div role="group" aria-labelledby="passphrase-separator-label" className="flex gap-2">
                    {SEPARATORS.map((sep) => (
                      <button
                        key={sep.label}
                        type="button"
                        aria-pressed={settings.separator === sep.value}
                        onClick={() => apply({ separator: sep.value })}
                        className={segment(settings.separator === sep.value)}
                      >
                        {sep.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="flex items-center gap-2 p-3 rounded-xl bg-[#191919] border border-white/10 text-xs text-[#b4b8bb] cursor-pointer">
                    <input type="checkbox" checked={settings.capitalize} onChange={(e) => apply({ capitalize: e.target.checked })} className="rounded" />
                    <span>Capitalize each word</span>
                  </label>
                  <label className="flex items-center gap-2 p-3 rounded-xl bg-[#191919] border border-white/10 text-xs text-[#b4b8bb] cursor-pointer">
                    <input type="checkbox" checked={settings.addNumber} onChange={(e) => apply({ addNumber: e.target.checked })} className="rounded" />
                    <span>Add a number</span>
                  </label>
                </div>
                <p className="text-xs text-[#878c8f]">
                  Words are picked at random from the{" "}
                  <a href="https://www.eff.org/dice" target="_blank" rel="noopener noreferrer" className="underline hover:text-white">
                    EFF Long Wordlist
                  </a>{" "}
                  (7,776 words, CC BY 3.0 US), about 12.9 bits each.
                </p>
              </>
            )}

            {mode === "pin" && (
              <div>
                <div className="flex justify-between items-center text-xs mb-2">
                  <label htmlFor="pin-length" className={sliderLabel}>
                    PIN Length ({settings.pinLength} digits)
                  </label>
                  <span className="font-mono font-bold text-[#ff4d6a]" aria-hidden="true">
                    {settings.pinLength}
                  </span>
                </div>
                <input
                  id="pin-length"
                  type="range"
                  min="4"
                  max="12"
                  value={settings.pinLength}
                  onChange={(e) => apply({ pinLength: Number(e.target.value) })}
                  className="w-full h-2 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-blue-600"
                />
              </div>
            )}

            <button
              type="button"
              onClick={generateTen}
              className="w-full py-2.5 rounded-xl bg-[#222222] hover:bg-slate-700 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <ListOrdered className="w-4 h-4" aria-hidden="true" />
              Generate 10 {mode === "pin" ? "PINs" : `${unitLabel}s`}
            </button>
            {batch.length > 0 && (
              <ol className="space-y-1.5" data-testid="password-batch" aria-label={`10 ${unitLabel}s`}>
                {batch.map((value, i) => (
                  <li key={`${i}-${value}`} className="flex items-center gap-2 p-2.5 rounded-lg bg-[#0d0d0d] border border-white/10">
                    <span className="text-[11px] text-[#878c8f] font-mono w-5 shrink-0">{i + 1}.</span>
                    <span className="flex-1 min-w-0 font-mono text-sm text-white wrap-anywhere select-all">{value}</span>
                    <button
                      type="button"
                      onClick={() => copy(value, i)}
                      aria-label={`Copy ${unitLabel} ${i + 1}`}
                      className="p-1.5 rounded-md text-[#b4b8bb] hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      {copied === i ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <PasswordCheck />
      </div>
    </div>
  );
}
