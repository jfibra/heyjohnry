"use client";

import type { ToolChromeProps } from "../ToolChrome";
import React, { useEffect, useState } from "react";
import { generatePassword, type CharSet } from "@/lib/tools/password";
import {
  ShieldAlert,
  Copy,
  Check,
  RefreshCw,
} from "lucide-react";

const SET_LABELS: { key: CharSet; label: string }[] = [
  { key: "upper", label: "Uppercase (A-Z)" },
  { key: "lower", label: "Lowercase (a-z)" },
  { key: "digits", label: "Numbers (0-9)" },
  { key: "symbols", label: "Symbols (!@#$%)" },
];

export default function PasswordGeneratorTool({ breadcrumb, heading }: ToolChromeProps) {
  const [length, setLength] = useState(18);
  const [sets, setSets] = useState<Record<CharSet, boolean>>({ upper: true, lower: true, digits: true, symbols: true });
  const [excludeLookAlikes, setExcludeLookAlikes] = useState(false);
  const [setsNotice, setSetsNotice] = useState("");
  // Empty on the server and the first client render, so the HTML matches and
  // no password is ever baked into the cached page; the browser generates it
  // with Web Crypto right after hydration.
  const [password, setPassword] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setPassword(generatePassword({ length: 18, sets: { upper: true, lower: true, digits: true, symbols: true } }))
    );
    return () => cancelAnimationFrame(frame);
  }, []);

  const generateWithParams = (l = length, s = sets, lookAlikes = excludeLookAlikes) => {
    setPassword(generatePassword({ length: l, sets: s, excludeLookAlikes: lookAlikes }));
  };

  /** Ticks or unticks a character type; the last ticked one can't be removed. */
  const toggleSet = (key: CharSet, checked: boolean) => {
    const next = { ...sets, [key]: checked };
    if (!Object.values(next).some(Boolean)) {
      setSetsNotice("Pick at least one character type.");
      return;
    }
    setSetsNotice("");
    setSets(next);
    generateWithParams(length, next);
  };

  const includeUpper = sets.upper;
  const includeLower = sets.lower;
  const includeNumbers = sets.digits;
  const includeSymbols = sets.symbols;

  const handleCopy = () => {
    navigator.clipboard.writeText(password);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getStrength = () => {
    if (length >= 16 && includeUpper && includeLower && includeNumbers && includeSymbols) {
      return { label: "Very Strong", color: "text-emerald-400 bg-emerald-950 border-emerald-800" };
    }
    if (length >= 12 && (includeUpper || includeSymbols)) {
      return { label: "Strong", color: "text-[#ff4d6a] bg-[#e40a2d]/15 border-[#e40a2d]/40" };
    }
    if (length >= 8) {
      return { label: "Moderate", color: "text-amber-400 bg-[#e40a2d]/15 border-amber-800" };
    }
    return { label: "Weak", color: "text-rose-400 bg-rose-950 border-rose-800" };
  };

  const strength = getStrength();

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
        </div>

        {/* Generator Card */}
        <div className="max-w-2xl mx-auto workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6 shadow-2xl">
          {/* Password Output Box */}
          <div className="relative">
            <div className="p-4 sm:p-5 rounded-xl bg-[#0d0d0d] border border-white/12 flex items-center justify-between gap-3">
              <span data-testid="password-output" className="text-base sm:text-xl font-bold font-mono text-white tracking-wider truncate select-all">
                {password || " "}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => generateWithParams()}
                  className="p-2.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-[#b4b8bb] hover:text-white transition-colors cursor-pointer"
                  title="Regenerate"
                  aria-label="Generate a new password"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="py-2.5 px-4 rounded-lg bg-[#e40a2d] hover:bg-[#ff1e42] text-white text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Strength Meter Bar */}
            <div className="mt-3 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="text-[#878c8f]">Security Rating:</span>
                <span className={`px-2 py-0.5 rounded-md font-bold text-[11px] border ${strength.color}`}>
                  {strength.label}
                </span>
              </div>
              <span className="text-[#878c8f] font-mono">100% Client-Side Entropy</span>
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-5 pt-4 border-t border-white/10">
            {/* Length */}
            <div>
              <div className="flex justify-between items-center text-xs mb-2">
                <label htmlFor="password-length" className="font-bold text-[#b4b8bb] uppercase tracking-wider">
                  Password Length ({length} characters)
                </label>
                <span className="font-mono font-bold text-[#f52b47]" aria-hidden="true">{length}</span>
              </div>
              <input
                id="password-length"
                type="range"
                min="8"
                max="64"
                value={length}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setLength(val);
                  generateWithParams(val);
                }}
                className="w-full h-2 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
            </div>

            {/* Character Set Toggles */}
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
                      checked={sets[key]}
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

            <label className="flex items-center gap-2 text-xs text-[#b4b8bb] cursor-pointer">
              <input
                type="checkbox"
                checked={excludeLookAlikes}
                onChange={(e) => {
                  setExcludeLookAlikes(e.target.checked);
                  generateWithParams(length, sets, e.target.checked);
                }}
                className="rounded border-white/12 bg-[#0d0d0d] text-blue-600"
              />
              <span>Leave out look-alike characters (I, l, 1, |, O, 0, o)</span>
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
