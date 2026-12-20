import { test } from "node:test";
import assert from "node:assert/strict";
import { parseJson, printJson, toJsonNumber, isJsonNumber } from "../src/lib/tools/json/lossless.ts";
import { toYaml, fromYaml } from "../src/lib/tools/json/yaml.ts";
import { toCsv, fromCsv, parseCsvRows, detectDelimiter } from "../src/lib/tools/json/csv.ts";
import { childrenAt, memberPath, nodeAt, pointerToPath, searchTree } from "../src/lib/tools/json/path.ts";
import { sortEntries } from "../src/lib/tools/json/lossless.ts";
import { createState, handleJob, draftOf, type RunRequest } from "../src/lib/tools/json/jobs.ts";

const node = (text: string) => parseJson(text).node;
const min = (text: string) => printJson(node(text));

test("JSON number helpers keep valid JSON and rewrite the rest", () => {
  assert.equal(isJsonNumber("12345678901234567890"), true);
  assert.equal(isJsonNumber("007"), false);
  assert.equal(isJsonNumber("+1"), false);
  assert.equal(toJsonNumber("1.50"), "1.50");
  assert.equal(toJsonNumber("+3"), "3");
  assert.equal(toJsonNumber(".5"), "0.5");
  assert.equal(toJsonNumber("0x1F"), "31");
  assert.equal(toJsonNumber(".inf"), null);
  assert.equal(toJsonNumber("0xZZ"), null);
});

test("toYaml quotes anything a YAML reader could misread, and keeps numbers exact", async () => {
  const source =
    '{"id":12345678901234567890,"price":1.50,"flags":["yes","no","on","true","null","~",""],"date":"2024-01-01","num":"007","note":"a: b # c","multi":"line1\\nline2","name":"Plain words ok","empty":{},"list":[],"nested":[{"a":1,"b":[1,[2,3]]},[[]]],"y":true}';
  const yaml = toYaml(node(source));
  assert.match(yaml, /^id: 12345678901234567890$/m);
  assert.match(yaml, /^price: 1\.50$/m);
  assert.match(yaml, /^ {2}- "yes"$/m);
  assert.match(yaml, /^ {2}- ""$/m);
  assert.match(yaml, /^date: "2024-01-01"$/m);
  assert.match(yaml, /^num: "007"$/m);
  assert.match(yaml, /^name: Plain words ok$/m);
  assert.match(yaml, /^"y": true$/m);
  assert.match(yaml, /^ {2}- a: 1$/m);
  // Reading it back gives exactly the same data, numbers included.
  const back = await fromYaml(yaml);
  assert.equal(printJson(back.node), min(source));
});

test("toYaml handles scalars at the top and deep lists", () => {
  assert.equal(toYaml(node("42")), "42\n");
  assert.equal(toYaml(node('"yes"')), '"yes"\n');
  assert.equal(toYaml(node("[[[1]]]")), "- - - 1\n");
  assert.equal(toYaml(node('{"a":{"b":{"c":[1,2]}}}')), "a:\n  b:\n    c:\n      - 1\n      - 2\n");
});

