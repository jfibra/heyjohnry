import { test } from "node:test";
import assert from "node:assert/strict";
import UPNG from "upng-js";
import { copyJpegExif, crc32, jpegExif, readTiff, sniff, stripMetadata } from "../src/lib/tools/image/meta.ts";
import { colorsForQuality, encodePngColors } from "../src/lib/tools/image/png-quant.ts";
import { MAX_FILES, capFiles, outputName, totals, uniqueNames } from "../src/lib/tools/image/batch.ts";
import { avifQuality } from "../src/lib/tools/image/compress-job.ts";

// ---- Builders for small synthetic files -------------------------------

const bytes = (...parts: (number[] | Uint8Array | string)[]) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : [...p])));

/** A big-endian TIFF block with the given IFD0 tags (SHORT values; 0x8825 as a LONG offset). */
function tiff(tags: [number, number][]): Uint8Array {
  const out: number[] = [0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8, tags.length >> 8, tags.length & 0xff];
  for (const [tag, value] of tags) {
    const type = tag === 0x8825 ? 4 : 3;
    out.push(tag >> 8, tag & 0xff, 0, type, 0, 0, 0, 1);
    out.push(...(type === 4 ? [value >>> 24, (value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff] : [value >> 8, value & 0xff, 0, 0]));
  }
  out.push(0, 0, 0, 0);
  return Uint8Array.from(out);
}

const ORIENTATION = 0x0112;
const MAKE = 0x010f; // (really ASCII; a SHORT is enough for these tests)
const GPS = 0x8825;

function segment(marker: number, payload: Uint8Array): Uint8Array {
  const len = payload.length + 2;
  return bytes([0xff, marker, len >> 8, len & 0xff], payload);
}

const APP0 = segment(0xe0, bytes("JFIF\0", [1, 1, 0, 0, 1, 0, 1, 0, 0]));
const ICC = segment(0xe2, bytes("ICC_PROFILE\0", [1, 1, 9, 9, 9]));
const DQT = segment(0xdb, bytes([0, ...new Array(64).fill(1)]));
const SCAN = bytes([0xff, 0xda, 0, 8, 1, 1, 0, 0, 0x3f, 0], [0x12, 0x34, 0x56, 0xff, 0x00, 0x78], [0xff, 0xd9]);

function jpeg(...segments: Uint8Array[]): Uint8Array {
  return bytes([0xff, 0xd8], ...segments, SCAN);
}
const exif = (tags: [number, number][]) => segment(0xe1, bytes("Exif\0\0", tiff(tags)));
const xmp = segment(0xe1, bytes("http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>"));
const comment = segment(0xfe, bytes("Shot in Cebu"));

const endsWith = (a: Uint8Array, b: Uint8Array) => Buffer.from(a.subarray(a.length - b.length)).equals(Buffer.from(b));
const has = (a: Uint8Array, text: string) => Buffer.from(a).includes(Buffer.from(text, "latin1"));

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const body = bytes(type, data);
  const crc = crc32(body);
  const len = data.length;
  return bytes([len >>> 24, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff], body, [crc >>> 24, (crc >> 16) & 0xff, (crc >> 8) & 0xff, crc & 0xff]);
}

/** Chunk types of a PNG, checking every CRC on the way. */
function pngChunks(b: Uint8Array): { type: string; data: Uint8Array }[] {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out: { type: string; data: Uint8Array }[] = [];
  for (let i = 8; i + 12 <= b.length; ) {
    const len = dv.getUint32(i);
    const type = String.fromCharCode(...b.subarray(i + 4, i + 8));
    assert.equal(dv.getUint32(i + 8 + len), crc32(b.subarray(i + 4, i + 8 + len)), `CRC of ${type}`);
    out.push({ type, data: b.subarray(i + 8, i + 8 + len) });
    i += 12 + len;
  }
  return out;
}

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const IHDR = pngChunk("IHDR", bytes([0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]));
const IDAT = pngChunk("IDAT", bytes([0x78, 0x9c, 0x63, 0x60, 0x60, 0x60, 0xf8, 0x0f, 0x00, 0x01, 0x04, 0x01, 0x00]));
const IEND = pngChunk("IEND", new Uint8Array(0));

function riffChunk(type: string, data: Uint8Array): Uint8Array {
  const len = data.length;
  return bytes(type, [len & 0xff, (len >> 8) & 0xff, (len >> 16) & 0xff, len >>> 24], data, len & 1 ? [0] : []);
}
function webp(...chunks: Uint8Array[]): Uint8Array {
  const body = bytes("WEBP", ...chunks);
  const len = body.length;
  return bytes("RIFF", [len & 0xff, (len >> 8) & 0xff, (len >> 16) & 0xff, len >>> 24], body);
}
const webpChunks = (b: Uint8Array) => {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out: { type: string; data: Uint8Array }[] = [];
  for (let i = 12; i + 8 <= b.length; ) {
    const len = dv.getUint32(i + 4, true);
    out.push({ type: String.fromCharCode(...b.subarray(i, i + 4)), data: b.subarray(i + 8, i + 8 + len) });
    i += 8 + len + (len & 1);
  }
  return out;
};

