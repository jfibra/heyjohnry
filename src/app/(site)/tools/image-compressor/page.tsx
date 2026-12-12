import ImageCompressorTool from "./ImageCompressorTool";
import { toolChrome } from "../ToolChrome";

const ROUTE = "/tools/image-compressor";

/** Server wrapper: H1, intro and breadcrumb come from src/data/seoKeywords.ts. */
export default function Page() {
  return <ImageCompressorTool {...toolChrome(ROUTE)} />;
}
