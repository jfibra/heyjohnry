import PasswordGeneratorTool from "./PasswordGeneratorTool";
import { toolChrome } from "../ToolChrome";

const ROUTE = "/tools/password-generator";

/** Server wrapper: H1, intro and breadcrumb come from src/data/seoKeywords.ts. */
export default function Page() {
  return <PasswordGeneratorTool {...toolChrome(ROUTE)} />;
}
