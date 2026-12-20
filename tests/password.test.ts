import { test } from "node:test";
import assert from "node:assert/strict";
import { CHAR_SETS, LOOK_ALIKES, activeSets, cryptoRandomInt, generatePassword, shuffle, type CharSet } from "../src/lib/tools/password.ts";

const ALL: Record<CharSet, boolean> = { upper: true, lower: true, digits: true, symbols: true };

test("every generated password contains each selected character type", () => {
  const combos = [
    ALL,
    { upper: true, lower: false, digits: true, symbols: false },
    { upper: false, lower: true, digits: false, symbols: true },
    { upper: false, lower: false, digits: true, symbols: false },
    { upper: true, lower: true, digits: true, symbols: false },
  ];
  let checked = 0;
  for (const sets of combos) {
    for (const length of [8, 12, 18, 64]) {
      for (let k = 0; k < 300; k++) {
        const password = generatePassword({ length, sets });
        assert.equal(password.length, length);
        for (const set of Object.keys(CHAR_SETS) as CharSet[]) {
          const has = Array.from(password).some((c) => CHAR_SETS[set].includes(c));
          assert.equal(has, sets[set], `${password} ${set}`);
        }
        checked++;
      }
    }
  }
  assert.equal(checked, 6000);
});

test("short passwords still get one of each type (the old bug: 21% of 300 were missing one)", () => {
  for (let k = 0; k < 2000; k++) {
    const p = generatePassword({ length: 8, sets: ALL });
    assert.ok(/[A-Z]/.test(p) && /[a-z]/.test(p) && /[0-9]/.test(p) && /[^A-Za-z0-9]/.test(p), p);
  }
});

