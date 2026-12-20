/**
 * Photo metadata, without touching the pixels.
 *
 * stripMetadata removes camera data (EXIF, including GPS location), XMP,
 * IPTC and comments from JPEG, PNG and WebP files byte for byte, so the
 * image itself is not re-encoded. A photo's rotation lives in EXIF, so a
 * minimal EXIF block holding only the Orientation tag is put back when the
 * photo needs it. Color profiles (ICC) are kept.
 *
 * copyJpegExif puts a photo's EXIF into a re-encoded JPEG, with Orientation
 * reset to 1 because the new pixels are already upright.
 */

export type ImageKind = "jpeg" | "png" | "webp" | "other";

export function sniff(b: Uint8Array): ImageKind {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "webp";
  return "other";
}

function ascii(b: Uint8Array, at: number, n: number): string {
  let s = "";
  for (let i = 0; i < n && at + i < b.length; i++) s += String.fromCharCode(b[at + i]);
  return s;
}

export interface ExifInfo {
  /** 1–8; 1 when there is none. */
  orientation: number;
  hasGps: boolean;
  /** Byte offset of the Orientation value inside the TIFF block, if present. */
  orientationAt: number | null;
  /** Number of tags in the first directory (1 with only Orientation: nothing to remove). */
  entries: number;
}

/** Reads Orientation and whether there's a GPS block from a TIFF structure (the body of EXIF). */
export function readTiff(t: Uint8Array): ExifInfo {
  const info: ExifInfo = { orientation: 1, hasGps: false, orientationAt: null, entries: 0 };
  if (t.length < 8) return info;
  const le = t[0] === 0x49 && t[1] === 0x49;
  if (!le && !(t[0] === 0x4d && t[1] === 0x4d)) return info;
  const dv = new DataView(t.buffer, t.byteOffset, t.byteLength);
  const u16 = (o: number) => dv.getUint16(o, le);
  const u32 = (o: number) => dv.getUint32(o, le);
  const ifd = u32(4);
  if (ifd + 2 > t.length) return info;
  const count = u16(ifd);
  info.entries = count;
  for (let i = 0; i < count; i++) {
    const e = ifd + 2 + i * 12;
    if (e + 12 > t.length) break;
    const tag = u16(e);
    if (tag === 0x0112) {
      info.orientation = u16(e + 8) || 1;
      info.orientationAt = e + 8;
    } else if (tag === 0x8825) info.hasGps = true;
  }
  return info;
}

interface Segment {
  marker: number;
  start: number;
  end: number;
}

/** JPEG segments before the image data (SOS), and where the image data starts. */
function jpegSegments(b: Uint8Array): { segments: Segment[]; dataStart: number } | null {
  if (sniff(b) !== "jpeg") return null;
  const segments: Segment[] = [];
  let i = 2;
  while (i + 4 <= b.length) {
    if (b[i] !== 0xff) return null;
    let marker = b[i + 1];
    // Fill bytes (FF FF …) before a marker.
    while (marker === 0xff && i + 2 < b.length) {
      i++;
      marker = b[i + 1];
    }
    if (marker === 0xda) return { segments, dataStart: i };
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const len = (b[i + 2] << 8) | b[i + 3];
    const end = i + 2 + len;
    if (len < 2 || end > b.length) return null;
    segments.push({ marker, start: i, end });
    i = end;
  }
  return null;
}

const EXIF_ID = [0x45, 0x78, 0x69, 0x66, 0, 0]; // "Exif\0\0"
const isExif = (b: Uint8Array, s: Segment) => s.marker === 0xe1 && EXIF_ID.every((v, k) => b[s.start + 4 + k] === v);
const isIcc = (b: Uint8Array, s: Segment) => s.marker === 0xe2 && ascii(b, s.start + 4, 12) === "ICC_PROFILE\0";

/** EXIF info of a JPEG, or null when it has none. */
export function jpegExif(b: Uint8Array): ExifInfo | null {
  const parsed = jpegSegments(b);
  const seg = parsed?.segments.find((s) => isExif(b, s));
  if (!seg) return null;
  return readTiff(b.subarray(seg.start + 10, seg.end));
}

