import JsonFormatterTool from "./JsonFormatterTool";
import { toolChrome } from "../ToolChrome";

const ROUTE = "/tools/json-formatter";

/** Server wrapper: H1, intro and breadcrumb come from src/data/seoKeywords.ts. */
export default function Page() {
  return <JsonFormatterTool {...toolChrome(ROUTE)} />;
}
