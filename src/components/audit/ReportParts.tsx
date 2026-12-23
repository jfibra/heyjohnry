"use client";

import React, { useId, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, Info, XCircle } from "lucide-react";
import type { CategoryScore, Check, Grade, SocialPreview, Status, Vitals } from "@/lib/audit/types";
import { RATING_LABEL, SOURCE_LABEL, VITALS_NOTE, vitalTiles } from "@/lib/audit/vitals";

export const GRADE_COLOR: Record<Grade, string> = {
  A: "#34d399",
  B: "#a3e635",
  C: "#fbbf24",
  D: "#fb923c",
  F: "#fb7185",
};

export function scoreColor(score: number | null): string {
  if (score === null) return "#878c8f";
  if (score >= 90) return GRADE_COLOR.A;
  if (score >= 80) return GRADE_COLOR.B;
  if (score >= 70) return GRADE_COLOR.C;
  if (score >= 60) return GRADE_COLOR.D;
  return GRADE_COLOR.F;
}

/** Ring with the overall score; the number and grade are real text for screen readers. */
export function ScoreDial({ score, grade, size = 148 }: { score: number; grade: Grade; size?: number }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  const color = GRADE_COLOR[grade];
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true" className="-rotate-90">
        <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="10" />
        <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(c * score) / 100} ${c}`} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-extrabold text-white leading-none" data-testid="audit-score">
          {score}
        </span>
        <span className="text-[11px] text-[#b4b8bb] mt-1">out of 100</span>
        <span className="text-sm font-bold" style={{ color }} data-testid="audit-grade">{`Grade ${grade}`}</span>
      </div>
    </div>
  );
}

export function CategoryCards({ categories, active, onPick }: { categories: CategoryScore[]; active: string; onPick: (c: string) => void }) {
  return (
    <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3" aria-label="Category scores">
      {categories.map((c) => (
        <li key={c.category}>
          <button
            type="button"
            onClick={() => onPick(c.category)}
            aria-pressed={active === c.category}
            className={`w-full text-left rounded-xl border p-3 transition-colors ${active === c.category ? "border-[#e40a2d] bg-[#e40a2d]/10" : "border-white/10 bg-white/[0.03] hover:border-white/25"}`}
            data-testid={`category-${c.category}`}
          >
            <span className="block text-xs font-semibold text-[#b4b8bb]">{c.label}</span>
            <span className="block text-2xl font-extrabold" style={{ color: scoreColor(c.score) }}>
              {c.score === null ? "–" : c.score}
            </span>
            <span className="block text-[11px] text-[#878c8f]">
              {c.critical} critical · {c.warnings} {c.warnings === 1 ? "warning" : "warnings"}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

const RATING_STYLE: Record<Status, { className: string; Icon: typeof XCircle }> = {
  pass: { className: "text-emerald-400", Icon: CheckCircle2 },
  warning: { className: "text-amber-300", Icon: AlertTriangle },
  critical: { className: "text-rose-400", Icon: XCircle },
  info: { className: "text-slate-400", Icon: Info },
};

/** PageSpeed scores and Core Web Vitals at a glance, with Google's rating for each. */
export function VitalsPanel({ vitals }: { vitals: Vitals }) {
  return (
    <div data-testid="audit-vitals">
      <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {vitalTiles(vitals).map(({ key, label, value, vital }) => {
          const { className, Icon } = RATING_STYLE[vital.status];
          return (
            <li key={key} className="rounded-xl border border-white/10 bg-white/[0.03] p-3" data-vital={key}>
              <span className="block text-xs font-semibold text-[#b4b8bb] leading-snug lg:min-h-[2.75em]">{label}</span>
              <span className="block text-2xl font-extrabold text-white mt-1">{value}</span>
              <span className={`flex items-center gap-1 text-xs font-semibold ${className}`}>
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                {RATING_LABEL[vital.status]}
              </span>
              <span className="block text-[11px] text-[#878c8f] mt-0.5">{SOURCE_LABEL[vital.source]}</span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-[#878c8f] max-w-3xl">{VITALS_NOTE}</p>
    </div>
  );
}

const STATUS: Record<Status, { label: string; className: string; Icon: typeof XCircle }> = {
  critical: { label: "Critical", className: "text-rose-400", Icon: XCircle },
  warning: { label: "Warning", className: "text-amber-300", Icon: AlertTriangle },
  pass: { label: "Passed", className: "text-emerald-400", Icon: CheckCircle2 },
  info: { label: "Note", className: "text-slate-400", Icon: Info },
};

/** Turns "/tools/x" in fix text into links to this site's tools. */
function withToolLinks(text: string): React.ReactNode {
  const parts = text.split(/(\/tools\/[a-z0-9-]+)/g);
  return parts.map((part, i) =>
    /^\/tools\/[a-z0-9-]+$/.test(part) ? (
      <a key={i} href={part} className="text-[#ff5a73] underline underline-offset-2 hover:text-white">
        {part}
      </a>
    ) : (
      <React.Fragment key={i}>{part}</React.Fragment>
    ),
  );
}

export function CheckItem({ check, showCategory }: { check: Check; showCategory?: string }) {
  const s = STATUS[check.status];
  const hasPlatforms = !!(check.platforms?.wordpress || check.platforms?.shopify || check.platforms?.wix);
  return (
    <li className="py-4 border-b border-white/10 last:border-b-0" data-testid="audit-check" data-status={check.status} data-id={check.id}>
      <div className="flex items-start gap-3">
        <s.Icon className={`w-5 h-5 mt-0.5 shrink-0 ${s.className}`} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-white">
            <span className="sr-only">{s.label}: </span>
            {check.title}
            {showCategory && <span className="ml-2 text-[11px] font-normal text-[#878c8f]">{showCategory}</span>}
          </p>
          <p className="text-sm text-[#d2d5d7] mt-1 break-words">{check.found}</p>
          {check.status !== "pass" && <p className="text-sm text-[#b4b8bb] mt-1">{check.why}</p>}
          {check.fix.length > 0 && (
            <div className="mt-2">
              <p className="text-xs font-bold uppercase tracking-wide text-[#878c8f]">How to fix</p>
              <ol className="mt-1 list-decimal pl-5 space-y-1 text-sm text-[#d2d5d7]">
                {check.fix.map((step, i) => (
                  <li key={i}>{withToolLinks(step)}</li>
                ))}
              </ol>
            </div>
          )}
          {hasPlatforms && (
            <details className="mt-2 group">
              <summary className="cursor-pointer text-xs font-semibold text-[#b4b8bb] hover:text-white inline-flex items-center gap-1 min-h-6">
                On WordPress, Shopify or Wix
                <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <dl className="mt-2 space-y-1.5 text-sm">
                {(["wordpress", "shopify", "wix"] as const).map((p) =>
                  check.platforms?.[p] ? (
                    <div key={p}>
                      <dt className="inline font-semibold text-white">{p === "wordpress" ? "WordPress" : p === "shopify" ? "Shopify" : "Wix"}: </dt>
                      <dd className="inline text-[#d2d5d7]">{check.platforms[p]}</dd>
                    </div>
                  ) : null,
                )}
              </dl>
            </details>
          )}
        </div>
      </div>
    </li>
  );
}

export function CheckList({ checks, labels }: { checks: Check[]; labels?: Record<string, string> }) {
  const critical = checks.filter((c) => c.status === "critical");
  const warnings = checks.filter((c) => c.status === "warning");
  const passed = checks.filter((c) => c.status === "pass" || c.status === "info");
  const id = useId();
  return (
    <div className="space-y-6">
      {critical.length > 0 && (
        <section aria-labelledby={`${id}-c`}>
          <h3 id={`${id}-c`} className="text-sm font-bold text-rose-300">
            Critical ({critical.length})
          </h3>
          <ul>{critical.map((c) => <CheckItem key={c.id} check={c} showCategory={labels?.[c.category]} />)}</ul>
        </section>
      )}
      {warnings.length > 0 && (
        <section aria-labelledby={`${id}-w`}>
          <h3 id={`${id}-w`} className="text-sm font-bold text-amber-200">
            Warnings ({warnings.length})
          </h3>
          <ul>{warnings.map((c) => <CheckItem key={c.id} check={c} showCategory={labels?.[c.category]} />)}</ul>
        </section>
      )}
      {critical.length + warnings.length === 0 && <p className="text-sm text-emerald-300">Nothing to fix here.</p>}
      {passed.length > 0 && (
        <details className="group rounded-xl border border-white/10 bg-white/[0.02]" data-testid="audit-passed">
          <summary className="cursor-pointer px-4 py-3 text-sm font-bold text-emerald-300 flex items-center justify-between min-h-11">
            Passed ({passed.length})
            <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <ul className="px-4">{passed.map((c) => <CheckItem key={c.id} check={c} showCategory={labels?.[c.category]} />)}</ul>
        </details>
      )}
    </div>
  );
}

function Img({ src, className }: { src: string | null; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <div className={`${className} bg-slate-200 flex items-center justify-center text-xs text-slate-500`}>No image</div>;
  // eslint-disable-next-line @next/next/no-img-element -- another site's image, shown as-is
  return <img src={src} alt="Audited site preview" referrerPolicy="no-referrer" decoding="async" onError={() => setFailed(true)} className={`${className} object-cover`} />;
}

const cut = (s: string | null, n: number) => (s && s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** Approximate Google, Facebook, LinkedIn and X previews from the page's own tags. */
export function LinkPreviews({ preview }: { preview: SocialPreview }) {
  const title = preview.ogTitle ?? preview.title ?? preview.host;
  const desc = preview.ogDescription ?? preview.description ?? "";
  const xTitle = preview.twitterTitle ?? title;
  const xImage = preview.twitterImage ?? preview.ogImage;
  const large = preview.twitterCard === "summary_large_image";
  let crumbs = preview.host;
  try {
    const u = new URL(preview.url);
    crumbs = [u.hostname, ...u.pathname.split("/").filter(Boolean)].join(" › ");
  } catch {
    // keep the host
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start" data-testid="audit-previews">
      <figure className="space-y-2">
        <figcaption className="text-xs font-bold text-slate-200">Google search result</figcaption>
        <div className="rounded-xl bg-white p-4 font-sans">
          <div className="flex items-center gap-2">
            <Img src={preview.favicon} className="w-7 h-7 rounded-full border border-slate-200" />
            <div className="min-w-0">
              <div className="text-[14px] text-[#202124] truncate">{preview.siteName ?? preview.host}</div>
              <div className="text-[12px] text-[#4d5156] truncate">{crumbs}</div>
            </div>
          </div>
          <div className="mt-1.5 text-[20px] leading-snug text-[#1a0dab] line-clamp-2">{cut(preview.title, 70) ?? "No title"}</div>
          <div className="mt-1 text-[14px] leading-snug text-[#4d5156] line-clamp-2">{cut(preview.description, 165) ?? "No meta description: Google will pick text from the page."}</div>
        </div>
      </figure>
      <figure className="space-y-2">
        <figcaption className="text-xs font-bold text-slate-200">Facebook</figcaption>
        <div className="rounded-lg overflow-hidden border border-black/10 bg-white">
          <Img src={preview.ogImage} className="block w-full aspect-[1.91/1]" />
          <div className="bg-[#f0f2f5] px-3 py-2.5 font-sans">
            <div className="text-[12px] uppercase text-[#5b5d62] truncate">{preview.host}</div>
            <div className="text-[15px] font-semibold leading-snug text-[#050505] line-clamp-2">{title}</div>
            {desc && <div className="text-[13px] text-[#5b5d62] line-clamp-1">{desc}</div>}
          </div>
        </div>
      </figure>
      <figure className="space-y-2">
        <figcaption className="text-xs font-bold text-slate-200">LinkedIn</figcaption>
        <div className="rounded-lg overflow-hidden border border-black/10 bg-white font-sans">
          <Img src={preview.ogImage} className="block w-full aspect-[1.91/1]" />
          <div className="px-3 py-2.5">
            <div className="text-[14px] font-semibold leading-snug text-[#000000e6] line-clamp-2">{title}</div>
            <div className="text-[12px] text-[#00000099] truncate">{preview.host}</div>
          </div>
        </div>
      </figure>
      <figure className="space-y-2">
        <figcaption className="text-xs font-bold text-slate-200">X (Twitter){!preview.twitterCard ? ": no twitter:card, so a small card" : ""}</figcaption>
        <div className="bg-white rounded-2xl p-3 font-sans">
          {large ? (
            <div className="relative rounded-2xl overflow-hidden border border-[#cfd9de]">
              <Img src={xImage} className="block w-full aspect-[1.91/1]" />
              <span className="absolute left-2.5 bottom-2.5 max-w-[85%] truncate rounded bg-black/75 px-1.5 py-0.5 text-[13px] text-white">{xTitle}</span>
            </div>
          ) : (
            <div className="flex rounded-2xl overflow-hidden border border-[#cfd9de]">
              <Img src={xImage} className="w-24 h-24 shrink-0" />
              <div className="p-2.5 min-w-0">
                <div className="text-[13px] text-[#536471] truncate">{preview.host}</div>
                <div className="text-[15px] text-[#0f1419] line-clamp-2">{xTitle}</div>
              </div>
            </div>
          )}
          {large && <div className="mt-1 text-[13px] text-[#536471]">From {preview.host}</div>}
        </div>
      </figure>
    </div>
  );
}
