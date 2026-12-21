import type { Metadata } from "next";
import UuidGeneratorTool from "./UuidGeneratorTool";
import DevToolsNav from "@/components/tools/DevToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";

const ROUTE = "/tools/uuid-generator";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default function Page() {
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <UuidGeneratorTool {...toolChrome(ROUTE)} />
      <DevToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
