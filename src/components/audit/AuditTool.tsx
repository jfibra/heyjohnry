"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Calendar, Check as CheckIcon, Download, Link2, Loader2, Mail, RotateCcw, Scale } from "lucide-react";
import type { AuditMode, AuditReport, Category } from "@/lib/audit/types";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/audit/types";
import { topFixes } from "@/lib/audit/score";
import { auditCallUrl, contactFallback } from "@/lib/audit/cta";
import { auditEvent, scoreBucket } from "@/lib/audit/analytics";
import { CategoryCards, CheckList, LinkPreviews, ScoreDial, scoreColor, VitalsPanel } from "./ReportParts";
import { ResultGate, type GateUnlockPayload } from "@/components/tools/ResultGate";
import type { ToolGateClientConfig } from "@/lib/gate/config";

export type AuditVariant = "full" | "seo" | "speed" | "ph" | "meta";

const VARIANT_SLUG: Record<AuditVariant, string> = {
  full: "website-audit",
  seo: "seo-checker",
  speed: "website-speed-test",
  ph: "seo-audit-philippines",
  meta: "meta-tag-checker",
};

type Step = "checking" | "fetching" | "seo" | "speed" | "pagespeed";
const STEPS: { step: Step; label: string }[] = [
  { step: "checking", label: "Checking the address…" },
  { step: "fetching", label: "Fetching page…" },
  { step: "seo", label: "Checking SEO…" },
  { step: "speed", label: "Measuring speed…" },
];

interface RunState {
  status: "idle" | "running" | "done" | "error";
  step?: Step;
  report?: AuditReport;
  error?: string;
  shareable?: boolean;
  rerunAt?: string;
}

/** Streams POST /api/audit; calls onEvent for each line. */
async function streamAudit(body: object, onEvent: (event: Record<string, unknown>) => void): Promise<void> {
  const res = await fetch("/api/audit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok || !res.body) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    onEvent({ type: "error", status: res.status, error: data.error ?? "Something went wrong. Please try again." });
    return;
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (value) buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (line) onEvent(JSON.parse(line));
    }
    if (done) break;
  }
}

function useAuditRun(mode: AuditMode) {
  const [state, setState] = useState<RunState>({ status: "idle" });
  const run = async (url: string, rerun = false) => {
    setState({ status: "running", step: "checking" });
    try {
      await streamAudit({ url, mode, rerun }, (e) => {
        if (e.type === "progress") setState((s) => ({ ...s, step: e.step as Step }));
        else if (e.type === "result") setState({ status: "done", report: e.report as AuditReport, shareable: e.shareable !== false, rerunAt: e.rerunAt as string | undefined });
        else if (e.type === "pagespeed") setState((s) => ({ ...s, report: e.report as AuditReport }));
        else if (e.type === "error") setState({ status: "error", error: String(e.error) });
      });
    } catch {
      setState((s) => (s.status === "done" ? s : { status: "error", error: "The connection dropped. Please try again." }));
    }
  };
  return { state, setState, run };
}

const segment = (on: boolean) =>
  `px-3 min-h-11 rounded-lg text-sm font-semibold border transition-colors whitespace-nowrap ${on ? "border-[#e40a2d] bg-[#e40a2d]/15 text-white" : "border-white/10 text-[#b4b8bb] hover:text-white hover:border-white/25"}`;

function Progress({ step }: { step?: Step }) {
  const at = step === "pagespeed" ? STEPS.length : Math.max(0, STEPS.findIndex((s) => s.step === step));
  return (
    <ol className="space-y-2" aria-live="polite" data-testid="audit-progress">
      {STEPS.map((s, i) => (
        <li key={s.step} className={`flex items-center gap-2 text-sm ${i < at ? "text-emerald-300" : i === at ? "text-white" : "text-[#6b7073]"}`}>
          {i < at ? <CheckIcon className="w-4 h-4" aria-hidden="true" /> : i === at ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <span className="w-4 h-4" aria-hidden="true" />}
          {i < at ? s.label.replace("…", "") : s.label}
        </li>
      ))}
    </ol>
  );
}

