import type { Metadata } from "next";
import AuditTool from "@/components/audit/AuditTool";
import AuditToolsNav from "@/components/audit/AuditToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { BOOK_CALL_LABEL, bookingUrl } from "@/lib/booking";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/website-speed-test";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

/** The website audit opened on the Speed tab. */
export default async function Page() {
  const gate = await getToolGateConfig("website-speed-test");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <AuditTool variant="speed" bookingBase={bookingUrl() ?? null} callLabel={BOOK_CALL_LABEL} gate={gate} {...toolChrome(ROUTE)} />
      <AuditToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
