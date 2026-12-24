import type { Metadata } from "next";
import AuditTool from "@/components/audit/AuditTool";
import AuditToolsNav from "@/components/audit/AuditToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { BOOK_CALL_LABEL, bookingUrl } from "@/lib/booking";
import { auditCallUrl } from "@/lib/audit/cta";
import { filled } from "@/lib/todo";
import { PH_FIX_PRICE } from "@/data/auditPricing";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/seo-audit-philippines";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

/** The website audit with Philippine examples and, once set, a PHP price line. */
export default async function Page() {
  const booking = bookingUrl();
  const price = filled(PH_FIX_PRICE);
  const gate = await getToolGateConfig("seo-audit-philippines");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <AuditTool variant="ph" bookingBase={booking ?? null} callLabel={BOOK_CALL_LABEL} gate={gate} {...toolChrome(ROUTE)} />
      {price && booking && (
        <section aria-label="Pricing" className="bg-[#0d0d0d]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pb-6">
            <p className="rounded-2xl border border-[#e40a2d]/40 bg-[#e40a2d]/10 p-5 text-[#d2d5d7]">
              <strong className="text-white">{price}.</strong>{" "}
              <a href={auditCallUrl(booking, "")} target="_blank" rel="noopener" className="text-[#ff5a73] underline hover:text-white">
                {BOOK_CALL_LABEL}
              </a>{" "}
              to go through your report.
            </p>
          </div>
        </section>
      )}
      <AuditToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
