import type { Metadata } from "next";
import RedirectCheckerTool from "./RedirectCheckerTool";
import AuditToolsNav from "@/components/audit/AuditToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/redirect-checker";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default async function Page() {
  const gate = await getToolGateConfig("redirect-checker");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <RedirectCheckerTool gate={gate} {...toolChrome(ROUTE)} />
      <AuditToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
