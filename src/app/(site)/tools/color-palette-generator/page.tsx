import type { Metadata } from "next";
import ColorPaletteGeneratorTool from "./ColorPaletteGeneratorTool";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/color-palette-generator";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

/**
 * Server page: the H1, intro and breadcrumb (src/data/seoKeywords.ts) are
 * passed to the interactive tool; the guide and FAQ (src/data/toolGuides.ts)
 * render underneath it.
 */
export default async function Page() {
  const gate = await getToolGateConfig("color-palette-generator");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <ColorPaletteGeneratorTool {...toolChrome(ROUTE)} gate={gate} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