// ---- Tests -------------------------------------------------------------

test("sniff tells JPEG, PNG and WebP apart by their bytes", () => {
  assert.equal(sniff(jpeg(APP0)), "jpeg");
  assert.equal(sniff(bytes(PNG_SIG, IHDR, IDAT, IEND)), "png");
  assert.equal(sniff(webp(riffChunk("VP8L", bytes([0x2f, 0, 0, 0, 0])))), "webp");
  assert.equal(sniff(bytes("GIF89a")), "other");
});

test("JPEG: EXIF, GPS, XMP and comments go; ICC stays; the photo stays upright", () => {
  const original = jpeg(APP0, exif([[MAKE, 7], [ORIENTATION, 6], [GPS, 200]]), xmp, comment, ICC, DQT);
  assert.deepEqual(jpegExif(original), { orientation: 6, hasGps: true, orientationAt: 30, entries: 3 });

  const { bytes: out, removed } = stripMetadata(original);
  assert.deepEqual(removed.sort(), ["GPS location", "XMP", "camera data (EXIF)", "comments"]);
  assert.ok(out.length < original.length);
  assert.ok(!has(out, "xmpmeta") && !has(out, "Shot in Cebu"));
  assert.ok(has(out, "ICC_PROFILE"), "color profile kept");
  assert.ok(endsWith(out, SCAN), "image data untouched");
  // Only the rotation is left, right after APP0.
  assert.deepEqual(jpegExif(out), { orientation: 6, hasGps: false, orientationAt: 18, entries: 1 });
  assert.ok(Buffer.from(out.subarray(2, 2 + APP0.length)).equals(Buffer.from(APP0)));
  assert.equal(out[2 + APP0.length + 1], 0xe1);
  // Stripping again changes nothing.
  assert.equal(stripMetadata(out).bytes, out);
});

test("JPEG: no rotation needed means no EXIF at all; nothing to remove means the same bytes", () => {
  const upright = stripMetadata(jpeg(APP0, exif([[ORIENTATION, 1], [GPS, 100]]), DQT));
  assert.deepEqual(upright.removed.sort(), ["GPS location", "camera data (EXIF)"]);
  assert.equal(jpegExif(upright.bytes), null);

  const rotationOnly = jpeg(APP0, exif([[ORIENTATION, 8]]), DQT);
  const same = stripMetadata(rotationOnly);
  assert.equal(same.bytes, rotationOnly);
  assert.deepEqual(same.removed, []);

  const plain = jpeg(APP0, ICC, DQT);
  assert.equal(stripMetadata(plain).bytes, plain);
});

test("JPEG: keeping metadata copies the EXIF into the new file, turned upright", () => {
  const source = jpeg(APP0, exif([[MAKE, 7], [ORIENTATION, 6], [GPS, 200]]), DQT);
  const reencoded = jpeg(APP0, DQT);
  const out = copyJpegExif(source, reencoded);
  assert.deepEqual(jpegExif(out), { orientation: 1, hasGps: true, orientationAt: 30, entries: 3 });
  assert.ok(endsWith(out, SCAN));
  // The source is left alone.
  assert.equal(jpegExif(source)?.orientation, 6);
  // No EXIF to copy: the new file as it was.
  assert.equal(copyJpegExif(reencoded, reencoded), reencoded);
});

test("PNG: text notes, time and EXIF go, a rotation is kept on its own, every CRC is valid", () => {
  const original = bytes(
    PNG_SIG,
    IHDR,
    pngChunk("tEXt", bytes("Author\0Juan Dela Cruz")),
    pngChunk("tIME", bytes([7, 234, 12, 20, 9, 0, 0])),
    pngChunk("eXIf", tiff([[MAKE, 7], [ORIENTATION, 6], [GPS, 200]])),
    IDAT,
    IEND
  );
  const { bytes: out, removed } = stripMetadata(original);
  assert.deepEqual(removed.sort(), ["GPS location", "camera data (EXIF)", "text notes"]);
  const chunks = pngChunks(out);
  assert.deepEqual(chunks.map((c) => c.type), ["IHDR", "eXIf", "IDAT", "IEND"]);
  assert.deepEqual(readTiff(chunks[1].data), { orientation: 6, hasGps: false, orientationAt: 18, entries: 1 });

  const plain = bytes(PNG_SIG, IHDR, IDAT, IEND);
  assert.equal(stripMetadata(plain).bytes, plain);
});

