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