function ReportActions({ report }: { report: AuditReport }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState<"pdf" | "email" | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const send = async (action: "pdf" | "email") => {
    setMessage(null);
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(email.trim())) {
      setMessage({ ok: false, text: "Enter a valid email address first." });
      return;
    }
    setBusy(action);
    try {
      const res = await fetch("/api/audit/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: report.id, email: email.trim(), name: name.trim() || undefined, consent, action }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setMessage({ ok: false, text: data.error ?? "Something went wrong. Please try again." });
        return;
      }
      if (action === "pdf") {
        const blob = await res.blob();
        const href = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = href;
        a.download = `website-audit-${report.domain}.pdf`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(href), 10_000);
        setMessage({ ok: true, text: "Your PDF is downloading." });
        auditEvent("audit_pdf", { grade: report.scores.grade, consent });
      } else {
        setMessage({ ok: true, text: `Sent to ${email.trim()}. Check your inbox (and the spam folder) in a minute.` });
        auditEvent("audit_email", { grade: report.scores.grade, consent });
      }
    } catch {
      setMessage({ ok: false, text: "The connection dropped. Please try again." });
    } finally {
      setBusy(null);
    }
  };
  return (
    <form className="space-y-3" onSubmit={(e) => (e.preventDefault(), send("email"))} data-testid="audit-report-form">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="audit-email" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
            Email
          </label>
          <input id="audit-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full min-h-11 rounded-lg bg-black/40 border border-white/15 px-3 text-white placeholder:text-[#6b7073] focus:border-[#e40a2d] focus:outline-none" placeholder="you@business.com" />
        </div>
        <div>
          <label htmlFor="audit-name" className="block text-xs font-semibold text-[#b4b8bb] mb-1">
            Name <span className="font-normal">(optional)</span>
          </label>
          <input id="audit-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} className="w-full min-h-11 rounded-lg bg-black/40 border border-white/15 px-3 text-white focus:border-[#e40a2d] focus:outline-none" />
        </div>
      </div>
      <label className="flex items-start gap-2 text-sm text-[#d2d5d7]">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 w-4 h-4 accent-[#e40a2d]" />
        <span>Johnry may contact me about these results.</span>
      </label>
      <p className="text-xs text-[#878c8f]">
        Your email is saved with this report so Johnry can see who asked for it. See the{" "}
        <a href="/privacy" className="underline hover:text-white">
          privacy policy
        </a>
        .
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={!!busy} className="inline-flex items-center gap-2 min-h-11 px-4 rounded-full bg-[#e40a2d] hover:bg-[#c50826] text-white text-sm font-bold disabled:opacity-60">
          {busy === "email" ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Mail className="w-4 h-4" aria-hidden="true" />}
          Email me this report
        </button>
        <button type="button" disabled={!!busy} onClick={() => send("pdf")} className="inline-flex items-center gap-2 min-h-11 px-4 rounded-full border border-white/20 hover:border-white/40 text-white text-sm font-bold disabled:opacity-60">
          {busy === "pdf" ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Download className="w-4 h-4" aria-hidden="true" />}
          Download PDF
        </button>
      </div>
      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-emerald-300" : "text-rose-300"}`}>
          {message.text}
        </p>
      )}
    </form>
  );
}

