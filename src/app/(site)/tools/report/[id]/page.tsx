import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import { BookCallButton } from "@/components/conversion/BookCallButton";
import { siteConfig } from "@/data/siteConfig";

export const metadata: Metadata = {
  title: "Shared Tool Report | HeyJohnry",
  robots: { index: false, follow: false },
};

interface StoredReport {
  id: string;
  tool_slug: string;
  tool_name: string;
  url: string;
  domain: string;
  headline: string;
  score: number | null;
  grade: string | null;
  payload: {
    counts?: { critical: number; warning: number; passed: number };
    issues?: { severity: string; title: string; found?: string; why?: string; fix?: string }[];
    passedSummary?: string[];
  };
  created_at: string;
  expires_at: string;
}

export default async function SharedToolReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !hasSupabaseAdmin()) notFound();

  const { data } = await getSupabaseAdmin()
    .from("tool_result_reports")
    .select("*")
    .eq("id", id)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();

  if (!data) notFound();
  const report = data as StoredReport;
  const issues = report.payload?.issues ?? [];
  const passed = report.payload?.passedSummary ?? [];

  return (
    <div className="bg-[#0d0d0d] min-h-screen py-14 sm:py-20 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="rounded-[20px] bg-[#141414] border border-white/10 border-l-4 border-l-[#e40a2d] p-6 sm:p-8 space-y-3">
          <div className="font-display text-xs uppercase tracking-[0.2em] text-[#e40a2d]">
            {report.tool_name} · {report.domain}
          </div>
          {typeof report.score === "number" && (
            <div className="font-display text-4xl sm:text-5xl font-bold text-white">
              {report.score}/100{" "}
              {report.grade && <span className="text-[#e40a2d]">({report.grade})</span>}
            </div>
          )}
          <h1 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white">
            {report.headline}
          </h1>
          <p className="text-xs text-[#878c8f] break-all">
            Checked URL: {report.url} · Generated{" "}
            {new Date(report.created_at).toLocaleDateString("en-US", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>

        {issues.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-2xl font-bold uppercase text-white">
              Issues &amp; Recommendations ({issues.length})
            </h2>
            <div className="space-y-3">
              {issues.map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#141414] border border-white/10 p-5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-display text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full text-white ${
                        item.severity === "critical" ? "bg-[#e40a2d]" : "bg-amber-600"
                      }`}
                    >
                      {item.severity}
                    </span>
                    <h3 className="font-display text-base font-bold uppercase text-white">
                      {item.title}
                    </h3>
                  </div>
                  {item.found && (
                    <p className="text-xs sm:text-sm text-[#b4b8bb]">
                      <strong className="text-white">Found:</strong> {item.found}
                    </p>
                  )}
                  {item.why && (
                    <p className="text-xs sm:text-sm text-[#b4b8bb]">
                      <strong className="text-white">Why it matters:</strong> {item.why}
                    </p>
                  )}
                  {item.fix && (
                    <p className="text-xs sm:text-sm text-[#d1d5db]">
                      <strong className="text-white">How to fix:</strong> {item.fix}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {passed.length > 0 && (
          <section className="rounded-2xl bg-[#141414] border border-white/10 p-6 space-y-3">
            <h2 className="font-display text-xl font-bold uppercase text-emerald-400">
              Passed Checks ({passed.length})
            </h2>
            <ul className="space-y-1.5 text-sm text-[#b4b8bb]">
              {passed.map((p, i) => (
                <li key={i}>✓ {p}</li>
              ))}
            </ul>
          </section>
        )}

        <div className="rounded-[20px] bg-[#141414] border border-white/10 p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold uppercase text-white">
              Want these fixed?
            </h2>
            <p className="text-sm text-[#878c8f]">
              Book a free 30-min call with {siteConfig.author} to review {report.domain}.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <BookCallButton placement={`shared-report:${report.tool_slug}`} />
            <Link
              href={`/tools/${report.tool_slug}`}
              className="text-xs font-display uppercase tracking-wider text-[#b4b8bb] hover:text-white"
            >
              Run a new check →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
