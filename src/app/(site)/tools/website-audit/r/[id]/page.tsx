import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AuditReportView } from "@/components/audit/AuditTool";
import { getAudit } from "@/lib/audit/store";
import { BOOK_CALL_LABEL, bookingUrl } from "@/lib/booking";

/**
 * Shared audit report: /tools/website-audit/r/{id}. Not indexed, never
 * cached, and gone (404) once the audit is 30 days old.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Website audit report",
  description: "A shared website audit report from the free HeyJohnry website audit.",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ id: string }> };

export default async function SharedAuditPage({ params }: Props) {
  const { id } = await params;
  const report = await getAudit(id);
  if (!report) notFound();
  return (
    <div className="relative py-12 sm:py-20 bg-[#0d0d0d] min-h-screen overflow-hidden">
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex flex-wrap items-center gap-2 text-xs text-[#878c8f] font-mono">
            <li><Link href="/" className="hover:text-[#e40a2d]">Home</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link href="/tools" className="hover:text-[#e40a2d]">Free Tools</Link></li>
            <li aria-hidden="true">/</li>
            <li><Link href="/tools/website-audit" className="hover:text-[#e40a2d]">Website Audit</Link></li>
            <li aria-hidden="true">/</li>
            <li aria-current="page" className="text-slate-200">Report</li>
          </ol>
        </nav>
        <h1 className="font-heavy text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-2">
          Website audit: <span className="text-gradient-neon break-all">{report.domain}</span>
        </h1>
        <p className="text-[#b4b8bb] mb-8">
          A saved report from the{" "}
          <Link href="/tools/website-audit" className="text-[#ff5a73] underline hover:text-white">
            free website audit
          </Link>
          . Shared links work for 30 days.{" "}
          <Link href={`/tools/website-audit?url=${encodeURIComponent(report.finalUrl)}`} className="text-[#ff5a73] underline hover:text-white">
            Check this site again
          </Link>
          .
        </p>
        <AuditReportView report={report} variant={report.mode === "meta" ? "meta" : "full"} bookingBase={bookingUrl() ?? null} callLabel={BOOK_CALL_LABEL} />
      </div>
    </div>
  );
}
