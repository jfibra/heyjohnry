import ImageResizerTool from "./ImageResizerTool";
import { toolChrome } from "../ToolChrome";

const ROUTE = "/tools/image-resizer";

/** Server wrapper: H1, intro and breadcrumb come from src/data/seoKeywords.ts. */
export default function Page() {
  return <ImageResizerTool {...toolChrome(ROUTE)} />;
}
