import FaviconGeneratorTool from "./FaviconGeneratorTool";
import { toolChrome } from "../ToolChrome";

const ROUTE = "/tools/favicon-generator";

/** Server wrapper: H1, intro and breadcrumb come from src/data/seoKeywords.ts. */
export default function Page() {
  return <FaviconGeneratorTool {...toolChrome(ROUTE)} />;
}
