"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldAlert,
  Copy,
  Check,
  RefreshCw,
} from "lucide-react";

function createPassword(
  len: number,
  upper: boolean,
  lower: boolean,
  nums: boolean,
  syms: boolean
) {
  let chars = "";
  if (upper) chars += "ABCDEFGHJKLMNPQRSTUVWXYZ";
  if (lower) chars += "abcdefghijkmnopqrstuvwxyz";
  if (nums) chars += "23456789";
  if (syms) chars += "!@#$%^&*()_+~`|}{[]:;?><,./-=";
  if (!chars) chars = "abcdefghijkmnopqrstuvwxyz";

  const array = new Uint32Array(len);
  if (typeof window !== "undefined" && window.crypto) {
    window.crypto.getRandomValues(array);
  }

  let generated = "";
  for (let i = 0; i < len; i++) {
    generated += chars[array[i] % chars.length];
  }
  return generated;
}

export default function PasswordGeneratorPage() {
  const [length, setLength] = useState(18);
  const [includeUpper, setIncludeUpper] = useState(true);
  const [includeLower, setIncludeLower] = useState(true);
  const [includeNumbers, setIncludeNumbers] = useState(true);
  const [includeSymbols, setIncludeSymbols] = useState(true);
  // Empty on the server and the first client render, so the HTML matches and
  // no password is ever baked into the cached page; the browser generates it
  // with Web Crypto right after hydration.
  const [password, setPassword] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      setPassword(createPassword(18, true, true, true, true))
    );
    return () => cancelAnimationFrame(frame);
  }, []);

  const generateWithParams = (
    l = length,
    u = includeUpper,
    low = includeLower,
    n = includeNumbers,
    s = includeSymbols
  ) => {
    setPassword(createPassword(l, u, low, n, s));
  };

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
      return { label: "Strong", color: "text-[#e40a2d] bg-[#e40a2d]/15 border-[#e40a2d]/40" };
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
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#878c8f] mb-6 font-mono">
          <Link href="/tools" className="hover:text-[#e40a2d] transition-colors">
            Tools
          </Link>
          <span>/</span>
          <span className="text-slate-200">Password Generator</span>
        </div>

        {/* Header */}
        <div className="max-w-3xl mb-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-violet-950/60 border border-violet-800/80 text-violet-400 text-xs font-semibold mb-3">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>Hardware Cryptographic Entropy</span>
          </div>
          <h1 className="font-heavy text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-3 leading-tight">
            Free <span className="text-gradient-neon">Secure Password Generator</span>
          </h1>
          <p className="text-base text-[#b4b8bb] leading-relaxed">
            Generate cryptographically secure passwords and passphrases in your browser with hardware entropy.
          </p>
        </div>

        {/* Generator Card */}
        <div className="max-w-2xl mx-auto workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-6 shadow-2xl">
          {/* Password Output Box */}
          <div className="relative">
            <div className="p-4 sm:p-5 rounded-xl bg-[#0d0d0d] border border-white/12 flex items-center justify-between gap-3">
              <span className="text-base sm:text-xl font-bold font-mono text-white tracking-wider truncate select-all">
                {password || " "}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => generateWithParams()}
                  className="p-2.5 rounded-lg bg-[#222222] hover:bg-slate-700 text-[#b4b8bb] hover:text-white transition-colors cursor-pointer"
                  title="Regenerate"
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
              <span className="text-slate-500 font-mono">100% Client-Side Entropy</span>
            </div>
          </div>

          {/* Controls */}
          <div className="space-y-5 pt-4 border-t border-white/10">
            {/* Length */}
            <div>
              <div className="flex justify-between items-center text-xs mb-2">
                <span className="font-bold text-[#b4b8bb] uppercase tracking-wider">
                  Password Length ({length} characters)
                </span>
                <span className="font-mono font-bold text-[#e40a2d]">{length}</span>
              </div>
              <input
                type="range"
                min="8"
                max="64"
                value={length}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setLength(val);
                  generateWithParams(val, includeUpper, includeLower, includeNumbers, includeSymbols);
                }}
                className="w-full h-2 bg-[#222222] rounded-lg appearance-none cursor-pointer accent-blue-600"
              />
            </div>

            {/* Character Set Toggles */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#191919] border border-white/10 text-xs text-[#b4b8bb] cursor-pointer hover:border-white/12">
                <input
                  type="checkbox"
                  checked={includeUpper}
                  onChange={(e) => {
                    setIncludeUpper(e.target.checked);
                    generateWithParams(length, e.target.checked, includeLower, includeNumbers, includeSymbols);
                  }}
                  className="rounded border-white/12 bg-[#0d0d0d] text-blue-600"
                />
                <span>Uppercase (A-Z)</span>
              </label>

              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#191919] border border-white/10 text-xs text-[#b4b8bb] cursor-pointer hover:border-white/12">
                <input
                  type="checkbox"
                  checked={includeLower}
                  onChange={(e) => {
                    setIncludeLower(e.target.checked);
                    generateWithParams(length, includeUpper, e.target.checked, includeNumbers, includeSymbols);
                  }}
                  className="rounded border-white/12 bg-[#0d0d0d] text-blue-600"
                />
                <span>Lowercase (a-z)</span>
              </label>

              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#191919] border border-white/10 text-xs text-[#b4b8bb] cursor-pointer hover:border-white/12">
                <input
                  type="checkbox"
                  checked={includeNumbers}
                  onChange={(e) => {
                    setIncludeNumbers(e.target.checked);
                    generateWithParams(length, includeUpper, includeLower, e.target.checked, includeSymbols);
                  }}
                  className="rounded border-white/12 bg-[#0d0d0d] text-blue-600"
                />
                <span>Numbers (0-9)</span>
              </label>

              <label className="flex items-center gap-2 p-3 rounded-xl bg-[#191919] border border-white/10 text-xs text-[#b4b8bb] cursor-pointer hover:border-white/12">
                <input
                  type="checkbox"
                  checked={includeSymbols}
                  onChange={(e) => {
                    setIncludeSymbols(e.target.checked);
                    generateWithParams(length, includeUpper, includeLower, includeNumbers, e.target.checked);
                  }}
                  className="rounded border-white/12 bg-[#0d0d0d] text-blue-600"
                />
                <span>Symbols (!@#$%)</span>
              </label>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
