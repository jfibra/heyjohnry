import type { Metadata } from "next";
import SitemapGeneratorTool from "./SitemapGeneratorTool";
import AuditToolsNav from "@/components/audit/AuditToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/xml-sitemap-generator";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default async function Page() {
  const gate = await getToolGateConfig("xml-sitemap-generator");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <SitemapGeneratorTool gate={gate} {...toolChrome(ROUTE)} />
      <AuditToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
