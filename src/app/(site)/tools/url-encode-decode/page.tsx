import type { Metadata } from "next";
import UrlCodecTool from "./UrlCodecTool";
import DevToolsNav from "@/components/tools/DevToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";

const ROUTE = "/tools/url-encode-decode";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default function Page() {
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <UrlCodecTool {...toolChrome(ROUTE)} />
      <DevToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
