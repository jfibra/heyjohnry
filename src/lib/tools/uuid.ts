/**
 * UUID generator and checker, following RFC 9562: random version 4,
 * time-ordered version 7, name-based version 5, and reading any UUID's
 * version, variant and embedded time.
 */
import { sha1 } from "./sha1.ts";

export type RandomFill = (bytes: Uint8Array) => Uint8Array;
const cryptoFill: RandomFill = (bytes) => crypto.getRandomValues(bytes);

export const MAX_COUNT = 1000;
export const NIL_UUID = "00000000-0000-0000-0000-000000000000";
export const MAX_UUID = "ffffffff-ffff-ffff-ffff-ffffffffffff";

/** The namespaces RFC 9562 defines for version 3 and 5 UUIDs. */
export const NAMESPACES = {
  DNS: "6ba7b810-9dad-11d1-80b4-00c04fd430c8",
  URL: "6ba7b811-9dad-11d1-80b4-00c04fd430c8",
  OID: "6ba7b812-9dad-11d1-80b4-00c04fd430c8",
  X500: "6ba7b814-9dad-11d1-80b4-00c04fd430c8",
} as const;

const toHex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
const hyphenate = (hex: string) => `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;

function stamp(bytes: Uint8Array, version: number): string {
  bytes[6] = (bytes[6] & 0x0f) | (version << 4);
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx: RFC 9562
  return hyphenate(toHex(bytes.subarray(0, 16)));
}

/** A random version 4 UUID: 122 random bits. */
export function uuidV4(fill: RandomFill = cryptoFill): string {
  return stamp(fill(new Uint8Array(16)), 4);
}

/** Adds one to the 74 random bits of a version 7 UUID; false when they're all used up. */
function bump(bytes: Uint8Array): boolean {
  for (let i = 15; i >= 6; i--) {
    const mask = i === 6 ? 0x0f : i === 8 ? 0x3f : 0xff;
    const v = (bytes[i] & mask) + 1;
    if (v <= mask) {
      bytes[i] = (bytes[i] & ~mask) | v;
      return true;
    }
    bytes[i] &= ~mask;
  }
  return false;
}

/**
 * A version 7 generator: 48 bits of Unix time in milliseconds, then 74
 * random bits. Several made in the same millisecond add one to the previous
 * random bits (RFC 9562, section 6.2), so a batch sorts in the order it was made.
 */
export function createV7(fill: RandomFill = cryptoFill, clock: () => number = () => Date.now()): () => string {
  let lastMs = -1;
  let last: Uint8Array | null = null;
  return () => {
    let ms = clock();
    let bytes: Uint8Array = new Uint8Array(16);
    if (last && ms <= lastMs) {
      bytes.set(last);
      if (bump(bytes)) ms = lastMs;
      else {
        ms = lastMs + 1;
        bytes = fill(new Uint8Array(16));
      }
    } else {
      bytes = fill(bytes);
    }
    for (let i = 0; i < 6; i++) bytes[i] = Math.floor(ms / 2 ** (8 * (5 - i))) & 0xff;
    const id = stamp(bytes, 7);
    lastMs = ms;
    last = bytes.slice();
    return id;
  };
}

/** The 16 bytes of a UUID in standard form. */
function uuidBytes(uuid: string): Uint8Array {
  const hex = uuid.replace(/-/g, "");
  return Uint8Array.from({ length: 16 }, (_, i) => parseInt(hex.slice(i * 2, i * 2 + 2), 16));
}

/** A name-based version 5 UUID: the same namespace and name always give the same UUID. */
export function uuidV5(namespace: string, name: string): string {
  const ns = uuidBytes(namespace);
  const nameBytes = new TextEncoder().encode(name);
  const data = new Uint8Array(16 + nameBytes.length);
  data.set(ns);
  data.set(nameBytes, 16);
  return stamp(sha1(data), 5);
}

export interface UuidFormat {
  upper: boolean;
  hyphens: boolean;
  braces: boolean;
}

/** Writes a standard lowercase UUID in another common form (a Microsoft GUID is uppercase in braces). */
export function formatUuid(uuid: string, f: UuidFormat): string {
  let s = f.hyphens ? uuid : uuid.replace(/-/g, "");
  if (f.upper) s = s.toUpperCase();
  return f.braces ? `{${s}}` : s;
}

export const VERSIONS: Record<number, string> = {
  1: "Version 1: time-based, with the time in 100-nanosecond steps since 1582 and a node ID that is often a network card's MAC address.",
  2: "Version 2: DCE Security, a rare time-based form that embeds a local user or group ID.",
  3: "Version 3: name-based, an MD5 hash of a namespace and a name.",
  4: "Version 4: random. 122 of its 128 bits are random.",
  5: "Version 5: name-based, a SHA-1 hash of a namespace and a name.",
  6: "Version 6: time-based like version 1, with the time bits reordered so the UUIDs sort by time.",
  7: "Version 7: time-ordered. It starts with the Unix time in milliseconds, then random bits.",
  8: "Version 8: custom. The layout is up to the system that made it.",
};

export type Inspected =
  | {
      ok: true;
      uuid: string;
      kind: "nil" | "max" | "standard" | "other";
      version: number | null;
      versionText: string;
      variantText: string;
      /** The time inside a version 1, 6 or 7 UUID, in Unix milliseconds. */
      time: number | null;
    }
  | { ok: false; error: string };

/** Gregorian reform (15 October 1582) to the Unix epoch, in milliseconds. */
const GREGORIAN_OFFSET_MS = 12219292800000;

/** Reads any UUID or GUID: with or without hyphens, braces, quotes or urn:uuid:. */
export function inspectUuid(input: string): Inspected {
  const cleaned = input
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/^urn:uuid:/i, "")
    .replace(/^\{|\}$/g, "");
  if (!cleaned) return { ok: false, error: "Paste a UUID to check it." };
  const hyphenated = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleaned);
  const bare = /^[0-9a-f]{32}$/i.test(cleaned);
  if (!hyphenated && !bare) {
    const hexOnly = cleaned.replace(/-/g, "");
    if (/[^0-9a-f-]/i.test(cleaned)) return { ok: false, error: "Not a UUID: it has characters other than 0–9, a–f and hyphens." };
    return { ok: false, error: `Not a UUID: it has ${hexOnly.length} hex digits, and a UUID has 32 (in groups of 8-4-4-4-12).` };
  }
  const hex = cleaned.replace(/-/g, "").toLowerCase();
  const uuid = hyphenate(hex);
  if (uuid === NIL_UUID) return { ok: true, uuid, kind: "nil", version: null, versionText: "The nil UUID: all zeros, used to mean “no UUID”.", variantText: "None (nil)", time: null };
  if (uuid === MAX_UUID) return { ok: true, uuid, kind: "max", version: null, versionText: "The max UUID: all ones, sometimes used as an upper bound.", variantText: "None (max)", time: null };

  const variantNibble = parseInt(hex[16], 16);
  const standard = variantNibble >= 8 && variantNibble <= 0xb;
  const variantText =
    variantNibble < 8
      ? "NCS backward compatibility (reserved)"
      : standard
        ? "RFC 9562, the standard UUID layout"
        : variantNibble <= 0xd
          ? "Microsoft backward compatibility (reserved, old GUIDs)"
          : "Reserved for the future";
  if (!standard) return { ok: true, uuid, kind: "other", version: null, versionText: "Not a standard UUID, so it has no version number.", variantText, time: null };

  const version = parseInt(hex[12], 16);
  let time: number | null = null;
  if (version === 7) time = parseInt(hex.slice(0, 12), 16);
  if (version === 1 || version === 6) {
    const ticks =
      version === 1
        ? BigInt(`0x${hex.slice(13, 16)}${hex.slice(8, 12)}${hex.slice(0, 8)}`)
        : BigInt(`0x${hex.slice(0, 12)}${hex.slice(13, 16)}`);
    time = Number(ticks / BigInt(10000)) - GREGORIAN_OFFSET_MS;
  }
  const versionText = VERSIONS[version] ?? `Version ${version}: not defined by RFC 9562.`;
  return { ok: true, uuid, kind: "standard", version, versionText, variantText, time };
}
