import type { Metadata } from "next";
import PasswordGeneratorTool from "./PasswordGeneratorTool";
import { toolChrome } from "../ToolChrome";
import { ToolGuide, ToolJsonLd } from "../ToolGuide";
import { buildNextMetadata } from "@/lib/mydailykit";

const ROUTE = "/tools/password-generator";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE);
}

/**
 * Server page: the H1, intro and breadcrumb (src/data/seoKeywords.ts) are
 * passed to the interactive tool; the guide and FAQ (src/data/toolGuides.ts)
 * render underneath it.
 */
export default function Page() {
  return (
    <>
      <ToolJsonLd route={ROUTE} />
      <PasswordGeneratorTool {...toolChrome(ROUTE)} />
      <ToolGuide route={ROUTE} />
    </>
  );
}
