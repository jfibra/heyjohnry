import OgImageGeneratorTool from "./OgImageGeneratorTool";
import { toolChrome } from "../ToolChrome";

const ROUTE = "/tools/og-image-generator";

/** Server wrapper: H1, intro and breadcrumb come from src/data/seoKeywords.ts. */
export default function Page() {
  return <OgImageGeneratorTool {...toolChrome(ROUTE)} />;
}
