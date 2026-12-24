import type { Metadata } from "next";
import AuditTool from "@/components/audit/AuditTool";
import AuditToolsNav from "@/components/audit/AuditToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { BOOK_CALL_LABEL, bookingUrl } from "@/lib/booking";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/seo-checker";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

/** The website audit opened on the SEO tab. */
export default async function Page() {
  const gate = await getToolGateConfig("seo-checker");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <AuditTool variant="seo" bookingBase={bookingUrl() ?? null} callLabel={BOOK_CALL_LABEL} gate={gate} {...toolChrome(ROUTE)} />
      <AuditToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
