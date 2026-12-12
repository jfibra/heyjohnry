import LinkShortenerTool from "./LinkShortenerTool";
import { toolChrome } from "../ToolChrome";

const ROUTE = "/tools/link-shortener";

/** Server wrapper: H1, intro and breadcrumb come from src/data/seoKeywords.ts. */
export default function Page() {
  return <LinkShortenerTool {...toolChrome(ROUTE)} />;
}
