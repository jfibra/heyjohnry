import type { Metadata } from "next";
import Base64Tool from "./Base64Tool";
import DevToolsNav from "@/components/tools/DevToolsNav";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";

const ROUTE = "/tools/base64-encode-decode";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

export default function Page() {
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <Base64Tool {...toolChrome(ROUTE)} />
      <DevToolsNav current={ROUTE} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
