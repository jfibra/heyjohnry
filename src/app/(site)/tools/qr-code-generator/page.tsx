import type { Metadata } from "next";
import QRCodeGeneratorTool from "./QRCodeGeneratorTool";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";
import { renderQr } from "@/lib/qr/render";
import { DEFAULT_DESIGN } from "@/lib/qr/style";
import { INITIAL_TEXT } from "./defaults";
import { getToolGateConfig } from "@/lib/gate/server";

const ROUTE = "/tools/qr-code-generator";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

/**
 * Server page: the H1, intro and breadcrumb (src/data/seoKeywords.ts) are
 * passed to the interactive tool; the guide and FAQ (src/data/toolGuides.ts)
 * render underneath it. The first preview is drawn here, so the renderer
 * only loads in the browser once the visitor starts using the tool.
 */
export default async function Page() {
  const { svg } = renderQr({ text: INITIAL_TEXT, design: DEFAULT_DESIGN, idPrefix: "qrp" });
  const gate = await getToolGateConfig("qr-code-generator");
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <QRCodeGeneratorTool {...toolChrome(ROUTE)} initialSvg={svg} gate={gate} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
