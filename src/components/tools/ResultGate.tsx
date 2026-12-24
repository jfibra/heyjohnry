"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Lock, Mail, CheckCircle2, Loader2, AlertCircle } from "lucide-react";
import { GATE_DEFAULTS, getToolGateSpec, NEVER_GATED_SLUGS, type GateMode } from "@/lib/gate/config";
import { track } from "@/lib/analytics/browser";

function trackGateEvent(
  event: "result_teaser_view" | "result_unlock_submit" | "result_email_sent",
  toolName: string,
  group: string
) {
  track(event, { category: "tools", label: `${toolName}:${group}` });
  if (typeof window !== "undefined") {
    const w = window as unknown as { dataLayer?: Record<string, unknown>[] };
    w.dataLayer?.push({ event, tool_name: toolName, group });
  }
}

export interface GateUnlockPayload {
  /** URL metadata (Group A URL checkers & link-shortener) */
  checkedUrl?: string;
  checkedDomain?: string;
  headline?: string;
  score?: number;
  grade?: string;
  categoryScores?: { label: string; score: number }[];
  counts?: { critical: number; warning: number; passed: number };
  topFixes?: { severity: "critical" | "warning" | "info" | "pass"; title: string; found?: string; why?: string; fix?: string }[];
  issues?: { severity: "critical" | "warning" | "info" | "pass"; title: string; found?: string; why?: string; fix?: string }[];
  passedSummary?: string[];
  webVitals?: { label: string; value: string; status?: "good" | "needs-improvement" | "poor" }[];
  shareUrl?: string;
  sharePayload?: Record<string, unknown>;
  includePdf?: boolean;
  csv?: { filename: string; headers: string[]; rows: (string | number | null)[][] };
  /** Group B / C email payload */
  summaryNote?: string;
  resultText?: string;
  attachments?: { filename: string; contentType: string; base64?: string; text?: string }[];
  resultFingerprint?: string;
  sendEmail?: boolean;
}

export interface ResultGateProps {
  tool: string;
  mode?: GateMode;
  heading?: string;
  buttonText?: string;
  /** Real section headings shown in the locked preview (Group A). */
  lockedSectionHeadings?: string[];
  /** Called right before sending the unlock request to gather the latest result payload. */
  getPayload?: () => GateUnlockPayload | Promise<GateUnlockPayload>;
  /** Fires when unlocked (either via form submit or 30-day cookie). */
  onUnlocked?: (info: { viaCookie: boolean; emailSent: boolean }) => void;
  /** Locked content — NEVER rendered in the DOM before unlock when mode === "required". */
  children?: React.ReactNode;
  className?: string;
}

/**
 * Shared email gate component for heyjohnry.com tools.
 * - mode="off": renders children directly (no gate).
 * - mode="required": hides children from the DOM until unlocked (or valid 30-day cookie).
 * - mode="optional": renders children freely + shows a compact "Email me this result" card below.
 */
