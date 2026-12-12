import ColorPaletteGeneratorTool from "./ColorPaletteGeneratorTool";
import { toolChrome } from "../ToolChrome";

const ROUTE = "/tools/color-palette-generator";

/** Server wrapper: H1, intro and breadcrumb come from src/data/seoKeywords.ts. */
export default function Page() {
  return <ColorPaletteGeneratorTool {...toolChrome(ROUTE)} />;
}
