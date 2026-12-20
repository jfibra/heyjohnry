import type { Metadata } from "next";
import AuditTool from "@/components/audit/AuditTool";
import AuditToolsNav from "@/components/audit/AuditToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { BOOK_CALL_LABEL, bookingUrl } from "@/lib/booking";

const ROUTE = "/tools/website-audit";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

/** The free website audit: every category, all checks (engine in src/lib/audit). */
export default function Page() {
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <AuditTool variant="full" bookingBase={bookingUrl() ?? null} callLabel={BOOK_CALL_LABEL} {...toolChrome(ROUTE)} />
      <AuditToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
