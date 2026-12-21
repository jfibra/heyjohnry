import type { Metadata } from "next";
import UnixTimestampTool from "./UnixTimestampTool";
import DevToolsNav from "@/components/tools/DevToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";

const ROUTE = "/tools/unix-timestamp-converter";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default function Page() {
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <UnixTimestampTool {...toolChrome(ROUTE)} />
      <DevToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
