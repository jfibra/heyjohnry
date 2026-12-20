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

// ---------------------------------------------------------------- custom symbols

/** Printable ASCII punctuation: the only characters accepted as custom symbols. */
const SYMBOL_RE = /[!-/:-@[-`{-~]/;

/** Keeps unique ASCII punctuation from what was typed; returns what was dropped. */
export function cleanSymbols(input: string): { chars: string; dropped: string[] } {
  const kept: string[] = [];
  const dropped: string[] = [];
  for (const c of Array.from(input)) {
    if (/\s/.test(c)) continue;
    if (SYMBOL_RE.test(c) && c.length === 1) {
      if (!kept.includes(c)) kept.push(c);
    } else if (!dropped.includes(c)) dropped.push(c);
  }
  return { chars: kept.join(""), dropped };
}

// ---------------------------------------------------------------- entropy

/**
 * Bits of entropy of a password of `length` characters drawn from disjoint
 * sets of the given sizes, counting only passwords that contain at least one
 * character of every set (inclusion–exclusion):
 *   log2( Σ over subsets S of (-1)^|S| · (n − |S's characters|)^length )
 */
export function passwordEntropyBits(length: number, setSizes: number[]): number {
  const sizes = setSizes.filter((s) => s > 0);
  const n = sizes.reduce((a, b) => a + b, 0);
  if (n < 2 || length < 1) return 0;
  let ratio = 0;
  for (let mask = 0; mask < 1 << sizes.length; mask++) {
    let removed = 0;
    let bits = 0;
    for (let i = 0; i < sizes.length; i++) if (mask & (1 << i)) {
      removed += sizes[i];
      bits++;
    }
    ratio += (bits % 2 ? -1 : 1) * Math.pow((n - removed) / n, length);
  }
  return length * Math.log2(n) + (ratio > 0 ? Math.log2(ratio) : -Infinity);
}

// ---------------------------------------------------------------- PIN and passphrase

/** A PIN of random digits. */
export function generatePin(length: number, randomInt: RandomInt = (m) => cryptoRandomInt(m)): string {
  let out = "";
  for (let i = 0; i < Math.max(1, Math.floor(length)); i++) out += String(randomInt(10));
  return out;
}

export interface PassphraseOptions {
  words: number;
  separator: string;
  capitalize: boolean;
  /** Appends one random digit to one randomly chosen word. */
  addNumber: boolean;
}

export function generatePassphrase(options: PassphraseOptions, wordlist: readonly string[], randomInt: RandomInt = (m) => cryptoRandomInt(m)): string {
  if (wordlist.length < 2) throw new Error("The word list is empty.");
  const words = Array.from({ length: Math.max(1, Math.floor(options.words)) }, () => {
    const word = wordlist[randomInt(wordlist.length)];
    return options.capitalize ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  });
  if (options.addNumber) {
    const at = randomInt(words.length);
    words[at] += String(randomInt(10));
  }
  return words.join(options.separator);
}

export function passphraseEntropyBits(options: Pick<PassphraseOptions, "words" | "addNumber">, listSize: number): number {
  const words = Math.max(1, Math.floor(options.words));
  return words * Math.log2(listSize) + (options.addNumber ? Math.log2(10 * words) : 0);
}

// ---------------------------------------------------------------- what the numbers mean

/** Attack speeds used for the estimates (the same ones zxcvbn uses). */
export const ATTACKS = [
  { id: "fast", label: "Fast offline attack", detail: "10 billion guesses a second, against a leaked database with a fast hash", perSecond: 1e10 },
  { id: "slow", label: "Slow hash such as bcrypt", detail: "10,000 guesses a second", perSecond: 1e4 },
  { id: "online", label: "Online, rate-limited", detail: "100 guesses an hour, as on a site that slows down repeated tries", perSecond: 100 / 3600 },
] as const;

/** Average seconds to find a secret of `bits` entropy: half the possibilities, at `perSecond` guesses. */
export function crackSeconds(bits: number, perSecond: number): number {
  return Math.pow(2, bits - 1) / perSecond;
}

const UNITS: [number, string][] = [
  [60, "second"],
  [60, "minute"],
  [24, "hour"],
  [30.4375, "day"],
  [12, "month"],
];

/** "less than a second", "3 minutes", "about 400 years", "millions of years"… */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds > 1.38e10 * 31_557_600) return "longer than the universe has existed";
  if (seconds < 1) return "less than a second";
  let value = seconds;
  for (const [size, unit] of UNITS) {
    if (Math.round(value) < size) {
      const n = Math.round(value);
      return `${n} ${unit}${n === 1 ? "" : "s"}`;
    }
    value /= size;
  }
  const years = value;
  if (years < 1.5) return "about a year";
  if (years < 1000) return `about ${Math.round(years)} years`;
  if (years < 1e6) return `about ${Math.round(years / 1000)} thousand years`;
  if (years < 1e9) return `about ${Math.round(years / 1e6)} million years`;
  return `about ${Math.round(years / 1e9)} billion years`;
}

export type StrengthLabel = "Weak" | "Moderate" | "Strong" | "Very Strong";

/** A rating from entropy: under 45 bits Weak, 45–59 Moderate, 60–74 Strong, 75 or more Very Strong. */
export function strengthFromBits(bits: number): StrengthLabel {
  if (bits >= 75) return "Very Strong";
  if (bits >= 60) return "Strong";
  if (bits >= 45) return "Moderate";
  return "Weak";
}
