import type { Metadata } from "next";
import UuidGeneratorTool from "./UuidGeneratorTool";
import DevToolsNav from "@/components/tools/DevToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/uuid-generator";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default async function Page() {
  const gate = await getToolGateConfig("uuid-generator");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <UuidGeneratorTool {...toolChrome(ROUTE)} gate={gate} />
      <DevToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
