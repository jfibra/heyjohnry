import type { Metadata } from "next";
import UnixTimestampTool from "./UnixTimestampTool";
import DevToolsNav from "@/components/tools/DevToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/unix-timestamp-converter";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default async function Page() {
  const gate = await getToolGateConfig("unix-timestamp-converter");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <UnixTimestampTool {...toolChrome(ROUTE)} gate={gate} />
      <DevToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