test("fromYaml keeps big and precise numbers, expands aliases and merge keys, and reports errors with a line", async () => {
  const yaml = [
    "base: &base",
    "  host: example.com",
    "  port: 8080",
    "prod:",
    "  <<: *base",
    "  port: 443",
    "id: 12345678901234567890",
    "price: 1.50",
    "hex: 0x1F",
    "plus: +3",
    "half: .5",
    "inf: .inf",
    "word: yes",
    "zip: '007'",
    "tags: [a, b]",
    "copy: *base",
    "1: numeric key",
  ].join("\n");
  const { node: n, notes } = await fromYaml(yaml);
  assert.equal(
    printJson(n),
    '{"base":{"host":"example.com","port":8080},"prod":{"host":"example.com","port":443},"id":12345678901234567890,"price":1.50,"hex":31,"plus":3,"half":0.5,"inf":null,"word":"yes","zip":"007","tags":["a","b"],"copy":{"host":"example.com","port":8080},"1":"numeric key"}',
  );
  assert.ok(notes.some((n) => n.includes("Expanded 2 aliases")));
  assert.ok(notes.some((n) => n.includes("merge key")));
  assert.ok(notes.some((n) => n.includes("became null")));

  const multi = await fromYaml("a: 1\n---\nb: 2\n");
  assert.equal(printJson(multi.node), '[{"a":1},{"b":2}]');

  await assert.rejects(fromYaml("name: test\n\tbad: tab\n"), (err: { line: number; column: number; message: string }) => err.line === 2 && err.column === 1 && /Tabs/.test(err.message));
  // An alias bomb stops instead of eating memory.
  const bomb = ["a: &a [x, x, x, x, x, x, x, x, x, x]"];
  for (let i = 0; i < 8; i++) bomb.push(`${String.fromCharCode(98 + i)}: &${String.fromCharCode(98 + i)} [${Array(10).fill(`*${String.fromCharCode(97 + i)}`).join(", ")}]`);
  await assert.rejects(fromYaml(bomb.join("\n")), /alias|Too many/i);
});

test("toCsv flattens objects, keeps numbers exact and guards formulas", () => {
  const data = '[{"id":12345678901234567890,"name":"Ann, B.","address":{"city":"Cebu","zip":"6000"},"tags":["a","b"],"note":"=SUM(A1)","n":null,"ok":true},{"id":2,"name":"He said \\"hi\\"","extra":-5}]';
  const { text, notes } = toCsv(node(data), { excelSafe: true });
  const lines = text.split("\r\n");
  assert.equal(lines[0], "id,name,address.city,address.zip,tags,note,n,ok,extra");
  assert.equal(lines[1], '12345678901234567890,"Ann, B.",Cebu,6000,"[""a"",""b""]",\'=SUM(A1),,true,');
  assert.equal(lines[2], '2,"He said ""hi""",,,,,,,-5');
  assert.ok(notes.some((n) => n.includes("formulas")));
  // Off: the text is left as it is.
  assert.match(toCsv(node(data), { excelSafe: false }).text, /,=SUM\(A1\),/);
  // {"data": [...]} uses the list.
  const wrapped = toCsv(node('{"meta":{"page":1},"data":[{"a":1},{"a":2}]}'));
  assert.equal(wrapped.text, "a\r\n1\r\n2\r\n");
  assert.ok(wrapped.notes[0].includes('"data" list'));
  assert.equal(toCsv(node("[[1,2],[3,4]]")).text, "1,2\r\n3,4\r\n");
  assert.equal(toCsv(node("[1,2]")).text, "value\r\n1\r\n2\r\n");
});

test("CSV reading handles quotes, line breaks in cells, separators and a BOM", () => {
  assert.deepEqual(parseCsvRows('\uFEFFa,b\r\n"x, y","line1\nline2"\r\n\r\n"say ""hi""",\n', ","), [
    ["a", "b"],
    ["x, y", "line1\nline2"],
    ['say "hi"', ""],
  ]);
  assert.equal(detectDelimiter("a;b;c\n1;2;3"), ";");
  assert.equal(detectDelimiter("a\tb\n1\t2"), "\t");
  assert.equal(detectDelimiter('"a,b";c'), ";");
  assert.throws(() => parseCsvRows('a,b\n"open,1\n', ","), (err: { line: number }) => err.line === 2);
});

test("fromCsv reads types and dotted columns back into the same JSON", () => {
  // Text that looks like a JSON number (like "6000") would come back as a number; "007" isn't one.
  const data = '[{"id":12345678901234567890,"name":"Ann","address":{"city":"Cebu","zip":6000},"tags":["a","b"],"ok":true,"code":"007"}]';
  const csv = toCsv(node(data)).text;
  const back = fromCsv(csv);
  assert.equal(printJson(back.node), min(data));
  // Without type detection everything stays text.
  assert.equal(printJson(fromCsv("a,b\n1,true\n", { detectTypes: false }).node), '[{"a":"1","b":"true"}]');
  // Repeated and blank headers, short rows, semicolons.
  const odd = fromCsv("a;a;\n1;2;3\n4\n");
  assert.equal(printJson(odd.node), '[{"a":1,"a_2":2,"column_3":3},{"a":4,"a_2":"","column_3":""}]');
  assert.ok(odd.notes.some((n) => n.includes("semicolons")));
  assert.ok(odd.notes.some((n) => n.includes("different number of cells")));
  // A column that is both a value and a parent stays flat.
  assert.equal(printJson(fromCsv("a,a.b\n1,2\n").node), '[{"a":1,"a.b":2}]');
});

