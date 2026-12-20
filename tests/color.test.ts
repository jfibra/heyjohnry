import { test } from "node:test";
import assert from "node:assert/strict";
import { parseColor, CSS_COLOR_NAMES } from "../src/lib/tools/color.ts";

const hex = (input: string) => {
  const r = parseColor(input);
  assert.ok(r.ok, `${input}: ${r.ok ? "" : r.error}`);
  return r.ok ? r : assert.fail();
};

test("hex with 3, 4, 6 or 8 digits, with or without #", () => {
  assert.deepEqual(hex("#e40a2d"), { ok: true, hex: "#E40A2D", alpha: 1 });
  assert.equal(hex("E40A2D").hex, "#E40A2D");
  assert.equal(hex("#fa3").hex, "#FFAA33");
  assert.equal(hex("fa3").hex, "#FFAA33");
  assert.deepEqual(hex("#fa38"), { ok: true, hex: "#FFAA33", alpha: 0x88 / 255 });
  assert.deepEqual(hex("#E40A2D80"), { ok: true, hex: "#E40A2D", alpha: 0x80 / 255 });
});

test("rgb() and rgba() in comma or space syntax, numbers or percentages", () => {
  assert.equal(hex("rgb(228, 10, 45)").hex, "#E40A2D");
  assert.equal(hex("rgb(228 10 45)").hex, "#E40A2D");
  assert.equal(hex("RGB(100%, 0%, 50%)").hex, "#FF0080");
  assert.deepEqual(hex("rgba(0, 0, 0, 0.5)"), { ok: true, hex: "#000000", alpha: 0.5 });
  assert.deepEqual(hex("rgb(255 255 255 / 25%)"), { ok: true, hex: "#FFFFFF", alpha: 0.25 });
  assert.equal(hex("rgb(300, -5, 128)").hex, "#FF0080");
});

test("hsl() and hsla()", () => {
  assert.equal(hex("hsl(0, 100%, 50%)").hex, "#FF0000");
  assert.equal(hex("hsl(120deg 100% 25%)").hex, "#008000");
  assert.equal(hex("hsl(240 100% 50% / 0.5)").alpha, 0.5);
  assert.equal(hex("hsla(-120, 100%, 50%, 1)").hex, "#0000FF");
});

test("CSS color names, any case", () => {
  assert.equal(hex("crimson").hex, "#DC143C");
  assert.equal(hex("  RebeccaPurple ").hex, "#663399");
  assert.equal(Object.keys(CSS_COLOR_NAMES).length, 148);
  assert.deepEqual(hex("transparent"), { ok: true, hex: "#000000", alpha: 0 });
});

test("invalid input gets a specific message, never a silent no-op", () => {
  const cases: [string, RegExp][] = [
    ["zzz", /isn't a color/],
    ["#zzz", /only 0–9 and A–F/],
    ["#12345", /3, 4, 6 or 8 digits; "#12345" has 5/],
    ["", /Enter a color/],
    ["rgb(1, 2)", /three values/],
    ["rgb(a, b, c)", /0 to 255/],
    ["hsl(red, 50%, 50%)", /hue in degrees/],
    ["rgb(1 2 3 / 4 / 5)", /three values/],
  ];
  for (const [input, message] of cases) {
    const r = parseColor(input);
    assert.equal(r.ok, false, input);
    if (!r.ok) assert.match(r.error, message, input);
  }
});
