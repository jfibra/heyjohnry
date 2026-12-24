import type { Metadata } from "next";
import SerpPreviewTool from "./SerpPreviewTool";
import AuditToolsNav from "@/components/audit/AuditToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/serp-snippet-preview";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default async function Page() {
  const gate = await getToolGateConfig("serp-snippet-preview");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <SerpPreviewTool {...toolChrome(ROUTE)} gate={gate} />
      <AuditToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