test("JSONPath uses dot names when it can and escapes the rest", () => {
  assert.equal(memberPath("$", "store"), "$.store");
  assert.equal(memberPath("$", "first name"), "$['first name']");
  assert.equal(memberPath("$", "it's"), "$['it\\'s']");
  assert.equal(memberPath("$", "$id"), "$['$id']");
  assert.equal(memberPath("$", "a\nb"), "$['a\\nb']");
  const data = { tags: ["a", 3], "a/b": { "c~d": 1 }, "x#y": 0, "1": 1 };
  assert.equal(pointerToPath("#", data), "$");
  assert.equal(pointerToPath("#/tags/1", data), "$.tags[1]");
  assert.equal(pointerToPath("#/a~1b/c~0d", data), "$['a/b']['c~d']");
  assert.equal(pointerToPath("#/x%23y", data), "$['x#y']");
  assert.equal(pointerToPath("#/1", data), "$['1']");
});

test("tree search finds keys and values, and opens what's needed to show them", () => {
  const items = Array.from({ length: 250 }, (_, i) => ({ id: i, name: i === 240 ? "Needle" : `item ${i}` }));
  const doc = node(JSON.stringify({ store: { items }, needle: "x", count: 12345678901234567890 }).replace('"count":12345678901234567000', '"count":12345678901234567890'));
  const found = searchTree(doc, "needle");
  assert.deepEqual(found.matches, [
    { path: "$.store.items[240].name", at: "0/0/240/1" },
    { path: "$.needle", at: "1" },
  ]);
  assert.equal(found.total, 2);
  const open = new Map(found.open);
  assert.deepEqual(open.get(""), [0, 1], "store, then needle");
  assert.deepEqual(open.get("0"), [0]);
  assert.deepEqual(open.get("0/0"), [240]);
  assert.deepEqual(open.get("0/0/240"), [1]);
  assert.deepEqual(searchTree(doc, "12345678901234567890").matches, [{ path: "$.count", at: "2" }]);
  // With keys sorted, positions follow the sorted order.
  assert.deepEqual(searchTree(doc, "needle", { sort: sortEntries }).matches.map((m) => m.at), ["1", "2/0/240/1"]);
  const capped = searchTree(doc, "item", { limit: 10 });
  assert.equal(capped.matches.length, 10);
  assert.equal(capped.total, 250, "the items key and 249 values (item 240 is the needle)");
});

test("the tree pages children from the parsed data, by position", () => {
  const doc = node('{"b":1,"a":{"x":[10,20,30]},"b":"dup","s":"' + "y".repeat(200) + '"}');
  const top = childrenAt(doc, "", 0, 100);
  assert.deepEqual(top?.items.map((c) => `${c.label}=${c.text}`).slice(0, 3), ["b=1", "a={1 key}", 'b="dup"'], "repeated keys stay separate rows");
  assert.equal(top?.items[3].text.length, 142, "long strings are shortened");
  assert.deepEqual(childrenAt(doc, "1/0", 1, 5)?.items.map((c) => [c.label, c.isIndex, c.text]), [["1", true, "20"], ["2", true, "30"]]);
  assert.equal(childrenAt(doc, "1/0", 0, 2)?.total, 3);
  assert.equal(nodeAt(doc, "9"), null);
  assert.equal(childrenAt(doc, "", 0, 1, sortEntries)?.items[0].label, "a");
});

const run = (over: Partial<RunRequest>): RunRequest => ({ kind: "run", id: 1, text: "", input: "json", lenient: false, detectTypes: true, view: "json", indent: 2, sortKeys: false, excelSafe: true, ...over });

