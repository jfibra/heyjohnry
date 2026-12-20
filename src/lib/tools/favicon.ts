/**
 * Favicon package helpers: the ICO container (PNG images inside, which every
 * current browser reads), an SVG favicon with a dark-mode variant, the web
 * app manifest and the HTML to paste. Drawing happens in the browser.
 */

export interface IcoImage {
  /** Width and height in pixels (1–256). */
  size: number;
  png: Uint8Array;
}

/** Packs PNG images into one .ico file (ICONDIR + one ICONDIRENTRY per image + the PNG bytes). */
export function buildIco(images: IcoImage[]): Uint8Array {
  if (images.length === 0) throw new Error("An ICO needs at least one image.");
  const headerSize = 6 + 16 * images.length;
  const total = headerSize + images.reduce((n, img) => n + img.png.length, 0);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type: icon
  view.setUint16(4, images.length, true);
  let offset = headerSize;
  images.forEach((img, i) => {
    if (img.size < 1 || img.size > 256) throw new RangeError(`ICO images are 1–256 px; got ${img.size}.`);
    const entry = 6 + 16 * i;
    out[entry] = img.size === 256 ? 0 : img.size; // width (0 means 256)
    out[entry + 1] = img.size === 256 ? 0 : img.size; // height
    out[entry + 2] = 0; // palette colors
    out[entry + 3] = 0; // reserved
    view.setUint16(entry + 4, 1, true); // color planes
    view.setUint16(entry + 6, 32, true); // bits per pixel
    view.setUint32(entry + 8, img.png.length, true);
    view.setUint32(entry + 12, offset, true);
    out.set(img.png, offset);
    offset += img.png.length;
  });
  return out;
}

/** Reads the directory of an ICO file (for tests and checks). */
export function readIcoDirectory(ico: Uint8Array): { size: number; bytes: number; offset: number }[] {
  const view = new DataView(ico.buffer, ico.byteOffset, ico.byteLength);
  if (view.getUint16(0, true) !== 0 || view.getUint16(2, true) !== 1) throw new Error("Not an ICO file.");
  const count = view.getUint16(4, true);
  return Array.from({ length: count }, (_, i) => {
    const entry = 6 + 16 * i;
    return { size: ico[entry] || 256, bytes: view.getUint32(entry + 8, true), offset: view.getUint32(entry + 12, true) };
  });
}

export type IconShape = "rounded" | "circle" | "square";

export const FONTS = {
  sans: { label: "Sans", stack: "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" },
  serif: { label: "Serif", stack: "Georgia, 'Times New Roman', Times, serif" },
  mono: { label: "Mono", stack: "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace" },
  rounded: { label: "Rounded", stack: "ui-rounded, 'SF Pro Rounded', 'Arial Rounded MT Bold', 'Nunito', system-ui, sans-serif" },
} as const;
export type FontKey = keyof typeof FONTS;

export interface IconColors {
  /** Background color, or null for transparent. */
  background: string | null;
  /** Text color for letters. */
  foreground: string;
}

/** Splits text into user-perceived characters (an emoji with modifiers is one). */
export function graphemes(text: string): string[] {
  const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => { segment(t: string): Iterable<{ segment: string }> } }).Segmenter;
  if (Seg) return Array.from(new Seg(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment);
  return Array.from(text);
}

/** Font size as a share of the icon for 1, 2 or 3 characters. */
export function textScale(chars: number, isEmoji: boolean): number {
  if (isEmoji) return 0.62;
  return chars <= 1 ? 0.64 : chars === 2 ? 0.5 : 0.38;
}

function xml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

const HEX = /^#[0-9a-f]{6}$/i;
const color = (c: string | null) => (c && HEX.test(c) ? c : "none");

/**
 * An SVG favicon for text or an emoji. `dark` colors apply when the
 * browser is in dark mode (prefers-color-scheme), so the icon stays
 * readable on a dark tab bar.
 */
export function buildSvg(opts: {
  text: string;
  isEmoji: boolean;
  font: FontKey;
  shape: IconShape;
  light: IconColors;
  dark: IconColors;
}): string {
  const chars = graphemes(opts.text.trim()).slice(0, opts.isEmoji ? 1 : 3);
  const size = Math.round(textScale(chars.length, opts.isEmoji) * 100);
  const shape =
    opts.shape === "circle"
      ? '<circle class="bg" cx="50" cy="50" r="50"/>'
      : `<rect class="bg" width="100" height="100"${opts.shape === "rounded" ? ' rx="22"' : ""}/>`;
  const family = opts.isEmoji ? "'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif" : FONTS[opts.font].stack;
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">',
    `<style>.bg{fill:${color(opts.light.background)}}.fg{fill:${color(opts.light.foreground)}}`,
    `@media (prefers-color-scheme:dark){.bg{fill:${color(opts.dark.background)}}.fg{fill:${color(opts.dark.foreground)}}}</style>`,
    shape,
    `<text class="fg" x="50" y="${opts.isEmoji ? 54 : 52}" text-anchor="middle" dominant-baseline="central" font-family="${xml(family)}" font-weight="700" font-size="${size}">${xml(chars.join(""))}</text>`,
    "</svg>",
  ].join("");
}

export function buildManifest(opts: { name: string; shortName?: string; themeColor: string; backgroundColor: string }): string {
  const name = opts.name.trim() || "My Website";
  const manifest = {
    name,
    // Home screens cut names at about 12 characters.
    short_name: (opts.shortName ?? name).trim().slice(0, 12).trim() || name.slice(0, 12).trim(),
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    theme_color: HEX.test(opts.themeColor) ? opts.themeColor : "#ffffff",
    background_color: HEX.test(opts.backgroundColor) ? opts.backgroundColor : "#ffffff",
    display: "standalone",
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

/** The tags for <head>: ICO for old browsers, SVG for current ones, the Apple icon and the manifest. */
export function htmlSnippet(hasSvg: boolean): string {
  return [
    '<link rel="icon" href="/favicon.ico" sizes="32x32">',
    hasSvg ? '<link rel="icon" href="/favicon.svg" type="image/svg+xml">' : null,
    '<link rel="apple-touch-icon" href="/apple-touch-icon.png">',
    '<link rel="manifest" href="/site.webmanifest">',
  ]
    .filter(Boolean)
    .join("\n");
}

/** Files in the ZIP, in the order they're listed. */
export const PACKAGE_FILES = [
  "favicon.ico",
  "favicon.svg",
  "apple-touch-icon.png",
  "icon-192.png",
  "icon-512.png",
  "icon-512-maskable.png",
  "site.webmanifest",
  "README.txt",
] as const;
