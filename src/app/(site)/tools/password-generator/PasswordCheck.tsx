"use client";

import React, { useRef, useState } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import type { ZxcvbnResult } from "@/lib/tools/zxcvbn-check";

const SCORES = [
  { label: "Very weak", bar: "bg-rose-500", text: "text-rose-300" },
  { label: "Weak", bar: "bg-orange-500", text: "text-orange-300" },
  { label: "Fair", bar: "bg-amber-400", text: "text-amber-300" },
  { label: "Strong", bar: "bg-lime-400", text: "text-lime-300" },
  { label: "Very strong", bar: "bg-emerald-400", text: "text-emerald-300" },
] as const;

type Checker = (password: string) => ZxcvbnResult;

/**
 * Checks a password the visitor types with zxcvbn-ts, in the browser. The
 * library (about 1 MB of word lists) loads only when they start typing.
 * Nothing typed here is sent, stored or put in the address.
 */
export default function PasswordCheck() {
  const [value, setValue] = useState("");
  const [visible, setVisible] = useState(false);
  const [result, setResult] = useState<ZxcvbnResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const checker = useRef<Checker | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const run = (password: string) => {
    if (!password) return setResult(null);
    if (checker.current) return setResult(checker.current(password));
    setLoading(true);
    import("@/lib/tools/zxcvbn-check")
      .then((m) => {
        checker.current = m.checkPassword;
        setFailed(false);
        // Check whatever is in the box now, not what was typed when loading started.
        const latest = inputRef.current?.value ?? password;
        setResult(latest ? m.checkPassword(latest) : null);
      })
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };

  const onChange = (next: string) => {
    setValue(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => run(next), checker.current ? 120 : 0);
  };

  const score = result ? SCORES[result.score] : null;

  return (
    <section aria-labelledby="password-check-title" className="max-w-2xl mx-auto mt-8 workshop-panel p-6 sm:p-8 rounded-2xl border border-white/10 space-y-4">
      <div>
        <h2 id="password-check-title" className="text-base font-bold text-white flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#e40a2d]" aria-hidden="true" />
          Check a password you already use
        </h2>
        <p className="mt-1 text-xs text-[#b4b8bb]">
          Checked in your browser with the open-source zxcvbn-ts library, which looks for common passwords, names, words, dates,
          keyboard patterns and repeats. What you type isn&apos;t sent, saved or logged.
        </p>
      </div>
      <div className="relative">
        <label htmlFor="password-check" className="sr-only">
          Password to check
        </label>
        <input
          ref={inputRef}
          id="password-check"
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          data-lpignore="true"
          data-1p-ignore="true"
          placeholder="Type a password to check it"
          maxLength={256}
          className="w-full pl-4 pr-12 py-3 rounded-xl bg-[#0d0d0d] border border-white/12 text-sm text-white font-mono focus:border-[#e40a2d] focus:outline-none"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-[#b4b8bb] hover:text-white cursor-pointer"
        >
          {visible ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
        </button>
      </div>

      <div aria-live="polite" className="space-y-3 text-xs">
        {loading && <p className="text-[#b4b8bb]">Loading the checker…</p>}
        {failed && <p className="text-rose-300">The checker couldn&apos;t load. Check your connection and type again.</p>}
        {result && score && value && (
          <div className="space-y-3" data-testid="password-check-result">
            <div className="flex items-center gap-3">
              <div className="flex gap-1 flex-1" aria-hidden="true">
                {SCORES.map((s, i) => (
                  <span key={s.label} className={`h-1.5 flex-1 rounded-full ${i <= result.score ? score.bar : "bg-white/10"}`} />
                ))}
              </div>
              <span className={`font-bold ${score.text}`}>
                {score.label} ({result.score} of 4)
              </span>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  ["Fast offline attack", result.crackTimes.offlineFastHashingXPerSecond.display],
                  ["Slow hash such as bcrypt", result.crackTimes.offlineSlowHashingXPerSecond.display],
                  ["Online, rate-limited", result.crackTimes.onlineThrottlingXPerHour.display],
                ] as const
              ).map(([label, time]) => (
                <div key={label} className="p-3 rounded-lg bg-[#0d0d0d] border border-white/10">
                  <dt className="text-[#878c8f]">{label}</dt>
                  <dd className="text-white font-semibold mt-0.5">{time}</dd>
                </div>
              ))}
            </dl>
            <p className="text-[#878c8f]">
              About 10<sup>{Math.round(result.guessesLog10)}</sup> guesses to find it.
            </p>
            {result.feedback.warning && <p className="text-amber-300 font-semibold">{result.feedback.warning}</p>}
            {result.feedback.suggestions.length > 0 && (
              <ul className="list-disc pl-5 text-[#b4b8bb] space-y-0.5">
                {result.feedback.suggestions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
