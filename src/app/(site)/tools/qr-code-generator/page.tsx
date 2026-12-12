import QRCodeGeneratorTool from "./QRCodeGeneratorTool";
import { toolChrome } from "../ToolChrome";

const ROUTE = "/tools/qr-code-generator";

/** Server wrapper: H1, intro and breadcrumb come from src/data/seoKeywords.ts. */
export default function Page() {
  return <QRCodeGeneratorTool {...toolChrome(ROUTE)} />;
}
