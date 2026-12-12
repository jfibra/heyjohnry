import UtmBuilderTool from "./UtmBuilderTool";
import { toolChrome } from "../ToolChrome";

const ROUTE = "/tools/utm-builder";

/** Server wrapper: H1, intro and breadcrumb come from src/data/seoKeywords.ts. */
export default function Page() {
  return <UtmBuilderTool {...toolChrome(ROUTE)} />;
}
