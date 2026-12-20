/**
 * QR code generator: every shape combination must still scan, with and
 * without a center image; contrast and "Save my style" rules.
 *
 * Codes are drawn from the real SVG with resvg and read back with zxing
 * (the same decoder the page uses for its "Scans OK" badge).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { readBarcodes } from "zxing-wasm/reader";
import { DOT_STYLES, MARKER_BORDER_STYLES, MARKER_CENTER_STYLES } from "../src/lib/qr/shapes.ts";
import { ICON_IDS } from "../src/lib/qr/icons.ts";
import { ZXING_WASM_URL } from "../src/lib/qr/browser.ts";
import { QrContentTooLongError, renderQr } from "../src/lib/qr/render.ts";
import {
  DEFAULT_DESIGN,
  FRAME_STYLES,
  SAVED_IMAGE_MAX_BYTES,
  TEMPLATE_IDS,
  applyTemplate,
  contrastRatio,
  contrastReport,
  restoreStyle,
  sanitizeDesign,
  serializeStyle,
  swapColors,
  type CenterImage,
  type QrDesign,
} from "../src/lib/qr/style.ts";

const require = createRequire(import.meta.url);
const { Resvg } = require("@resvg/resvg-js") as typeof import("@resvg/resvg-js");

const URL_TEXT = "https://heyjohnry.com/s/spring-sale?src=qr";

/** Draws the SVG at `px` wide on white (as printed) and returns what zxing reads, or null. */
async function scan(svg: string, px = 480): Promise<string | null> {
  const png = new Resvg(svg, { fitTo: { mode: "width", value: px }, background: "#ffffff", font: { loadSystemFonts: svg.includes("<text") } }).render().asPng();
  const [hit] = await readBarcodes(png, { formats: ["QRCode"], tryInvert: false, maxNumberOfSymbols: 1 });
  return hit?.isValid ? hit.text : null;
}

/** A tiny PNG encoder, for a busy test logo. */
function png(width: number, height: number, pixel: (x: number, y: number) => [number, number, number, number]): string {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    for (let x = 0; x < width; x++) raw.set(pixel(x, y), y * (width * 4 + 1) + 1 + x * 4);
  }
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const out = Buffer.alloc(12 + data.length);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), 8 + data.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const file = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
  return `data:image/png;base64,${file.toString("base64")}`;
}

// Worst case for a logo: dark, saturated and busy right up to its edges.
const LOGO_COLORS: [number, number, number, number][] = [
  [17, 17, 17, 255],
  [228, 10, 45, 255],
  [255, 255, 255, 255],
  [29, 78, 216, 255],
];
const LOGO: CenterImage = { kind: "upload", dataUrl: png(64, 64, (x, y) => LOGO_COLORS[(Math.floor(x / 8) + Math.floor(y / 8)) % 4]), width: 64, height: 64 };

const design = (patch: Partial<QrDesign> = {}): QrDesign => ({ ...DEFAULT_DESIGN, ...patch });

test("every dot × marker border × marker center combination scans, with and without a 25% center image at H", async () => {
  const failures: string[] = [];
  let checked = 0;
  for (const dots of DOT_STYLES) {
    for (const markerBorder of MARKER_BORDER_STYLES) {
      for (const markerCenter of MARKER_CENTER_STYLES) {
        for (const withImage of [false, true]) {
          const d = design({ dots, markerBorder, markerCenter, ecc: "H", image: { ...DEFAULT_DESIGN.image, size: 25 } });
          const { svg, ecc } = renderQr({ text: URL_TEXT, design: d, image: withImage ? LOGO : null });
          assert.equal(ecc, "H");
          const read = await scan(svg);
          checked++;
          if (read !== URL_TEXT) failures.push(`${dots} / ${markerBorder} / ${markerCenter}${withImage ? " + image" : ""}: read ${JSON.stringify(read)}`);
        }
      }
    }
  }
  assert.equal(checked, DOT_STYLES.length * MARKER_BORDER_STYLES.length * MARKER_CENTER_STYLES.length * 2);
  assert.deepEqual(failures, []);
});

test("a center image forces High error correction, and every image backdrop still scans", async () => {
  const d = design({ ecc: "L" });
  assert.equal(renderQr({ text: URL_TEXT, design: d }).ecc, "L");
  assert.equal(renderQr({ text: URL_TEXT, design: d, image: LOGO }).ecc, "H");
  for (const backdrop of ["none", "square", "rounded", "circle"] as const) {
    for (const clearDots of [true, false]) {
      for (const size of [10, 20, 30]) {
        const { svg } = renderQr({ text: URL_TEXT, design: design({ image: { ...DEFAULT_DESIGN.image, backdrop, clearDots, size, padding: 10 } }), image: LOGO });
        assert.equal(await scan(svg), URL_TEXT, `${backdrop}, clear dots ${clearDots}, ${size}%`);
      }
    }
  }
});