function Compare({ mine, mode }: { mine: AuditReport; mode: AuditMode }) {
  const [url, setUrl] = useState("");
  const { state, run } = useAuditRun(mode);
  const other = state.report;
  const rows: { label: string; a: number | null; b: number | null }[] = other
    ? [
        { label: "Overall", a: mine.scores.overall, b: other.scores.overall },
        ...CATEGORIES.map((c) => ({
          label: CATEGORY_LABELS[c],
          a: mine.scores.categories.find((x) => x.category === c)?.score ?? null,
          b: other.scores.categories.find((x) => x.category === c)?.score ?? null,
        })),
        { label: "Critical issues", a: -mine.checks.filter((c) => c.status === "critical").length, b: -other.checks.filter((c) => c.status === "critical").length },
      ]
    : [];
  return (
    <div className="space-y-4" data-testid="audit-compare">
      <form
        className="flex flex-col sm:flex-row gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!url.trim()) return;
          auditEvent("audit_compare", { grade: mine.scores.grade });
          run(url.trim());
        }}
      >
        <label htmlFor="audit-compare-url" className="sr-only">
          Competitor&apos;s website
        </label>
        <input id="audit-compare-url" type="text" inputMode="url" autoComplete="off" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="competitor.com" className="flex-1 min-h-11 rounded-lg bg-black/40 border border-white/15 px-3 text-white placeholder:text-[#6b7073] focus:border-[#e40a2d] focus:outline-none" />
        <button type="submit" disabled={state.status === "running"} className="inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-full border border-white/20 hover:border-white/40 text-white text-sm font-bold disabled:opacity-60">
          {state.status === "running" ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Scale className="w-4 h-4" aria-hidden="true" />}
          Compare
        </button>
      </form>
      {state.status === "running" && <Progress step={state.step} />}
      {state.status === "error" && <p className="text-sm text-rose-300" role="alert">{state.error}</p>}
      {other && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Scores side by side</caption>
            <thead>
              <tr className="text-left text-[#b4b8bb]">
                <th scope="col" className="py-2 pr-3 font-semibold">Score</th>
                <th scope="col" className="py-2 pr-3 font-semibold break-all">{mine.domain}</th>
                <th scope="col" className="py-2 font-semibold break-all">{other.domain}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const isCount = r.label === "Critical issues";
                const show = (v: number | null) => (v === null ? "–" : isCount ? String(-v) : String(v));
                const better = r.a !== null && r.b !== null && r.a !== r.b ? (r.a > r.b ? "a" : "b") : null;
                return (
                  <tr key={r.label} className="border-t border-white/10">
                    <th scope="row" className="py-2 pr-3 text-left font-semibold text-white">{r.label}</th>
                    <td className="py-2 pr-3 font-bold" style={{ color: isCount ? undefined : scoreColor(r.a) }}>
                      {show(r.a)} {better === "a" && <span className="text-xs text-emerald-300">(better)</span>}
                    </td>
                    <td className="py-2 font-bold" style={{ color: isCount ? undefined : scoreColor(r.b) }}>
                      {show(r.b)} {better === "b" && <span className="text-xs text-emerald-300">(better)</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function buildAuditGatePayload(report: AuditReport, shareable: boolean): GateUnlockPayload {
  const critical = report.checks.filter((c) => c.status === "critical").length;
  const warning = report.checks.filter((c) => c.status === "warning").length;
  const passed = report.checks.filter((c) => c.status === "pass").length;
  const top = topFixes(report.checks).slice(0, 3);
  const categories = report.mode === "meta"
    ? report.scores.categories.filter((c) => c.category === "seo")
    : report.scores.categories;

  const mapVitalStatus = (s: string): "good" | "needs-improvement" | "poor" =>
    s === "pass" ? "good" : s === "warning" ? "needs-improvement" : "poor";

  const webVitals: NonNullable<GateUnlockPayload["webVitals"]> = [];
  if (report.vitals) {
    if (report.vitals.mobile) {
      webVitals.push({ label: "Mobile PageSpeed", value: `${Math.round(report.vitals.mobile.value)}/100`, status: mapVitalStatus(report.vitals.mobile.status) });
    }
    if (report.vitals.desktop) {
      webVitals.push({ label: "Desktop PageSpeed", value: `${Math.round(report.vitals.desktop.value)}/100`, status: mapVitalStatus(report.vitals.desktop.status) });
    }
    if (report.vitals.lcpMs) {
      webVitals.push({ label: "LCP", value: `${(report.vitals.lcpMs.value / 1000).toFixed(2)}s`, status: mapVitalStatus(report.vitals.lcpMs.status) });
    }
    if (report.vitals.responsiveness) {
      const m = report.vitals.responsiveness;
      webVitals.push({ label: m.metric.toUpperCase(), value: `${Math.round(m.value)} ms`, status: mapVitalStatus(m.status) });
    }
    if (report.vitals.cls) {
      webVitals.push({ label: "CLS", value: report.vitals.cls.value.toFixed(3), status: mapVitalStatus(report.vitals.cls.status) });
    }
  }

  return {
    checkedUrl: report.finalUrl,
    checkedDomain: report.domain,
    headline: report.scores.summary || `${critical} critical, ${warning} warning${warning === 1 ? "" : "s"}`,
    score: report.scores.overall,
    grade: report.scores.grade,
    categoryScores: categories
      .filter((c) => c.score !== null)
      .map((c) => ({ label: c.label, score: c.score! })),
    counts: { critical, warning, passed },
    topFixes: top.map((c) => ({
      severity: c.status,
      title: c.title,
      found: c.found,
      why: c.why,
      fix: c.fix.join(" "),
    })),
    issues: report.checks
      .filter((c) => c.status === "critical" || c.status === "warning")
      .map((c) => ({
        severity: c.status,
        title: c.title,
        found: c.found,
        why: c.why,
        fix: c.fix.join(" "),
      })),
    passedSummary: report.checks.filter((c) => c.status === "pass").map((c) => c.title),
    webVitals: webVitals.length > 0 ? webVitals : undefined,
    shareUrl:
      shareable && typeof window !== "undefined"
        ? `${window.location.origin}/tools/website-audit/r/${report.id}`
        : undefined,
    includePdf: true,
    resultFingerprint: `audit:${report.id}:${report.pagespeed}`,
  };
}

export function AuditReportView({
  report,
  variant,
  bookingBase,
  callLabel,
  shareable = true,
  rerunAt,
  onRerun,
  gate,
}: {
  report: AuditReport;
  variant: AuditVariant;
  bookingBase: string | null;
  callLabel: string;
  shareable?: boolean;
  rerunAt?: string;
  onRerun?: () => void;
  gate?: ToolGateClientConfig;
}) {
  const meta = report.mode === "meta";
  const initialTab = variant === "seo" || meta ? "seo" : variant === "speed" ? "speed" : "all";
  const [tab, setTab] = useState<string>(initialTab);
  const [copied, setCopied] = useState(false);
  const [unlocked, setUnlocked] = useState(!gate || gate.mode !== "required");
  const reportRef = useRef(report);
  useEffect(() => {
    reportRef.current = report;
  }, [report]);
  const categories = meta ? report.scores.categories.filter((c) => c.category === "seo") : report.scores.categories;
  const shown = tab === "all" ? report.checks : report.checks.filter((c) => c.category === tab);
  const top = topFixes(report.checks);
  const criticalCount = report.checks.filter((c) => c.status === "critical").length;
  const warningCount = report.checks.filter((c) => c.status === "warning").length;
  const passedCount = report.checks.filter((c) => c.status === "pass").length;
  const callUrl = bookingBase ? auditCallUrl(bookingBase, report.domain) : contactFallback();
  const shareUrl = typeof window === "undefined" ? `/tools/website-audit/r/${report.id}` : `${window.location.origin}/tools/website-audit/r/${report.id}`;
  const date = new Date(report.createdAt).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
  const tabs: { id: string; label: string }[] = meta ? [] : [{ id: "all", label: "All" }, ...CATEGORIES.map((c: Category) => ({ id: c, label: CATEGORY_LABELS[c] }))];
  const toolSlug = gate?.slug ?? VARIANT_SLUG[variant];
  const hasPageSpeed = !meta && (report.pagespeed === "done" || report.pagespeed === "pending");
  const lockedHeadings = meta
    ? ["Meta tag checks with exact fixes", "Search & social share previews", "Branded PDF report emailed to you"]
    : [
        ...(hasPageSpeed ? ["PageSpeed & Core Web Vitals"] : []),
        "Top fixes with step-by-step instructions",
        "Every check (SEO, Speed, Mobile, Security, Trust)",
        "Search & social share previews",
        "Competitor comparison & PDF report",
      ];

  /** If PageSpeed is still streaming when the visitor unlocks, wait up to 30 s so CWV are included in the email & PDF. */
  const getAuditPayloadWithVitals = async (): Promise<GateUnlockPayload> => {
    if (!meta && reportRef.current.pagespeed === "pending") {
      const deadline = Date.now() + 30_000;
      while (reportRef.current.pagespeed === "pending" && Date.now() < deadline) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }
    return buildAuditGatePayload(reportRef.current, shareable);
  };

  const fullReportContent = (
    <div className="space-y-8" data-testid="audit-full-report">
      {!meta && report.vitals && (
        <section className="workshop-panel rounded-2xl border border-white/10 p-5 sm:p-8" aria-labelledby="audit-vitals-heading">
          <h2 id="audit-vitals-heading" className="text-lg font-extrabold text-white mb-4">
            PageSpeed and Core Web Vitals
          </h2>
          <VitalsPanel vitals={report.vitals} />
        </section>
      )}

      {top.length > 0 && (
        <section className="workshop-panel rounded-2xl border border-white/10 p-5 sm:p-8" aria-labelledby="audit-top-heading">
          <h2 id="audit-top-heading" className="text-lg font-extrabold text-white">
            Top {top.length} {top.length === 1 ? "fix" : "fixes"}
          </h2>
          <ol className="mt-3 space-y-3" data-testid="audit-top-fixes">
            {top.map((c, i) => (
              <li key={c.id} className="flex gap-3">
                <span className="w-7 h-7 shrink-0 rounded-full bg-[#e40a2d]/15 text-[#ff5a73] font-bold text-sm flex items-center justify-center">{i + 1}</span>
                <div>
                  <p className="font-semibold text-white">{c.title}</p>
                  <p className="text-sm text-[#d2d5d7]">{c.fix[0] ?? c.found}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="workshop-panel rounded-2xl border border-white/10 p-5 sm:p-8" aria-labelledby="audit-checks-heading">
        <h2 id="audit-checks-heading" className="text-lg font-extrabold text-white">
          {meta ? "Meta tag checks" : "Every check"}
        </h2>
        {tabs.length > 0 && (
          <div role="group" aria-label="Show checks for" className="mt-3 flex flex-wrap gap-2">
            {tabs.map((t) => (
              <button key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)} className={segment(tab === t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        )}
        <div className="mt-4">
          <CheckList checks={shown} labels={tab === "all" ? CATEGORY_LABELS : undefined} />
        </div>
      </section>

      <section className="workshop-panel rounded-2xl border border-white/10 p-5 sm:p-8" aria-labelledby="audit-previews-heading">
        <h2 id="audit-previews-heading" className="text-lg font-extrabold text-white">
          How the page looks in search and when shared
        </h2>
        <p className="mt-1 mb-4 text-sm text-[#b4b8bb]">Close approximations built from the page&apos;s own title, description and Open Graph tags; each platform crops and restyles from time to time.</p>
        <LinkPreviews preview={report.preview} />
      </section>

      <section className="rounded-2xl border border-[#e40a2d]/40 bg-[#e40a2d]/10 p-5 sm:p-8" aria-labelledby="audit-cta-heading">
        <h2 id="audit-cta-heading" className="text-xl font-extrabold text-white">
          Want these fixed?
        </h2>
        <p className="mt-1 text-[#d2d5d7]">I&apos;m Johnry, a full-stack web developer in Cebu. We can go through this report together and decide what&apos;s worth fixing first.</p>
        <a
          href={callUrl}
          target={bookingBase ? "_blank" : undefined}
          rel={bookingBase ? "noopener" : undefined}
          onClick={() => auditEvent("audit_cta_click", { grade: report.scores.grade, score_bucket: scoreBucket(report.scores.overall) })}
          className="mt-4 inline-flex items-center gap-2 min-h-11 px-5 rounded-full bg-[#e40a2d] hover:bg-[#c50826] text-white font-bold"
          data-testid="audit-cta"
        >
          <Calendar className="w-4 h-4" aria-hidden="true" />
          {callLabel}
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </a>
      </section>

      {shareable && (
        <section className="workshop-panel rounded-2xl border border-white/10 p-5 sm:p-8" aria-labelledby="audit-keep-heading">
          <h2 id="audit-keep-heading" className="text-lg font-extrabold text-white">
            Keep this report
          </h2>
          <p className="mt-1 mb-4 text-sm text-[#b4b8bb]">Download a PDF copy or send this report to another teammate; the share link works for 30 days.</p>
          <ReportActions report={report} />
        </section>
      )}

      {!meta && (
        <section className="workshop-panel rounded-2xl border border-white/10 p-5 sm:p-8" aria-labelledby="audit-compare-heading">
          <h2 id="audit-compare-heading" className="text-lg font-extrabold text-white">
            Compare with a competitor
          </h2>
          <p className="mt-1 mb-4 text-sm text-[#b4b8bb]">Run the same checks on another site and see the scores side by side.</p>
          <Compare mine={report} mode="full" />
        </section>
      )}
    </div>
  );

  return (
    <div className="space-y-8" data-testid="audit-report">
      <section className="workshop-panel rounded-2xl border border-white/10 p-5 sm:p-8" aria-labelledby="audit-result-heading">
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          <ScoreDial score={report.scores.overall} grade={report.scores.grade} />
          <div className="min-w-0 space-y-2">
            <h2 id="audit-result-heading" className="text-2xl font-extrabold text-white break-words">
              {report.domain}
            </h2>
            <p className="text-[#d2d5d7]" data-testid="audit-summary">{report.scores.summary}</p>
            <div className="flex flex-wrap gap-2 pt-0.5 text-xs font-semibold" data-testid="audit-counts">
              <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 text-rose-200">
                {criticalCount} critical
              </span>
              <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-amber-200">
                {warningCount} warning{warningCount === 1 ? "" : "s"}
              </span>
              <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-emerald-200">
                {passedCount} passed
              </span>
            </div>
            <p className="text-xs text-[#878c8f]">
              <span className="break-all">{report.finalUrl}</span> · checked {date}
              {report.cached ? " (saved result from the last 24 hours)" : ""}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {shareable && unlocked && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(shareUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 2000);
                    } catch {
                      window.prompt("Copy this link:", shareUrl);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-full border border-white/15 text-sm text-white hover:border-white/35"
                >
                  {copied ? <CheckIcon className="w-4 h-4" aria-hidden="true" /> : <Link2 className="w-4 h-4" aria-hidden="true" />}
                  {copied ? "Link copied" : "Copy share link"}
                </button>
              )}
              {onRerun && (
                <button type="button" onClick={onRerun} className="inline-flex items-center gap-1.5 min-h-11 px-3 rounded-full border border-white/15 text-sm text-white hover:border-white/35">
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  Re-run
                </button>
              )}
            </div>
            {rerunAt && (
              <p className="text-xs text-amber-200" role="status">
                This site was checked less than an hour ago. You can re-run it after{" "}
                {new Date(rerunAt).toLocaleTimeString("en-PH", { timeStyle: "short", timeZone: "Asia/Manila" })} (Philippine time).
              </p>
            )}
          </div>
        </div>
        <div className="mt-6">
          <CategoryCards categories={categories} active={unlocked ? tab : "all"} onPick={(c) => unlocked && setTab((t) => (t === c ? "all" : c))} />
        </div>
        {!meta && report.pagespeed === "pending" && (
          <p className="mt-4 text-sm text-[#b4b8bb] flex items-center gap-2" role="status">
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Getting Google PageSpeed results (Core Web Vitals). This can take up to a minute; the scores update when they arrive.
          </p>
        )}
        {!meta && report.pagespeed === "unavailable" && <p className="mt-4 text-xs text-[#878c8f]">Google PageSpeed results aren&apos;t included: {report.pagespeedNote ?? "they weren't available for this run."}</p>}
      </section>

      {!unlocked && top.length > 0 && (
        <section className="workshop-panel rounded-2xl border border-white/10 p-5 sm:p-8" aria-labelledby="audit-teaser-issues-heading" data-testid="audit-teaser-issues">
          <h2 id="audit-teaser-issues-heading" className="text-lg font-extrabold text-white">
            Top {Math.min(3, top.length)} issues found
          </h2>
          <ol className="mt-3 space-y-2.5">
            {top.slice(0, 3).map((c, i) => (
              <li key={c.id} className="flex items-center gap-3 text-sm text-white">
                <span className="w-6 h-6 shrink-0 rounded-full bg-[#e40a2d]/15 text-[#ff5a73] font-bold text-xs flex items-center justify-center">
                  {i + 1}
                </span>
                <span className="font-semibold">{c.title}</span>
                <span className={`ml-auto text-[11px] uppercase font-bold px-2 py-0.5 rounded-full ${c.status === "critical" ? "bg-rose-500/15 text-rose-300" : "bg-amber-500/15 text-amber-200"}`}>
                  {c.status}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {gate && gate.mode !== "off" ? (
        <ResultGate
          tool={toolSlug}
          mode={gate.mode}
          heading={gate.heading}
          buttonText={gate.buttonText}
          lockedSectionHeadings={lockedHeadings}
          getPayload={getAuditPayloadWithVitals}
          onUnlocked={() => setUnlocked(true)}
        >
          {fullReportContent}
        </ResultGate>
      ) : (
        fullReportContent
      )}
    </div>
  );
}

const COPY: Record<AuditVariant, { button: string; placeholder: string; label: string }> = {
  full: { button: "Audit my site", placeholder: "example.com", label: "Website address" },
  seo: { button: "Check SEO", placeholder: "example.com", label: "Website address" },
  speed: { button: "Test speed", placeholder: "example.com", label: "Website address" },
  ph: { button: "Audit my site", placeholder: "yourbusiness.ph", label: "Website address" },
  meta: { button: "Check meta tags", placeholder: "example.com/page", label: "Page address" },
};

export default function AuditTool({
  variant,
  bookingBase,
  callLabel,
  breadcrumb,
  heading,
  gate,
}: {
  variant: AuditVariant;
  bookingBase: string | null;
  callLabel: string;
  breadcrumb: React.ReactNode;
  heading: React.ReactNode;
  gate?: ToolGateClientConfig;
}) {
  const mode: AuditMode = variant === "meta" ? "meta" : "full";
  const [url, setUrl] = useState("");
  const { state, run } = useAuditRun(mode);
  const lastUrl = useRef("");
  const resultRef = useRef<HTMLDivElement>(null);
  const copy = COPY[variant];

  // ?url=example.com fills in the box (it doesn't start an audit by itself).
  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("url");
    if (value) {
      const frame = requestAnimationFrame(() => setUrl(value.slice(0, 2048)));
      return () => cancelAnimationFrame(frame);
    }
  }, []);

  useEffect(() => {
    if (state.status !== "done" || !state.report) return;
    const r = state.report;
    if (r.pagespeed === "pending") return;
    auditEvent("audit_complete", { score_bucket: scoreBucket(r.scores.overall), grade: r.scores.grade, mode: r.mode, cached: !!r.cached });
  }, [state.status, state.report]);

  const start = (rerun = false) => {
    const value = (rerun ? lastUrl.current : url).trim();
    if (!value) return;
    lastUrl.current = value;
    auditEvent("audit_start", { mode, variant, rerun });
    run(value, rerun).then(() => resultRef.current?.focus());
  };

  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] overflow-hidden">
      <div className="ambient-glow-mesh" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {breadcrumb}
        <div className="max-w-3xl mb-8">{heading}</div>

        <form
          className="workshop-panel rounded-2xl border border-white/10 p-5 sm:p-6"
          onSubmit={(e) => {
            e.preventDefault();
            start();
          }}
          data-testid="audit-form"
        >
          <label htmlFor="audit-url" className="block text-sm font-semibold text-white mb-2">
            {copy.label}
          </label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              id="audit-url"
              type="text"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              spellCheck={false}
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={copy.placeholder}
              className="flex-1 min-h-12 rounded-xl bg-black/40 border border-white/15 px-4 text-white text-base placeholder:text-[#6b7073] focus:border-[#e40a2d] focus:outline-none"
              aria-describedby="audit-url-hint"
            />
            <button type="submit" disabled={state.status === "running"} className="inline-flex items-center justify-center gap-2 min-h-12 px-6 rounded-xl bg-[#e40a2d] hover:bg-[#c50826] text-white font-bold disabled:opacity-60">
              {state.status === "running" ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="w-4 h-4" aria-hidden="true" />}
              {copy.button}
            </button>
          </div>
          <p id="audit-url-hint" className="mt-2 text-xs text-[#878c8f]">
            Type a domain like {copy.placeholder} or paste a full link. Free instant preview; enter your email to unlock the full report and PDF copy. Up to 5 audits an hour.
          </p>
        </form>

        <div ref={resultRef} tabIndex={-1} className="mt-8 outline-none">
          {state.status === "running" && (
            <div className="workshop-panel rounded-2xl border border-white/10 p-5 sm:p-6">
              <Progress step={state.step} />
            </div>
          )}
          {state.status === "error" && (
            <p role="alert" className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5 text-rose-200" data-testid="audit-error">
              {state.error}
            </p>
          )}
          {state.status === "done" && state.report && (
            <AuditReportView
              key={state.report.id}
              report={state.report}
              variant={variant}
              bookingBase={bookingBase}
              callLabel={callLabel}
              shareable={state.shareable}
              rerunAt={state.rerunAt}
              onRerun={() => start(true)}
              gate={gate}
            />
          )}
        </div>
        {mode === "meta" && state.status === "done" && state.report && (
          <p className="mt-6 text-sm text-[#b4b8bb]">
            Want the speed, mobile, security and lead checks too?{" "}
            <a href={`/tools/website-audit?url=${encodeURIComponent(state.report.finalUrl)}`} className="text-[#ff5a73] underline hover:text-white">
              Run the full website audit
            </a>
            .
          </p>
        )}
      </div>
    </div>
  );
}
