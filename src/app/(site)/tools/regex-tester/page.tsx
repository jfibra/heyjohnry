import type { Metadata } from "next";
import RegexTesterTool from "./RegexTesterTool";
import DevToolsNav from "@/components/tools/DevToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/regex-tester";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default async function Page() {
  const gate = await getToolGateConfig("regex-tester");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <RegexTesterTool {...toolChrome(ROUTE)} gate={gate} />
      <DevToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