test("jobs convert between views from one parse and check JSON Schema", async () => {
  const state = createState();
  const text = '{"name":"Ann","age":-2,"email":"nope","tags":["a",3],"extra":true,"id":12345678901234567890}';
  const yaml = await handleJob(run({ text, view: "yaml" }), state);
  assert.ok(yaml.kind === "run" && yaml.ok);
  assert.match(yaml.text, /^id: 12345678901234567890$/m);
  const first = state.last;
  const tree = await handleJob(run({ text, view: "tree" }), state);
  assert.ok(tree.kind === "run" && tree.ok && tree.root?.kind === "object" && tree.root.size === 6);
  assert.equal(state.last, first, "same input is not parsed twice");
  const version = tree.version as number;
  const kids = await handleJob({ kind: "children", id: 7, version, at: "3", start: 0, count: 100, sortKeys: false }, state);
  assert.ok(kids.kind === "children" && kids.ok && kids.total === 2 && kids.items[1].text === "3");
  const hit = await handleJob({ kind: "search", id: 8, version, query: "nope", sortKeys: false }, state);
  assert.ok(hit.kind === "search" && hit.ok && hit.matches[0].path === "$.email");
  const stale = await handleJob({ kind: "children", id: 9, version: version + 1, at: "", start: 0, count: 10, sortKeys: false }, state);
  assert.ok(stale.kind === "children" && !stale.ok, "a request for an older parse is refused");

  const schema = JSON.stringify({
    $schema: "https://json-schema.org/draft/2020-12/schema",
    type: "object",
    required: ["name", "age", "phone"],
    properties: { name: { type: "string" }, age: { type: "integer", minimum: 0 }, email: { type: "string", format: "email" }, tags: { type: "array", items: { type: "string" } } },
    additionalProperties: false,
  });
  const res = await handleJob({ kind: "schema", id: 2, schema }, state);
  assert.ok(res.kind === "schema" && res.ok);
  assert.equal(res.valid, false);
  assert.equal(res.draft, "Draft 2020-12");
  assert.equal(res.rounded, 1);
  const byPath = res.errors.map((e) => `${e.path} ${e.keyword}`);
  assert.ok(byPath.includes("$.age minimum"), byPath.join("\n"));
  assert.ok(byPath.includes("$.email format"));
  assert.ok(byPath.includes("$.tags[1] type"));
  assert.ok(byPath.includes("$ required"));
  assert.ok(byPath.some((p) => p.startsWith("$ additionalProperties")));
  assert.ok(!byPath.some((p) => p.endsWith(" properties") || p.endsWith(" false")), "wrapper errors are dropped");

  const ok = await handleJob({ kind: "schema", id: 3, schema: '{"type":"object"}' }, state);
  assert.ok(ok.kind === "schema" && ok.ok && ok.valid && ok.errors.length === 0);
  const bad = await handleJob({ kind: "schema", id: 4, schema: '{"type": }' }, state);
  assert.ok(bad.kind === "schema" && !bad.ok && bad.where === "schema" && bad.error.line === 1);
  const remote = await handleJob({ kind: "schema", id: 5, schema: '{"$ref":"https://example.com/s.json"}' }, state);
  assert.ok(remote.kind === "schema" && !remote.ok && remote.error.message.includes("$ref"));

  assert.equal(draftOf({ $schema: "http://json-schema.org/draft-07/schema#" }).draft, "7");
  assert.equal(draftOf({ $schema: "http://json-schema.org/draft-04/schema#" }).draft, "4");

  const csvIn = await handleJob(run({ text: "a,b\n1,x\n", input: "csv", view: "json", indent: 0 }), state);
  assert.ok(csvIn.kind === "run" && csvIn.ok && csvIn.text === '[{"a":1,"b":"x"}]');
  const err = await handleJob(run({ text: '{"a":1,}' }), state);
  assert.ok(err.kind === "run" && !err.ok && err.error.line === 1 && /Trailing comma/.test(err.error.message));
});
