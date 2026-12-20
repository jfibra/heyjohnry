import type { Metadata } from "next";
import AuditTool from "@/components/audit/AuditTool";
import AuditToolsNav from "@/components/audit/AuditToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { BOOK_CALL_LABEL, bookingUrl } from "@/lib/booking";

const ROUTE = "/tools/meta-tag-checker";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

/** The light audit: title, description, canonical, robots and social tags with previews. */
export default function Page() {
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <AuditTool variant="meta" bookingBase={bookingUrl() ?? null} callLabel={BOOK_CALL_LABEL} {...toolChrome(ROUTE)} />
      <AuditToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