test("WebP: EXIF and XMP chunks go, the header and flags are fixed", () => {
  const vp8x = (flags: number) => riffChunk("VP8X", bytes([flags, 0, 0, 0, 0, 0, 0, 0, 0, 0]));
  const image = riffChunk("VP8L", bytes([0x2f, 0, 0, 0, 0x10, 0x07]));
  const original = webp(vp8x(0x10 | 0x08 | 0x04), image, riffChunk("EXIF", bytes("Exif\0\0", tiff([[ORIENTATION, 1], [GPS, 100]]))), riffChunk("XMP ", bytes("<x:xmpmeta/>")));
  const { bytes: out, removed } = stripMetadata(original);
  assert.deepEqual(removed.sort(), ["GPS location", "XMP", "camera data (EXIF)"]);
  const chunks = webpChunks(out);
  assert.deepEqual(chunks.map((c) => c.type), ["VP8X", "VP8L"]);
  assert.equal(chunks[0].data[0], 0x10, "only the alpha flag is left");
  assert.equal(new DataView(out.buffer, out.byteOffset).getUint32(4, true), out.length - 8, "RIFF size");

  // A rotated photo keeps a small EXIF chunk with just the rotation.
  const rotated = stripMetadata(webp(vp8x(0x08), image, riffChunk("EXIF", tiff([[MAKE, 7], [ORIENTATION, 3]])))).bytes;
  const rc = webpChunks(rotated);
  assert.deepEqual(rc.map((c) => c.type), ["VP8X", "VP8L", "EXIF"]);
  assert.equal(rc[0].data[0], 0x08);
  assert.deepEqual(readTiff(rc[2].data), { orientation: 3, hasGps: false, orientationAt: 18, entries: 1 });
});

test("lossy PNG: quality maps to 2–256 colors and transparency survives", () => {
  assert.equal(colorsForQuality(0.95), 256);
  assert.equal(colorsForQuality(0.1), 2);
  assert.equal(colorsForQuality(0), 2);
  let last = 0;
  for (let q = 0.1; q <= 0.95; q += 0.05) {
    const n = colorsForQuality(q);
    assert.ok(n >= last, `monotonic at ${q}`);
    last = n;
  }

  // A photo-like gradient with grain and a transparent band: thousands of colors.
  const w = 128;
  const h = 64;
  const rgba = new Uint8Array(w * h * 4);
  let seed = 7;
  const grain = () => ((seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 27);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      rgba.set([x * 2 + grain(), y * 3 + grain(), (x + y) + grain(), y < 8 ? 0 : 255], i);
    }
  const lossless = new Uint8Array(UPNG.encode([rgba.slice().buffer], w, h, 0));
  const lossy = encodePngColors(rgba, w, h, 64);
  assert.ok(lossy.length < lossless.length * 0.6, `${lossy.length} vs ${lossless.length}`);

  const decoded = UPNG.decode(lossy.slice().buffer);
  assert.equal(decoded.ctype, 3, "a palette PNG");
  assert.ok((decoded.tabs.PLTE?.length ?? 0) <= 64 * 3);
  const back = new Uint8Array(UPNG.toRGBA8(decoded)[0]);
  assert.equal(back[3], 0, "transparent pixel stays transparent");
  assert.equal(back[(20 * w + 5) * 4 + 3], 255, "opaque pixel stays opaque");
  // The input isn't changed.
  assert.equal(rgba[3], 0);
  assert.equal(rgba[(20 * w + 5) * 4 + 3], 255);
});

test("AVIF quality: the slider's range maps onto libavif's", () => {
  assert.equal(avifQuality(0.1), 10);
  assert.equal(avifQuality(0.95), 80);
  assert.equal(avifQuality(0.8), Math.round(10 + 0.7 * (70 / 0.85)));
});

test("batch helpers: download names, ZIP names, totals and the 50-file cap", () => {
  assert.equal(outputName("beach.PNG", false, "image/avif"), "beach-compressed.avif");
  assert.equal(outputName("beach.png", true, "image/png"), "beach.png");
  assert.equal(outputName("photo.final.jpeg", false, "image/webp"), "photo.final-compressed.webp");
  assert.deepEqual(uniqueNames(["a.jpg", "b.jpg", "A.jpg", "a.jpg", "a (2).jpg", "noext"]), ["a.jpg", "b.jpg", "A (2).jpg", "a (3).jpg", "a (2) (2).jpg", "noext"]);
  assert.deepEqual(totals([{ before: 1000, after: 250 }, { before: 3000, after: 750 }]), { before: 4000, after: 1000, percent: 75 });
  assert.deepEqual(totals([{ before: 100, after: 100 }]), { before: 100, after: 100, percent: 0 });
  assert.deepEqual(totals([]), { before: 0, after: 0, percent: 0 });

  const files = Array.from({ length: 60 }, (_, i) => i);
  assert.equal(MAX_FILES, 50);
  assert.deepEqual(capFiles(files, 0), { accepted: files.slice(0, 50), skipped: 10 });
  assert.deepEqual(capFiles(files.slice(0, 5), 48), { accepted: [0, 1], skipped: 3 });
  assert.deepEqual(capFiles(files.slice(0, 5), 50), { accepted: [], skipped: 5 });
  assert.deepEqual(capFiles(files.slice(0, 5), 10), { accepted: files.slice(0, 5), skipped: 0 });
});