test("built-in icons, templates, gradients, frames and the quiet zone all scan", async () => {
  for (const id of ICON_IDS) {
    // At the largest size, on every backdrop, and drawn straight over the dots.
    for (const backdrop of ["rounded", "circle", "none"] as const) {
      for (const clearDots of [true, false]) {
        const { svg } = renderQr({ text: URL_TEXT, design: design({ image: { ...DEFAULT_DESIGN.image, size: 30, backdrop, clearDots } }), image: { kind: "icon", id } });
        assert.equal(await scan(svg), URL_TEXT, `icon ${id} on ${backdrop}, clear dots ${clearDots}`);
      }
    }
  }
  // Icons fill the image box; pictures fit inside a circle backdrop.
  const at = (svg: string) => Number(/<g transform="translate\(([\d.]+) [\d.]+\) scale\(/.exec(svg)?.[1]);
  const iconRect = renderQr({ text: URL_TEXT, design: design({ image: { ...DEFAULT_DESIGN.image, backdrop: "rounded" } }), image: { kind: "icon", id: "website" } }).svg;
  const iconCircle = renderQr({ text: URL_TEXT, design: design({ image: { ...DEFAULT_DESIGN.image, backdrop: "circle" } }), image: { kind: "icon", id: "website" } }).svg;
  assert.ok(Number.isFinite(at(iconRect)), "icon group found");
  assert.equal(at(iconCircle), at(iconRect));
  for (const id of TEMPLATE_IDS) {
    const d = applyTemplate(DEFAULT_DESIGN, id);
    assert.ok(contrastReport(d).ratio >= 4, `template ${id} contrast ${contrastReport(d).ratio.toFixed(2)}`);
    assert.equal(contrastReport(d).inverted, false, `template ${id}`);
    assert.equal(await scan(renderQr({ text: URL_TEXT, design: d }).svg), URL_TEXT, `template ${id}`);
  }
  for (const type of ["linear", "radial"] as const) {
    for (const angle of [0, 45, 90, 180, 300]) {
      const d = design({ dots: "rounded", dotsFill: { type, color: "#0b3d91", color2: "#5b21b6", angle } });
      assert.equal(await scan(renderQr({ text: URL_TEXT, design: d }).svg), URL_TEXT, `${type} ${angle}°`);
    }
  }
  for (const style of FRAME_STYLES) {
    for (const textSize of ["s", "l"] as const) {
      const d = design({ frame: { ...DEFAULT_DESIGN.frame, style, textSize, text: "Scan for Wi-Fi & <menu>" } });
      const { svg } = renderQr({ text: URL_TEXT, design: d, image: { kind: "icon", id: "wifi" } });
      assert.ok(!svg.includes("<menu>"), "label text is escaped");
      assert.equal(await scan(svg), URL_TEXT, `frame ${style} ${textSize}`);
    }
  }
  for (const margin of [0, 2, 10]) {
    assert.equal(await scan(renderQr({ text: URL_TEXT, design: design({ margin }) }).svg), URL_TEXT, `quiet zone ${margin}`);
  }
});

test("transparent codes have no background, and a long text is refused clearly", async () => {
  const { svg } = renderQr({ text: URL_TEXT, design: design({ transparent: true }) });
  assert.ok(!svg.includes(`fill="#ffffff"`), "nothing is painted behind the code");
  assert.equal(await scan(svg), URL_TEXT, "scans on white");
  assert.throws(() => renderQr({ text: "x".repeat(3000), design: design({ ecc: "H" }) }), QrContentTooLongError);
});

test("light grey on white is too faint to scan, and the contrast check says so", async () => {
  const faint = design({ dotsFill: { ...DEFAULT_DESIGN.dotsFill, color: "#eeeeee" } });
  const report = contrastReport(faint);
  assert.equal(report.level, "block");
  assert.ok(report.ratio < 1.2);
  assert.equal(await scan(renderQr({ text: URL_TEXT, design: faint }).svg), null);
});

test("contrast: the weakest color counts, gradients and separate marker colors included", () => {
  assert.equal(Math.round(contrastRatio("#000000", "#ffffff")), 21);
  assert.equal(contrastRatio("#fff", "#ffffff"), 1);
  assert.ok(Math.abs(contrastRatio("#767676", "#ffffff") - 4.54) < 0.01);

  const base = design();
  assert.equal(contrastReport(base).level, "ok");
  // A gradient is as weak as its lightest stop.
  const fading = design({ dotsFill: { type: "linear", color: "#000000", color2: "#bbbbbb", angle: 0 } });
  const fadeReport = contrastReport(fading);
  assert.equal(fadeReport.weakest, "#bbbbbb");
  assert.equal(fadeReport.level, "block");
  assert.equal(contrastReport(design({ dotsFill: { type: "radial", color: "#000000", color2: "#8a8a8a", angle: 0 } })).level, "warn");
  // A solid fill ignores the unused second stop.
  assert.equal(contrastReport(design({ dotsFill: { type: "solid", color: "#000000", color2: "#ffffff", angle: 0 } })).level, "ok");
  // Marker colors count only when they're set separately.
  const markers = design({ markersSameAsDots: false, markerBorderColor: "#000000", markerCenterColor: "#dddddd" });
  assert.equal(contrastReport(markers).weakest, "#dddddd");
  assert.equal(contrastReport({ ...markers, markersSameAsDots: true }).level, "ok");
  // Transparent backgrounds are measured against white paper.
  const clear = contrastReport(design({ transparent: true, background: "#000000" }));
  assert.equal(clear.against, "#ffffff");
  assert.equal(clear.level, "ok");
  assert.equal(contrastReport(design({ transparent: true, dotsFill: { ...DEFAULT_DESIGN.dotsFill, color: "#f0f0f0" } })).level, "block");
  // Light dots on a dark background: high contrast, but inverted.
  const inverted = design({ dotsFill: { ...DEFAULT_DESIGN.dotsFill, color: "#ffffff" }, background: "#111111" });
  assert.equal(contrastReport(inverted).inverted, true);
  assert.equal(contrastReport(swapColors(inverted)).inverted, false);
  assert.equal(swapColors(inverted).background, "#ffffff");
});

test("Save my style keeps the look and never the content", () => {
  const secrets = ["https://example.com/private-page", "MyWifiPassw0rd!", "+63 917 000 0000", "jane@example.com", "Jane Example"];
  // Everything the tool holds, content included, as if passed in by mistake.
  const state = {
    design: applyTemplate({ ...DEFAULT_DESIGN, frame: { ...DEFAULT_DESIGN.frame, style: "ticket" as const, text: "Scan for menu" } }, "ocean"),
    image: LOGO,
    template: "ocean" as const,
    url: secrets[0],
    wifiPassword: secrets[1],
    phone: secrets[2],
    email: secrets[3],
    name: secrets[4],
  };
  const saved = serializeStyle(state);
  for (const secret of secrets) assert.ok(!saved.includes(secret), `saved style must not contain ${secret}`);
  // Extra keys smuggled inside the design are dropped too.
  const smuggled = serializeStyle({ ...state, design: { ...state.design, url: secrets[0] } as QrDesign });
  assert.ok(!smuggled.includes(secrets[0]));

  const restored = restoreStyle(saved);
  assert.deepEqual(restored, { design: state.design, image: LOGO, template: "ocean" });

  // Icons are kept by name; large uploads are left out.
  assert.deepEqual(restoreStyle(serializeStyle({ ...state, image: { kind: "icon", id: "wifi" } }))?.image, { kind: "icon", id: "wifi" });
  const big = "data:image/png;base64," + "A".repeat(Math.ceil((SAVED_IMAGE_MAX_BYTES * 4) / 3) + 8);
  assert.equal(restoreStyle(serializeStyle({ ...state, image: { kind: "upload", dataUrl: big, width: 10, height: 10 } }))?.image, null);
  // Only PNG data URLs are kept (uploads are redrawn as PNG first).
  assert.equal(restoreStyle(serializeStyle({ ...state, image: { kind: "upload", dataUrl: "data:image/svg+xml;base64,PHN2Zz4=", width: 1, height: 1 } }))?.image, null);

  // Anything broken or tampered with falls back safely.
  assert.equal(restoreStyle(null), null);
  assert.equal(restoreStyle("not json"), null);
  assert.equal(restoreStyle(JSON.stringify({ v: 2 })), null);
  const tampered = restoreStyle(JSON.stringify({ v: 1, design: { dots: "<script>", margin: 99, background: "red", frame: { text: "x".repeat(80) } } }));
  assert.equal(tampered?.design.dots, "square");
  assert.equal(tampered?.design.margin, 10);
  assert.equal(tampered?.design.background, "#ffffff");
  assert.equal(tampered?.design.frame.text.length, 30);
  assert.deepEqual(sanitizeDesign(undefined), DEFAULT_DESIGN);
});

test("the decoder served to browsers is the same file as the installed zxing-wasm", () => {
  const dir = new URL("../public/vendor/zxing/", import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith(".wasm"));
  assert.equal(files.length, 1, "exactly one decoder file");
  const version = (JSON.parse(readFileSync(new URL("../node_modules/zxing-wasm/package.json", import.meta.url), "utf8")) as { version: string }).version;
  assert.equal(files[0], `zxing_reader-${version}.wasm`);
  assert.equal(ZXING_WASM_URL, `/vendor/zxing/${files[0]}`, "the page asks for this file");
  const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
  assert.equal(hash(readFileSync(new URL(files[0], dir))), hash(readFileSync(require.resolve("zxing-wasm/reader/zxing_reader.wasm"))));
});
