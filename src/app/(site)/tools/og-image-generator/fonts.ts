/**
 * Google Fonts for the OG image generator, self-hosted by next/font: the
 * files are served from this site, so choosing a font sends nothing to
 * Google. preload is off, so a font downloads only when it is chosen
 * (document.fonts.load in the tool), never with the page.
 */
import { Archivo_Black, Bebas_Neue, Caveat, DM_Sans, Inter, JetBrains_Mono, Lora, Montserrat, Oswald, Playfair_Display, Poppins, Roboto_Slab, Space_Grotesk } from "next/font/google";
import { SYSTEM_SANS, type FontId } from "@/lib/tools/og/fonts";

const inter = Inter({ subsets: ["latin"], display: "swap", preload: false, adjustFontFallback: false });
const poppins = Poppins({ subsets: ["latin"], weight: ["400", "700"], display: "swap", preload: false, adjustFontFallback: false });
const montserrat = Montserrat({ subsets: ["latin"], display: "swap", preload: false, adjustFontFallback: false });
const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", preload: false, adjustFontFallback: false });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], display: "swap", preload: false, adjustFontFallback: false });
const playfair = Playfair_Display({ subsets: ["latin"], display: "swap", preload: false, adjustFontFallback: false });
const lora = Lora({ subsets: ["latin"], display: "swap", preload: false, adjustFontFallback: false });
const robotoSlab = Roboto_Slab({ subsets: ["latin"], display: "swap", preload: false, adjustFontFallback: false });
const oswald = Oswald({ subsets: ["latin"], display: "swap", preload: false, adjustFontFallback: false });
const bebas = Bebas_Neue({ subsets: ["latin"], weight: "400", display: "swap", preload: false, adjustFontFallback: false });
const archivoBlack = Archivo_Black({ subsets: ["latin"], weight: "400", display: "swap", preload: false, adjustFontFallback: false });
const jetbrains = JetBrains_Mono({ subsets: ["latin"], display: "swap", preload: false, adjustFontFallback: false });
const caveat = Caveat({ subsets: ["latin"], display: "swap", preload: false, adjustFontFallback: false });

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

/** CSS font-family lists for the canvas, web font first. */
export const FONT_FAMILY: Record<FontId, string> = {
  system: SYSTEM_SANS,
  inter: `${inter.style.fontFamily}, ${SYSTEM_SANS}`,
  poppins: `${poppins.style.fontFamily}, ${SYSTEM_SANS}`,
  montserrat: `${montserrat.style.fontFamily}, ${SYSTEM_SANS}`,
  "dm-sans": `${dmSans.style.fontFamily}, ${SYSTEM_SANS}`,
  "space-grotesk": `${spaceGrotesk.style.fontFamily}, ${SYSTEM_SANS}`,
  playfair: `${playfair.style.fontFamily}, Georgia, serif`,
  lora: `${lora.style.fontFamily}, Georgia, serif`,
  "roboto-slab": `${robotoSlab.style.fontFamily}, Georgia, serif`,
  oswald: `${oswald.style.fontFamily}, ${SYSTEM_SANS}`,
  bebas: `${bebas.style.fontFamily}, ${SYSTEM_SANS}`,
  "archivo-black": `${archivoBlack.style.fontFamily}, ${SYSTEM_SANS}`,
  jetbrains: `${jetbrains.style.fontFamily}, ${MONO}`,
  caveat: `${caveat.style.fontFamily}, cursive`,
};
