import type { Metadata } from "next";
import SchemaGeneratorTool from "./SchemaGeneratorTool";
import AuditToolsNav from "@/components/audit/AuditToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/schema-markup-generator";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default async function Page() {
  const gate = await getToolGateConfig("schema-markup-generator");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <SchemaGeneratorTool {...toolChrome(ROUTE)} gate={gate} />
      <AuditToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
