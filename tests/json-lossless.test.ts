import { test } from "node:test";
import assert from "node:assert/strict";
import { JsonSyntaxError, analyzeJson, isLossyNumber, lineAt, parseJson, printJson, toPlain } from "../src/lib/tools/json/lossless.ts";

const format = (text: string, indent = 2) => printJson(parseJson(text).node, { indent });
const minify = (text: string) => printJson(parseJson(text).node);

function syntaxError(text: string): JsonSyntaxError {
  try {
    parseJson(text);
  } catch (err) {
    assert.ok(err instanceof JsonSyntaxError, `expected a JsonSyntaxError, got ${err}`);
    return err;
  }
  assert.fail(`expected ${JSON.stringify(text)} to be rejected`);
}

test("big integers and long decimals survive formatting and minifying exactly", () => {
  const input = '{"id":12345678901234567890,"price":0.1000000000000000055511151231257827,"huge":1e400,"neg":-9007199254740993,"tiny":1.0000000000000001}';
  const pretty = format(input);
  assert.match(pretty, /"id": 12345678901234567890,/);
  assert.match(pretty, /"price": 0\.1000000000000000055511151231257827,/);
  assert.match(pretty, /"huge": 1e400,/);
  assert.match(pretty, /"neg": -9007199254740993,/);
  assert.equal(minify(pretty), input);
  // JSON.parse would have changed every one of them.
  assert.notEqual(JSON.stringify(JSON.parse(input)), input);
});

test("ordinary JSON prints exactly like JSON.stringify", () => {
  const docs = [
    { a: 1, b: [true, false, null], c: { d: "e", f: [] }, g: {} },
    [],
    {},
    "a string with \"quotes\", \\ backslashes, \n newlines, \t tabs and \u0001 control",
    42,
    -0.5,
    1e21,
    null,
    { unicode: "héllo wörld ✓ 日本語 🎉", escaped: "\u2028\u2029", lone: "\ud800" },
    [[[[[]]]], { "": "empty key" }, [1, [2, [3, [4]]]]],
    { nested: { deeper: { deepest: [1.5, -2.25, 3e-7, 0] } } },
  ];
  for (const doc of docs) {
    const text = JSON.stringify(doc);
    for (const indent of [0, 2, 4]) {
      assert.equal(printJson(parseJson(text).node, { indent }), JSON.stringify(doc, null, indent || undefined), `${text} at indent ${indent}`);
    }
    assert.equal(printJson(parseJson(text).node, { indent: "\t" }), JSON.stringify(doc, null, "\t"));
  }
});

test("escapes in the input are decoded, and whitespace and a BOM are ignored", () => {
  assert.equal(minify('\ufeff  { "a" : "\\u00e9\\/\\"" ,\r\n "b" : [ 1 , 2 ] }  \n'), '{"a":"é/\\"","b":[1,2]}');
});

test("errors give the line and column of the problem", () => {
  const cases: [string, number, number, RegExp][] = [
    ['{\n  "a": 1,\n  "b": 2,\n}', 3, 9, /Trailing comma/],
    ['{\n  "a": 1\n  "b": 2\n}', 3, 3, /expected ',' or '}'/],
    ['[1, 2\n', 2, 1, /']' is missing/],
    ['{"a": "never closed}', 1, 7, /never closed/],
    ["{'a': 1}", 1, 2, /double quotes/],
    ['{"a": 1} // note', 1, 10, /Comments/],
    ['{"a": 012}', 1, 7, /leading zeros/],
    ['{"a": 1} {"b": 2}', 1, 10, /after the end of the JSON/],
    ["", 1, 1, /ends too early/],
    ['{"a": "line\nbreak"}', 1, 12, /line break/],
    ['{a: 1}', 1, 2, /Property names need double quotes/],
    ['{"a" 1}', 1, 6, /expected ':'/],
    ['[True]', 1, 2, /use true/],
    ['{"a": 1.}', 1, 7, /valid JSON number/],
    ['"\\x41"', 1, 2, /valid escape/],
  ];
  for (const [text, line, column, message] of cases) {
    const err = syntaxError(text);
    assert.match(err.message, message, text);
    assert.deepEqual([err.line, err.column], [line, column], `${JSON.stringify(text)}: ${err.message}`);
  }
});

test("lineAt returns the line with the error", () => {
  const text = 'line one\r\nline two\nline three';
  assert.deepEqual(lineAt(text, 2), { text: "line two", start: 10 });
  assert.equal(lineAt(text, 3).text, "line three");
});

test("Auto-fix (lenient mode) repairs comments, trailing commas, single quotes and unquoted keys", () => {
  const input = `{
    // the user
    name: 'Ada',
    'tags': ['a', "b",],
    /* numbers */ n: .5, m: +1, hex: 0x1F, x: NaN,
    "id": 12345678901234567890,
  }`;
  const { node, fixes } = parseJson(input, { lenient: true });
  assert.equal(printJson(node), '{"name":"Ada","tags":["a","b"],"n":0.5,"m":1,"hex":31,"x":null,"id":12345678901234567890}');
  assert.deepEqual(fixes, [
    "Removed 2 comments",
    "Removed 2 trailing commas",
    "Converted 3 single-quoted strings to double quotes",
    "Quoted 5 property names",
    "Rewrote 4 numbers that JSON doesn't allow",
  ]);
  assert.deepEqual(parseJson('{"a": 1}', { lenient: true }).fixes, []);
  assert.equal(printJson(parseJson('[1\n2\n3]', { lenient: true }).node), "[1,2,3]");
});

test("sort keys orders every object A to Z and keeps arrays in order", () => {
  const { node } = parseJson('{"b":1,"a":{"z":[3,1,2],"y":null},"c":true}');
  assert.equal(printJson(node, { sortKeys: true }), '{"a":{"y":null,"z":[3,1,2]},"b":1,"c":true}');
});

test("isLossyNumber flags exactly the numbers JSON.parse would change", () => {
  for (const raw of ["12345678901234567890", "9007199254740993", "1e400", "-1e400", "1.0000000000000001", "0.1000000000000000055511151231257827"]) {
    assert.equal(isLossyNumber(raw), true, raw);
  }
  for (const raw of ["0", "-0", "1", "1.5", "1.50", "15e-1", "9007199254740991", "1e21", "1E+21", "0.001", "3e-7", "123.456", "-2.25", "100"]) {
    assert.equal(isLossyNumber(raw), false, raw);
  }
});

test("analyzeJson counts lossy numbers, keys, depth and duplicate keys", () => {
  const stats = analyzeJson(parseJson('{"a":1,"a":2,"b":[{"c":12345678901234567890}],"d":[[1e400]]}').node);
  assert.deepEqual(stats, { lossyNumbers: ["12345678901234567890", "1e400"], lossyCount: 2, keys: 5, depth: 3, duplicateKeys: 1 });
  assert.equal(analyzeJson(parseJson("1").node).depth, 0);
});

test("100,000 levels of nesting parse and print without overflowing the stack", () => {
  const depth = 100_000;
  const text = "[".repeat(depth) + "1" + "]".repeat(depth);
  const { node } = parseJson(text);
  assert.equal(printJson(node), text);
  assert.equal(analyzeJson(node).depth, depth);
});

test("toPlain matches JSON.parse, including a __proto__ key", () => {
  const text = '{"__proto__":{"polluted":true},"a":[1,"x",null,false],"a2":{}}';
  const plain = toPlain(parseJson(text).node) as Record<string, unknown>;
  assert.deepEqual(plain, JSON.parse(text));
  assert.equal(Object.getPrototypeOf(plain), Object.prototype);
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
});