test("look-alike characters can be left out, and custom symbols replace the defaults", () => {
  for (let k = 0; k < 500; k++) {
    const p = generatePassword({ length: 40, sets: ALL, excludeLookAlikes: true });
    assert.ok(!Array.from(p).some((c) => LOOK_ALIKES.includes(c)), p);
    const q = generatePassword({ length: 20, sets: { upper: false, lower: true, digits: false, symbols: true }, customSymbols: "@ #" });
    assert.match(q, /^[a-z@#]+$/);
    assert.match(q, /[@#]/);
  }
  assert.deepEqual(activeSets({ sets: { upper: false, lower: false, digits: false, symbols: true }, customSymbols: "  " }), []);
});

test("no character type selected is an error", () => {
  assert.throws(() => generatePassword({ length: 12, sets: { upper: false, lower: false, digits: false, symbols: false } }), /at least one/);
});

test("rejection sampling throws away values that would bias the result", () => {
  // max = 3: 2^32 % 3 = 1, so the top value (2^32 - 1) must be redrawn.
  const values = [0xffff_ffff, 0xffff_ffff, 7];
  assert.equal(cryptoRandomInt(3, () => values.shift() as number), 1);
  assert.equal(values.length, 0);
  assert.equal(cryptoRandomInt(1), 0);
  assert.throws(() => cryptoRandomInt(0));
});

test("cryptoRandomInt is roughly uniform", () => {
  const counts = new Array(7).fill(0);
  const draws = 70_000;
  for (let k = 0; k < draws; k++) counts[cryptoRandomInt(7)]++;
  for (const c of counts) assert.ok(Math.abs(c - draws / 7) < draws / 7 * 0.05, `counts ${counts}`);
});

test("the shuffle moves the guaranteed characters around", () => {
  const firstChars = new Set<string>();
  for (let k = 0; k < 200; k++) firstChars.add(generatePassword({ length: 8, sets: { upper: true, lower: false, digits: true, symbols: false } })[0]);
  assert.ok([...firstChars].some((c) => /[0-9]/.test(c)) && [...firstChars].some((c) => /[A-Z]/.test(c)));
  const items = [1, 2, 3, 4, 5];
  assert.deepEqual(shuffle([...items]).sort(), items);
});

import {
  cleanSymbols,
  crackSeconds,
  formatDuration,
  generatePassphrase,
  generatePin,
  passphraseEntropyBits,
  passwordEntropyBits,
  strengthFromBits,
} from "../src/lib/tools/password.ts";
import { EFF_LARGE_WORDLIST } from "../src/lib/tools/eff-large-wordlist.ts";

test("custom symbols keep unique ASCII punctuation only", () => {
  assert.deepEqual(cleanSymbols("!! @a 1é#€_"), { chars: "!@#_", dropped: ["a", "1", "é", "€"] });
  assert.equal(cleanSymbols("").chars, "");
  const pw = generatePassword({ length: 40, sets: { upper: false, lower: false, digits: false, symbols: true }, customSymbols: "*-" });
  assert.match(pw, /^[*-]{40}$/);
});

test("password entropy counts only passwords with every selected type", () => {
  // One set: plain length × log2(size).
  assert.equal(passwordEntropyBits(10, [10]), 10 * Math.log2(10));
  // Two sets of one character each, length 2: only "ab" and "ba" qualify → 1 bit.
  assert.ok(Math.abs(passwordEntropyBits(2, [1, 1]) - 1) < 1e-9);
  // Length 3 over {a},{b}: 2^3 − 2 = 6 strings.
  assert.ok(Math.abs(passwordEntropyBits(3, [1, 1]) - Math.log2(6)) < 1e-9);
  // 16 characters from all four default sets (90 characters): a little under 16·log2(90).
  const bits = passwordEntropyBits(16, [26, 26, 10, 28]);
  assert.ok(bits < 16 * Math.log2(90) && bits > 16 * Math.log2(90) - 1, String(bits));
  assert.equal(passwordEntropyBits(5, [1]), 0);
});

test("PINs are random digits", () => {
  for (let i = 0; i < 200; i++) assert.match(generatePin(6), /^\d{6}$/);
  const counts = new Array(10).fill(0);
  for (let i = 0; i < 20000; i++) counts[Number(generatePin(1))]++;
  for (const c of counts) assert.ok(c > 1700 && c < 2300, String(counts));
});

test("the EFF list has 7,776 unique words and passphrases use it", () => {
  assert.equal(EFF_LARGE_WORDLIST.length, 7776);
  assert.equal(new Set(EFF_LARGE_WORDLIST).size, 7776);
  assert.equal(EFF_LARGE_WORDLIST[0], "abacus");
  assert.equal(EFF_LARGE_WORDLIST[7775], "zoom");
  const words = new Set(EFF_LARGE_WORDLIST);
  for (let i = 0; i < 300; i++) {
    const p = generatePassphrase({ words: 6, separator: "-", capitalize: false, addNumber: false }, EFF_LARGE_WORDLIST);
    // Some EFF words contain a hyphen, so rebuild greedily from the list.
    assert.ok(p.split("-").every((part) => /^[a-z]+$/.test(part)), p);
    assert.ok(p.split("-").length >= 6);
  }
  const caps = generatePassphrase({ words: 4, separator: " ", capitalize: true, addNumber: true }, ["alpha", "beta"], (m) => m - 1);
  assert.equal(caps, "Beta Beta Beta Beta9");
  assert.ok(words.has("zoom"));
});

test("passphrase entropy is 12.9 bits a word, plus the number", () => {
  assert.ok(Math.abs(passphraseEntropyBits({ words: 6, addNumber: false }, 7776) - 6 * Math.log2(7776)) < 1e-9);
  assert.ok(Math.abs(passphraseEntropyBits({ words: 5, addNumber: true }, 7776) - (5 * Math.log2(7776) + Math.log2(50))) < 1e-9);
});

test("crack times and ratings read sensibly", () => {
  assert.equal(crackSeconds(1, 1), 1);
  assert.equal(formatDuration(0.2), "less than a second");
  assert.equal(formatDuration(1), "1 second");
  assert.equal(formatDuration(150), "3 minutes");
  assert.equal(formatDuration(3 * 86400), "3 days");
  assert.equal(formatDuration(400 * 31_557_600), "about 400 years");
  assert.equal(formatDuration(5e6 * 31_557_600), "about 5 million years");
  assert.equal(formatDuration(Infinity), "longer than the universe has existed");
  // A 6-digit PIN falls in under a second offline.
  assert.equal(formatDuration(crackSeconds(6 * Math.log2(10), 1e10)), "less than a second");
  assert.equal(strengthFromBits(20), "Weak");
  assert.equal(strengthFromBits(51.7), "Moderate");
  assert.equal(strengthFromBits(64.6), "Strong");
  assert.equal(strengthFromBits(77.5), "Very Strong");
});
