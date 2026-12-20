import { test } from "node:test";
import assert from "node:assert/strict";
import { clampRect, cropRect, drawPlan, rectCenter, sameRatio } from "../src/lib/tools/resize-geometry.ts";

const close = (a: number, b: number, msg?: string) => assert.ok(Math.abs(a - b) < 1e-6, msg ?? `${a} ≈ ${b}`);

test("a 1600×900 image into the 1080×1080 preset is cropped, not stretched (the reported bug)", () => {
  const plan = drawPlan("crop", 1600, 900, 1080, 1080);
  // The source area is square: same scale on both axes.
  close(plan.sw / plan.sh, 1, "square source area");
  close(plan.dw / plan.sw, plan.dh / plan.sh, "same scale horizontally and vertically");
  assert.deepEqual([plan.sx, plan.sy, plan.sw, plan.sh], [350, 0, 900, 900]);
  assert.deepEqual([plan.dx, plan.dy, plan.dw, plan.dh], [0, 0, 1080, 1080]);
});

test("fit keeps the whole image, centred, with padding", () => {
  const plan = drawPlan("fit", 1600, 900, 1080, 1080);
  assert.equal(plan.padded, true);
  close(plan.dw / plan.sw, plan.dh / plan.sh);
  assert.deepEqual([plan.sx, plan.sy, plan.sw, plan.sh], [0, 0, 1600, 900]);
  close(plan.dw, 1080);
  close(plan.dh, 607.5);
  close(plan.dy, (1080 - 607.5) / 2);
  const tall = drawPlan("fit", 900, 1600, 1080, 1080);
  close(tall.dh, 1080);
  close(tall.dx, (1080 - 607.5) / 2);
});

test("stretch fills the canvas (only when asked for)", () => {
  assert.deepEqual(drawPlan("stretch", 1600, 900, 1080, 1080), { sx: 0, sy: 0, sw: 1600, sh: 900, dx: 0, dy: 0, dw: 1080, dh: 1080, padded: false });
});

test("the same shape just scales, whatever the mode", () => {
  for (const mode of ["crop", "fit", "stretch"] as const) {
    assert.deepEqual(drawPlan(mode, 1600, 900, 800, 450), { sx: 0, sy: 0, sw: 1600, sh: 900, dx: 0, dy: 0, dw: 800, dh: 450, padded: false });
  }
  assert.equal(sameRatio(1600, 900, 1280, 721), true);
  assert.equal(sameRatio(1600, 900, 1080, 1080), false);
});

test("the crop box moves, zooms and always stays inside the image", () => {
  const left = cropRect(1600, 900, 1080, 1080, 1, { x: 0, y: 0.5 });
  assert.deepEqual(left, { x: 0, y: 0, width: 900, height: 900 });
  const right = cropRect(1600, 900, 1080, 1080, 1, { x: 1, y: 0.5 });
  assert.equal(right.x, 700);
  const zoomed = cropRect(1600, 900, 1080, 1080, 2, { x: 0.25, y: 0.25 });
  assert.deepEqual(zoomed, { x: 175, y: 0, width: 450, height: 450 });
  assert.deepEqual(clampRect({ x: -50, y: 800, width: 450, height: 450 }, 1600, 900), { x: 0, y: 450, width: 450, height: 450 });
  const c = rectCenter(zoomed, 1600, 900);
  assert.deepEqual(cropRect(1600, 900, 1080, 1080, 2, c), zoomed);
  // A wide target from a tall image.
  const banner = cropRect(1080, 1920, 1584, 396);
  close(banner.width / banner.height, 4);
  assert.equal(banner.width, 1080);
});

test("size rules: a percentage, a width or a height follow each image's shape; exact sizes don't", async () => {
  const { dimsFor } = await import("../src/lib/tools/resize-geometry.ts");
  assert.deepEqual(dimsFor({ kind: "percent", percent: 50 }, 1600, 900), { width: 800, height: 450 });
  assert.deepEqual(dimsFor({ kind: "percent", percent: 50 }, 3000, 4000), { width: 1500, height: 2000 });
  assert.deepEqual(dimsFor({ kind: "percent", percent: 33 }, 101, 99), { width: 33, height: 33 });
  assert.deepEqual(dimsFor({ kind: "percent", percent: 0.01 }, 100, 100), { width: 1, height: 1 });
  assert.deepEqual(dimsFor({ kind: "width", width: 800 }, 1600, 900), { width: 800, height: 450 });
  assert.deepEqual(dimsFor({ kind: "width", width: 800 }, 900, 1600), { width: 800, height: 1422 });
  assert.deepEqual(dimsFor({ kind: "height", height: 300 }, 1600, 900), { width: 533, height: 300 });
  assert.deepEqual(dimsFor({ kind: "exact", width: 1080, height: 1350 }, 1600, 900), { width: 1080, height: 1350 });
  // A cleared field: no size, so nothing can be saved.
  assert.deepEqual(dimsFor({ kind: "width", width: 0 }, 1600, 900), { width: 0, height: 0 });
  assert.deepEqual(dimsFor({ kind: "percent", percent: Number.NaN }, 1600, 900), { width: 0, height: 0 });
});