/** A TIFF block (the body of EXIF) holding only an Orientation tag. */
function orientationTiff(orientation: number): number[] {
  return [0x4d, 0x4d, 0x00, 0x2a, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0];
}

/** An APP1 segment holding only an Orientation tag. */
function orientationSegment(orientation: number): Uint8Array {
  const payload = [...EXIF_ID, ...orientationTiff(orientation)];
  const len = payload.length + 2;
  return Uint8Array.from([0xff, 0xe1, len >> 8, len & 0xff, ...payload]);
}

/** Only an Orientation tag: nothing private in it. */
const onlyOrientation = (info: ExifInfo) => info.entries === 1 && info.orientationAt !== null;
const rotated = (o: number) => o >= 2 && o <= 8;

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export interface StripResult {
  bytes: Uint8Array;
  /** What was removed, for the page ("camera data (EXIF)", "GPS location", …). */
  removed: string[];
}

function stripJpeg(b: Uint8Array): StripResult {
  const parsed = jpegSegments(b);
  if (!parsed) return { bytes: b, removed: [] };
  const removed = new Set<string>();
  let orientation = 1;
  const keep: Uint8Array[] = [b.subarray(0, 2)];
  let afterApp0 = 1;
  for (const s of parsed.segments) {
    const m = s.marker;
    const drop =
      m === 0xfe || // comment
      m === 0xed || // APP13: Photoshop / IPTC
      m === 0xe1 || // APP1: EXIF or XMP
      (m >= 0xe3 && m <= 0xef && m !== 0xee) || // other APPn, except APP14 (Adobe color)
      (m === 0xe2 && !isIcc(b, s)); // APP2 that isn't an ICC profile
    if (drop) {
      if (isExif(b, s)) {
        const info = readTiff(b.subarray(s.start + 10, s.end));
        if (onlyOrientation(info)) {
          keep.push(b.subarray(s.start, s.end));
          continue;
        }
        orientation = info.orientation;
        removed.add("camera data (EXIF)");
        if (info.hasGps) removed.add("GPS location");
      } else if (m === 0xe1) removed.add("XMP");
      else if (m === 0xed) removed.add("IPTC");
      else if (m === 0xfe) removed.add("comments");
      else removed.add("other metadata");
      continue;
    }
    keep.push(b.subarray(s.start, s.end));
    if (m === 0xe0) afterApp0 = keep.length;
  }
  if (removed.size === 0) return { bytes: b, removed: [] };
  // Keep the photo upright: put back just the Orientation tag.
  if (rotated(orientation)) keep.splice(afterApp0, 0, orientationSegment(orientation));
  keep.push(b.subarray(parsed.dataStart));
  return { bytes: concat(keep), removed: [...removed] };
}

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(b: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, data.length);
  for (let k = 0; k < 4; k++) out[4 + k] = type.charCodeAt(k);
  out.set(data, 8);
  dv.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

function stripPng(b: Uint8Array): StripResult {
  const removed = new Set<string>();
  const keep: Uint8Array[] = [b.subarray(0, 8)];
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let changed = false;
  let i = 8;
  while (i + 12 <= b.length) {
    const len = dv.getUint32(i);
    const type = ascii(b, i + 4, 4);
    const end = i + 12 + len;
    if (end > b.length) return { bytes: b, removed: [] };
    let drop = false;
    if (type === "tEXt" || type === "zTXt" || type === "iTXt") {
      drop = true;
      removed.add("text notes");
    } else if (type === "tIME") drop = true;
    else if (type === "eXIf") {
      const info = readTiff(b.subarray(i + 8, i + 8 + len));
      if (!onlyOrientation(info)) {
        drop = true;
        removed.add("camera data (EXIF)");
        if (info.hasGps) removed.add("GPS location");
        // Browsers can rotate a PNG by its EXIF: keep just the rotation.
        if (rotated(info.orientation)) keep.push(pngChunk("eXIf", Uint8Array.from(orientationTiff(info.orientation))));
      }
    }
    if (drop) changed = true;
    else keep.push(b.subarray(i, end));
    i = end;
    if (type === "IEND") break;
  }
  if (!changed) return { bytes: b, removed: [] };
  return { bytes: concat(keep), removed: [...removed] };
}

