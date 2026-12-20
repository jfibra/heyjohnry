/**
 * Password generation with Web Crypto: every selected character type is
 * guaranteed, picks use rejection sampling (no modulo bias) and the result
 * is shuffled with a crypto-secure Fisher-Yates shuffle.
 */

export type CharSet = "upper" | "lower" | "digits" | "symbols";

export const CHAR_SETS: Record<CharSet, string> = {
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  lower: "abcdefghijklmnopqrstuvwxyz",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.<>/?~|",
};

/** Characters that are easy to confuse in many fonts. */
export const LOOK_ALIKES = "Il1|O0o";

/** Returns a uniformly random integer in [0, max). Overridable in tests. */
export type RandomInt = (max: number) => number;

const UINT32 = 0x1_0000_0000;

/**
 * Uniform integer in [0, max) from 32-bit random values. Values at or above
 * the largest multiple of max are thrown away and drawn again, so every
 * result is equally likely (plain `% max` favours the low numbers).
 */
export function cryptoRandomInt(max: number, next: () => number = randomUint32): number {
  if (!Number.isInteger(max) || max < 1 || max > UINT32) throw new RangeError("max must be an integer from 1 to 2^32");
  const limit = UINT32 - (UINT32 % max);
  for (;;) {
    const value = next();
    if (value < limit) return value % max;
  }
}

let pool = new Uint32Array(0);
let poolIndex = 0;

function randomUint32(): number {
  if (poolIndex >= pool.length) {
    pool = new Uint32Array(256);
    globalThis.crypto.getRandomValues(pool);
    poolIndex = 0;
  }
  return pool[poolIndex++];
}

/** In-place Fisher-Yates shuffle. */
export function shuffle<T>(items: T[], randomInt: RandomInt = (m) => cryptoRandomInt(m)): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export interface PasswordOptions {
  length: number;
  sets: Record<CharSet, boolean>;
  excludeLookAlikes?: boolean;
  /** Replaces the default symbols when given (duplicates and spaces are ignored). */
  customSymbols?: string;
}

/** The characters of each selected set after exclusions; sets left empty are dropped. */
export function activeSets(options: Omit<PasswordOptions, "length">): string[] {
  const out: string[] = [];
  for (const set of Object.keys(CHAR_SETS) as CharSet[]) {
    if (!options.sets[set]) continue;
    let chars = set === "symbols" && options.customSymbols !== undefined ? options.customSymbols : CHAR_SETS[set];
    chars = Array.from(new Set(Array.from(chars.replace(/\s/g, "")))).join("");
    if (options.excludeLookAlikes) chars = Array.from(chars).filter((c) => !LOOK_ALIKES.includes(c)).join("");
    if (chars) out.push(chars);
  }
  return out;
}

/**
 * A password with at least one character from every selected set: one pick
 * from each set, the rest from all of them together, then a shuffle so the
 * guaranteed characters aren't always first.
 */
export function generatePassword(options: PasswordOptions, randomInt: RandomInt = (m) => cryptoRandomInt(m)): string {
  const sets = activeSets(options);
  if (sets.length === 0) throw new Error("Pick at least one character type.");
  const length = Math.max(Math.floor(options.length), sets.length);
  const all = Array.from(new Set(Array.from(sets.join(""))));
  const chars = sets.map((set) => {
    const list = Array.from(set);
    return list[randomInt(list.length)];
  });
  while (chars.length < length) chars.push(all[randomInt(all.length)]);
  return shuffle(chars, randomInt).join("");
}

/** Entropy in bits of a password drawn from `poolSize` characters (the per-set guarantee changes it by under a bit). */
export function passwordEntropy(length: number, poolSize: number): number {
  return poolSize > 1 ? length * Math.log2(poolSize) : 0;
}
