import type { Metadata } from "next";
import BrokenLinkCheckerTool from "./BrokenLinkCheckerTool";
import AuditToolsNav from "@/components/audit/AuditToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";

const ROUTE = "/tools/broken-link-checker";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default function Page() {
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <BrokenLinkCheckerTool {...toolChrome(ROUTE)} />
      <AuditToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