function stripWebp(b: Uint8Array): StripResult {
  const removed = new Set<string>();
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const keep: Uint8Array[] = [];
  let vp8x: Uint8Array | null = null;
  let orientation = 1;
  let i = 12;
  while (i + 8 <= b.length) {
    const type = ascii(b, i, 4);
    const len = dv.getUint32(i + 4, true);
    const end = Math.min(b.length, i + 8 + len + (len & 1));
    const body = b.subarray(i + 8, i + 8 + len);
    // Some writers keep the "Exif\0\0" prefix.
    const info = type === "EXIF" ? readTiff(EXIF_ID.every((v, k) => body[k] === v) ? body.subarray(6) : body) : null;
    if (info && !onlyOrientation(info)) {
      removed.add("camera data (EXIF)");
      if (info.hasGps) removed.add("GPS location");
      orientation = info.orientation;
    } else if (type === "XMP ") removed.add("XMP");
    else {
      const chunk = b.slice(i, end);
      if (type === "VP8X") vp8x = chunk;
      keep.push(chunk);
    }
    i = end;
  }
  if (removed.size === 0) return { bytes: b, removed: [] };
  // Keep the photo upright: a small EXIF chunk with just the rotation, at
  // the end (where WebP keeps EXIF).
  const keepRotation = rotated(orientation);
  if (keepRotation) {
    const tiff = orientationTiff(orientation);
    const chunk = new Uint8Array(8 + tiff.length);
    chunk.set([0x45, 0x58, 0x49, 0x46]); // "EXIF"
    new DataView(chunk.buffer).setUint32(4, tiff.length, true);
    chunk.set(tiff, 8);
    keep.push(chunk);
  }
  // Clear the XMP (0x04) flag, and the EXIF (0x08) flag unless the rotation stays.
  if (vp8x) vp8x[8] &= keepRotation ? ~0x04 : ~0x0c;
  const body = concat(keep);
  const head = new Uint8Array(12);
  head.set(b.subarray(0, 12));
  new DataView(head.buffer).setUint32(4, body.length + 4, true);
  return { bytes: concat([head, body]), removed: [...removed] };
}

/** Removes metadata from a JPEG, PNG or WebP; anything else comes back unchanged. */
export function stripMetadata(b: Uint8Array): StripResult {
  switch (sniff(b)) {
    case "jpeg":
      return stripJpeg(b);
    case "png":
      return stripPng(b);
    case "webp":
      return stripWebp(b);
    default:
      return { bytes: b, removed: [] };
  }
}

/**
 * The source JPEG's EXIF placed in a re-encoded JPEG, with Orientation set
 * to 1 (the new pixels are already turned the right way).
 */
export function copyJpegExif(source: Uint8Array, target: Uint8Array): Uint8Array {
  const src = jpegSegments(source);
  const seg = src?.segments.find((s) => isExif(source, s));
  const dst = jpegSegments(target);
  if (!seg || !dst) return target;
  const app1 = source.slice(seg.start, seg.end);
  const info = readTiff(app1.subarray(10));
  if (info.orientationAt !== null) {
    const le = app1[10] === 0x49;
    new DataView(app1.buffer).setUint16(10 + info.orientationAt, 1, le);
  }
  const parts: Uint8Array[] = [target.subarray(0, 2)];
  let inserted = false;
  for (const s of dst.segments) {
    if (isExif(target, s)) continue;
    parts.push(target.subarray(s.start, s.end));
    if (!inserted && s.marker === 0xe0) {
      parts.push(app1);
      inserted = true;
    }
  }
  if (!inserted) parts.splice(1, 0, app1);
  parts.push(target.subarray(dst.dataStart));
  return concat(parts);
}
