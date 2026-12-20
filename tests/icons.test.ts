import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { spriteSvg, spriteSymbols } from "../src/components/icons/sprite-source.ts";
import { BRAND_SPRITE_VERSION } from "../src/components/icons/sprite-version.ts";

const root = join(import.meta.dirname, "..");

test("public/icons/brands.svg matches the icon sources (run node scripts/icons/build-sprite.ts)", () => {
  const svg = spriteSvg();
  assert.equal(readFileSync(join(root, "public", "icons", "brands.svg"), "utf8"), svg);
  assert.equal(BRAND_SPRITE_VERSION, createHash("sha256").update(svg).digest("hex").slice(0, 10));
});

test("every sprite symbol has a unique id and path data", () => {
  const symbols = spriteSymbols();
  assert.equal(new Set(symbols.map((s) => s.id)).size, symbols.length);
  for (const s of symbols) assert.match(s.d, /^[Mm]/, s.id);
});