export function ResultGate({
  tool,
  mode,
  heading,
  buttonText,
  lockedSectionHeadings,
  getPayload,
  onUnlocked,
  children,
  className = "",
}: ResultGateProps) {
  const spec = getToolGateSpec(tool);
  const effectiveMode: GateMode = NEVER_GATED_SLUGS.has(spec.slug)
    ? "off"
    : mode ?? spec.defaultMode;

  const [checkingCookie, setCheckingCookie] = useState(effectiveMode === "required");
  const [unlocked, setUnlocked] = useState(effectiveMode !== "required");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [consentResult, setConsentResult] = useState(false);
  const [consentMarketing, setConsentMarketing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentMessage, setSentMessage] = useState<string | null>(null);
  const teaserTracked = useRef(false);

  // Check 30-day unlock cookie once on mount for required gates
  useEffect(() => {
    if (effectiveMode !== "required") return;
    let active = true;

    (async () => {
      try {
        const res = await fetch("/api/tools/gate-status", { credentials: "same-origin" });
        const data = (await res.json()) as { unlocked?: boolean };
        if (!active) return;
        if (data.unlocked) {
          setUnlocked(true);
          setCheckingCookie(false);
          // Silently log repeat use & email result via cookie
          const payload = getPayload ? await getPayload() : {};
          const logRes = await fetch("/api/tools/unlock", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ tool: spec.slug, useCookie: true, ...payload }),
          });
          const logData = (await logRes.json().catch(() => ({}))) as { emailSent?: boolean };
          if (logData.emailSent) {
            trackGateEvent("result_email_sent", spec.slug, spec.group);
          }
          onUnlocked?.({ viaCookie: true, emailSent: Boolean(logData.emailSent) });
          return;
        }
      } catch {
        // Fall through to showing the gate
      }
      if (active) {
        setCheckingCookie(false);
        if (!teaserTracked.current) {
          teaserTracked.current = true;
          trackGateEvent("result_teaser_view", spec.slug, spec.group);
        }
      }
    })();

    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveMode, spec.slug]);

  if (effectiveMode === "off") {
    return <>{children}</>;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSentMessage(null);

    if (!email.trim()) {
      setError("Please enter your email address.");
      return;
    }
    if (!consentResult) {
      setError("Please tick the required consent box to receive your result.");
      return;
    }

    setSubmitting(true);
    trackGateEvent("result_unlock_submit", spec.slug, spec.group);

    try {
      const payload = getPayload ? await getPayload() : {};
      const res = await fetch("/api/tools/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          tool: spec.slug,
          email: email.trim(),
          name: name.trim() || undefined,
          consentResult,
          consentMarketing,
          ...payload,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        emailSent?: boolean;
        emailSuppressed?: string;
      };

      if (!res.ok || !data.ok) {
        setError(data.error || "Could not unlock right now. Please try again.");
        setSubmitting(false);
        return;
      }

      if (data.emailSent) {
        trackGateEvent("result_email_sent", spec.slug, spec.group);
        setSentMessage("Sent! Check your inbox for your copy.");
      } else if (data.emailSuppressed === "duplicate_10m") {
        setSentMessage("Unlocked! We already emailed this exact result a moment ago.");
      } else {
        setSentMessage("Unlocked! Your full result is ready below.");
      }

      setUnlocked(true);
      onUnlocked?.({ viaCookie: false, emailSent: Boolean(data.emailSent) });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const resolvedHeading =
    heading ||
    (effectiveMode === "optional"
      ? "Email me this result"
      : GATE_DEFAULTS.heading);
  const resolvedButton =
    buttonText ||
    (effectiveMode === "optional"
      ? GATE_DEFAULTS.buttonOptional
      : GATE_DEFAULTS.buttonRequired);
  const resolvedNote =
    effectiveMode === "optional"
      ? GATE_DEFAULTS.noteOptional
      : GATE_DEFAULTS.noteRequired;

  const formCard = (
    <section
      data-testid={`result-gate-${spec.slug}`}
      data-gate-mode={effectiveMode}
      className={`rounded-[20px] bg-[#141414] border border-[#e40a2d]/35 p-6 sm:p-8 shadow-2xl ${className}`}
    >
      <div className="flex items-start gap-3 mb-5">
        <span className="w-10 h-10 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/40 text-[#e40a2d] flex items-center justify-center shrink-0">
          {effectiveMode === "optional" ? <Mail className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
        </span>
        <div>
          <h3 className="font-display text-xl sm:text-2xl font-bold uppercase text-white leading-snug">
            {resolvedHeading}
          </h3>
          {lockedSectionHeadings && lockedSectionHeadings.length > 0 && effectiveMode === "required" && (
            <div className="mt-3 flex flex-wrap gap-2">
              {lockedSectionHeadings.map((sec) => (
                <span
                  key={sec}
                  className="inline-flex items-center gap-1.5 text-xs text-[#b4b8bb] bg-[#1b1b1b] border border-white/10 rounded-full px-3 py-1"
                >
                  <Lock className="w-3 h-3 text-[#e40a2d]" aria-hidden="true" />
                  {sec}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {sentMessage && effectiveMode === "optional" ? (
        <div className="flex items-center gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{sentMessage}</span>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor={`gate-email-${spec.slug}`}
                className="block font-display text-xs uppercase tracking-wider text-white mb-1.5"
              >
                Email address <span className="text-[#e40a2d]">*</span>
              </label>
              <input
                id={`gate-email-${spec.slug}`}
                name="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mystory-input px-4 py-3 text-sm"
              />
            </div>
            <div>
              <label
                htmlFor={`gate-name-${spec.slug}`}
                className="block font-display text-xs uppercase tracking-wider text-[#b4b8bb] mb-1.5"
              >
                Name (optional)
              </label>
              <input
                id={`gate-name-${spec.slug}`}
                name="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="mystory-input px-4 py-3 text-sm"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-start gap-2.5 text-xs sm:text-sm text-[#d1d5db] cursor-pointer">
              <input
                type="checkbox"
                checked={consentResult}
                onChange={(e) => setConsentResult(e.target.checked)}
                required
                className="mt-1 h-4 w-4 rounded border-white/25 bg-[#0d0d0d] accent-[#e40a2d]"
              />
              <span>
                Send me my result and keep my email for this purpose{" "}
                <span className="text-[#e40a2d]">*</span>{" "}
                <Link href="/privacy" className="text-[#e40a2d] underline hover:text-white">
                  Privacy Policy
                </Link>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs sm:text-sm text-[#b4b8bb] cursor-pointer">
              <input
                type="checkbox"
                checked={consentMarketing}
                onChange={(e) => setConsentMarketing(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-white/25 bg-[#0d0d0d] accent-[#e40a2d]"
              />
              <span>Johnry may contact me with tips or an offer to help.</span>
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl bg-[#e40a2d]/15 border border-[#e40a2d]/40 px-4 py-3 text-xs sm:text-sm text-white"
            >
              <AlertCircle className="w-4 h-4 text-[#e40a2d] shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#e40a2d] hover:bg-white hover:text-[#0d0d0d] text-white font-display text-xs sm:text-sm font-bold uppercase tracking-widest px-7 py-3.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{submitting ? "Unlocking..." : resolvedButton}</span>
            </button>
            <span className="text-xs text-[#878c8f]">{resolvedNote}</span>
          </div>
        </form>
      )}
    </section>
  );

  // mode="required": NEVER render locked children in DOM before unlock
  if (effectiveMode === "required") {
    if (checkingCookie) {
      return (
        <div className="rounded-[20px] bg-[#141414] border border-white/10 p-6 text-sm text-[#878c8f] flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#e40a2d]" />
          <span>Checking access…</span>
        </div>
      );
    }
    if (!unlocked) {
      return formCard;
    }
    return (
      <>
        {sentMessage && (
          <div className="mb-4 flex items-center gap-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 px-4 py-3 text-sm text-emerald-300">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{sentMessage}</span>
          </div>
        )}
        {children}
      </>
    );
  }

  // mode="optional": render full result freely + compact email form below
  return (
    <div className="space-y-6">
      {children}
      {formCard}
    </div>
  );
}
