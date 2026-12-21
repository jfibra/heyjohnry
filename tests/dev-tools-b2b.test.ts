/**
 * Batch 2, second PR: regex tester, Unix timestamp converter, UUID generator.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { compile, normalizeFlags, runRegex, segments, MAX_TEXT } from "../src/lib/tools/regex/run.ts";
import { countText, explainRegex } from "../src/lib/tools/regex/explain.ts";
import { REGEX_EXAMPLES } from "../src/lib/tools/regex/examples.ts";
import { detectUnit, fieldsIn, isoIn, offsetMinutes, offsetText, parseTimestamp, readableIn, zonedToMs } from "../src/lib/tools/timestamp.ts";
import { createV7, formatUuid, inspectUuid, NAMESPACES, uuidV4, uuidV5 } from "../src/lib/tools/uuid.ts";
import { sha1 } from "../src/lib/tools/sha1.ts";

// ---------------------------------------------------------------- regex

test("regex: matches, groups and replacement agree with JavaScript's own methods", () => {
  const text = "Due 2026-12-21, then 2027-01-05.";
  const pattern = "(?<year>\\d{4})-(\\d{2})-(\\d{2})";
  const r = runRegex(pattern, "g", text, "$3/$2/$<year>");
  assert.ok(r.ok);
  assert.equal(r.total, 2);
  assert.deepEqual(r.matches.map((m) => [m.text, m.index, m.end]), [
    ["2026-12-21", 4, 14],
    ["2027-01-05", 21, 31],
  ]);
  assert.deepEqual(r.matches[0].groups, ["2026", "12", "21"]);
  assert.deepEqual(r.matches[0].named, { year: "2026" });
  assert.equal(r.replaced, text.replace(new RegExp(pattern, "g"), "$3/$2/$<year>"));
  assert.equal(r.replaced, "Due 21/12/2026, then 05/01/2027.");
  // Without g: the first match only, and only the first replaced.
  const first = runRegex(pattern, "", text, "X");
  assert.ok(first.ok);
  assert.equal(first.total, 1);
  assert.equal(first.replaced, "Due X, then 2027-01-05.");
});

test("regex: empty matches don't loop for ever, and an emoji is stepped over whole with u", () => {
  const r = runRegex("x*", "g", "a😀b", null);
  assert.ok(r.ok);
  assert.equal(r.total, [..."a😀b".matchAll(/x*/g)].length);
  const u = runRegex("x*", "gu", "a😀b", null);
  assert.ok(u.ok);
  assert.equal(u.total, [..."a😀b".matchAll(/x*/gu)].length);
  assert.equal(u.total, 4);
  const big = runRegex("", "g", "a".repeat(5000), null);
  assert.ok(big.ok);
  assert.equal(big.total, 5001);
  assert.equal(big.matches.length, 1000);
});

test("regex: unmatched groups are undefined, and invalid patterns explain themselves", () => {
  const r = runRegex("(a)|(b)", "g", "b", null);
  assert.ok(r.ok);
  assert.deepEqual(r.matches[0].groups, [undefined, "b"]);
  const bad = compile("(", "");
  assert.ok(!bad.ok);
  assert.doesNotMatch(bad.error, /^Invalid regular expression/);
  assert.match(bad.error, /^[A-Z]/);
  assert.ok(!runRegex("[z-a]", "", "", null).ok);
  const long = runRegex("a", "", "a".repeat(MAX_TEXT + 1), null);
  assert.ok(!long.ok);
  assert.equal(normalizeFlags("yugg?mi"), "gimuy");
});

test("regex: highlighting segments rebuild the text exactly", () => {
  const text = "cat, concatenate, cat";
  const r = runRegex("\\bcat\\b", "g", text, null);
  assert.ok(r.ok);
  const segs = segments(text, r.matches);
  assert.equal(segs.map((s) => s.text).join(""), text);
  assert.deepEqual(segs.filter((s) => s.match >= 0).map((s) => s.text), ["cat", "cat"]);
  assert.equal(countText(2, false), "2 matches");
  assert.equal(countText(1, false), "1 match");
  assert.equal(countText(0, false), "No match");
});

test("regex: each example matches what its sample text says", () => {
  const expected: Record<string, string[]> = {
    email: ["juan@example.com", "maria.santos@company.ph"],
    "ph-mobile": ["09171234567", "+639981234567", "0917-123-4567"],
    date: ["2026-12-21", "2027-01-05"],
    "hex-color": ["#e40a2d", "#fff"],
    url: ["https://heyjohnry.com/tools", "HTTP://example.com/page?x=1"],
    ipv4: ["192.168.1.10", "10.0.0.1"],
  };
  assert.deepEqual(REGEX_EXAMPLES.map((e) => e.id).sort(), Object.keys(expected).sort());
  for (const ex of REGEX_EXAMPLES) {
    const r = runRegex(ex.pattern, ex.flags, ex.text, ex.replacement ?? null);
    assert.ok(r.ok, ex.id);
    assert.deepEqual(r.matches.map((m) => m.text), expected[ex.id], ex.id);
  }
});

test("regex: the explanation names each part, indented inside groups", () => {
  const e = explainRegex("^(?<year>\\d{4})-(0[1-9]|1[0-2])\\.?$", "m");
  assert.deepEqual(e.groups, ["year", null]);
  const lines = e.items.map((i) => `${"  ".repeat(i.depth)}${i.token} = ${i.text}`);
  assert.deepEqual(lines, [
    "^ = The start of a line",
    "(?<year>\\d{4}) = Group 1, named “year”: captures what it matches",
    "  \\d{4} = Any digit (0–9), exactly 4 times",
    "- = The character “-”",
    "(0[1-9]|1[0-2]) = Group 2: captures what it matches",
    "  0[1-9] = Option 1 of 2, tried first",
    "    0 = The character “0”",
    "    [1-9] = One character from: “1” to “9”",
    "  1[0-2] = Option 2 of 2",
    "    1 = The character “1”",
    "    [0-2] = One character from: “0” to “2”",
    "\\.? = The character “.”, optional (zero or one time)",
    "$ = The end of a line",
  ]);
});

test("regex: quantifiers, classes, lookarounds and escapes read correctly", () => {
  const text = (p: string, f = "") => explainRegex(p, f).items.map((i) => i.text);
  assert.deepEqual(text("colou?r"), ["The text “colo”", "The character “u”, optional (zero or one time)", "The character “r”"]);
  assert.deepEqual(text("a+?b{2,}c{1,3}d*"), [
    "The character “a”, one or more times, as few as possible",
    "The character “b”, 2 or more times, as many as possible",
    "The character “c”, between 1 and 3 times, as many as possible",
    "The character “d”, zero or more times, as many as possible",
  ]);
  assert.deepEqual(text("[^\\s@-]"), ["Any one character except: any whitespace (space, tab, line break and similar), “@”, “-”"]);
  assert.deepEqual(text("(?<=\\$)\\d+(?!%)"), [
    "Lookbehind: only if preceded by this, which isn't part of the match",
    "The character “$”",
    "Any digit (0–9), one or more times, as many as possible",
    "Negative lookahead: only if NOT followed by this",
    "The character “%”",
  ]);
  assert.deepEqual(text("(['\"]).*?\\1"), [
    "Group 1: captures what it matches",
    "One character from: “'”, “\"”",
    "Any character except a line break, zero or more times, as few as possible",
    "The same text group 1 matched",
  ]);
  assert.deepEqual(text(".", "s"), ["Any character, including line breaks"]);
  assert.deepEqual(text("\\p{Lu}\\u{1F600}", "u"), ["Any uppercase letter", "The character “😀”"]);
  assert.deepEqual(text("ab", "i"), ["The text “ab”, in upper or lower case"]);
  assert.deepEqual(text("\\bcat\\b").length, 3);
  assert.deepEqual(text("a|"), ["Option 1 of 2, tried first", "The character “a”", "Option 2 of 2: nothing, which always matches"]);
  // Every pattern the examples use explains without leaving any part out.
  for (const ex of REGEX_EXAMPLES) {
    const items = explainRegex(ex.pattern, ex.flags).items;
    assert.ok(items.length > 0, ex.id);
    assert.ok(items.every((i) => i.text && i.token), ex.id);
  }
});

// ---------------------------------------------------------------- timestamps

test("timestamps: the unit is detected from the digits and converted exactly", () => {
  assert.deepEqual(["0", "1767225600", "1767225600000", "1767225600000000", "1767225600000000000"].map(detectUnit), ["s", "s", "ms", "us", "ns"]);
  const cases: [string, number][] = [
    ["0", 0],
    ["1767225600", Date.UTC(2026, 0, 1)],
    ["1767225600123", Date.UTC(2026, 0, 1) + 123],
    ["1767225600123456", Date.UTC(2026, 0, 1) + 123],
    ["1767225600123456789", Date.UTC(2026, 0, 1) + 123],
    ["1767225600.5", Date.UTC(2026, 0, 1) + 500],
    ["-86400", Date.UTC(1969, 11, 31)],
    ["-1", -1000],
    [" 1,767,225,600 ", Date.UTC(2026, 0, 1)],
  ];
  for (const [input, ms] of cases) {
    const r = parseTimestamp(input);
    assert.ok(r.ok, input);
    assert.equal(r.ms, ms, input);
  }
  const forced = parseTimestamp("1767225600", "ms");
  assert.ok(forced.ok);
  assert.equal(forced.ms, 1767225600);
  const us = parseTimestamp("1767225600123456");
  assert.ok(us.ok && us.dropped && us.unit === "us");
  const negUs = parseTimestamp("-1500", "us");
  assert.ok(negUs.ok);
  assert.equal(negUs.ms, -2, "rounds down, like Math.floor");
  for (const bad of ["", "abc", "12e5", "1.2.3", "99999999999999999999999"]) assert.ok(!parseTimestamp(bad).ok, bad);
});

test("timestamps: dates in UTC, Manila and New York", () => {
  const y2038 = 2147483647 * 1000;
  assert.equal(isoIn(y2038, "UTC"), "2038-01-19T03:14:07Z");
  assert.equal(isoIn(y2038, "Asia/Manila"), "2038-01-19T11:14:07+08:00");
  assert.equal(isoIn(-2147483648 * 1000, "UTC"), "1901-12-13T20:45:52Z");
  assert.equal(isoIn(Date.UTC(2026, 0, 1) + 5, "UTC"), "2026-01-01T00:00:00.005Z");
  assert.equal(readableIn(Date.UTC(2026, 0, 1), "Asia/Manila"), "Thursday, January 1, 2026 at 8:00:00 AM");
  assert.equal(offsetMinutes(Date.UTC(2026, 6, 1), "Asia/Manila"), 480);
  assert.equal(offsetMinutes(Date.UTC(2026, 6, 1), "America/New_York"), -240);
  assert.equal(offsetMinutes(Date.UTC(2026, 0, 1), "America/New_York"), -300);
  assert.deepEqual([offsetText(480), offsetText(-300), offsetText(330, false), offsetText(-300, false)], ["+08:00", "-05:00", "UTC+5:30", "UTC−5"]);
  assert.deepEqual(fieldsIn(Date.UTC(2026, 11, 21, 16, 30), "Asia/Manila"), { year: 2026, month: 12, day: 22, hour: 0, minute: 30, second: 0 });
});

test("timestamps: dates back to timestamps, with daylight saving time handled", () => {
  const f = (year: number, month: number, day: number, hour: number, minute: number, second = 0) => ({ year, month, day, hour, minute, second });
  const manila = zonedToMs(f(2026, 12, 21, 18, 0), "Asia/Manila");
  assert.deepEqual(manila, { ok: true, ms: Date.UTC(2026, 11, 21, 10), note: null });
  assert.deepEqual(zonedToMs(f(2038, 1, 19, 3, 14, 7), "UTC"), { ok: true, ms: 2147483647000, note: null });
  // 02:30 on 8 March 2026 doesn't happen in New York: it becomes 03:30 EDT.
  const gap = zonedToMs(f(2026, 3, 8, 2, 30), "America/New_York");
  assert.ok(gap.ok);
  assert.equal(isoIn(gap.ms, "America/New_York"), "2026-03-08T03:30:00-04:00");
  assert.match(gap.note ?? "", /doesn't exist/);
  // 01:30 on 1 November 2026 happens twice: the first one, in EDT.
  const twice = zonedToMs(f(2026, 11, 1, 1, 30), "America/New_York");
  assert.ok(twice.ok);
  assert.equal(isoIn(twice.ms, "America/New_York"), "2026-11-01T01:30:00-04:00");
  assert.match(twice.note ?? "", /happens twice.*3,600 seconds later/);
  // Years below 100 aren't read as 19xx.
  const ancient = zonedToMs(f(50, 6, 1, 12, 0), "UTC");
  assert.ok(ancient.ok);
  assert.equal(isoIn(ancient.ms, "UTC"), "0050-06-01T12:00:00Z");
  assert.ok(!zonedToMs(f(2026, 1, 1, Number.NaN, 0), "UTC").ok);
});

// ---------------------------------------------------------------- UUIDs

const fixed = (byte: number) => (b: Uint8Array) => b.fill(byte);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

test("UUID: SHA-1 matches Node's", () => {
  for (const s of ["", "abc", "a".repeat(55), "a".repeat(56), "a".repeat(64), "Kumusta ☕ 🇵🇭".repeat(20)]) {
    const bytes = new TextEncoder().encode(s);
    assert.equal(Buffer.from(sha1(bytes)).toString("hex"), createHash("sha1").update(bytes).digest("hex"), `length ${bytes.length}`);
  }
  assert.equal(Buffer.from(sha1(new TextEncoder().encode("abc"))).toString("hex"), "a9993e364706816aba3e25717850c26c9cd0d89d");
});

test("UUID: version 4 sets the version and variant bits and nothing else", () => {
  assert.equal(uuidV4(fixed(0xff)), "ffffffff-ffff-4fff-bfff-ffffffffffff");
  assert.equal(uuidV4(fixed(0x00)), "00000000-0000-4000-8000-000000000000");
  const many = new Set(Array.from({ length: 2000 }, () => uuidV4()));
  assert.equal(many.size, 2000);
  for (const id of many) {
    assert.match(id, UUID_RE);
    assert.equal(id[14], "4");
    assert.match(id[19], /[89ab]/);
  }
});

test("UUID: version 7 starts with the time and stays in order within a millisecond", () => {
  let now = Date.UTC(2026, 11, 21, 10);
  const next = createV7(undefined, () => now);
  const ids = Array.from({ length: 500 }, () => next());
  now -= 10; // the clock going back doesn't break the order either
  ids.push(next());
  now += 1000;
  ids.push(next());
  assert.deepEqual([...ids].sort(), ids);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.match(id, UUID_RE);
    assert.equal(id[14], "7");
    assert.match(id[19], /[89ab]/);
  }
  const first = inspectUuid(ids[0]);
  assert.ok(first.ok);
  assert.equal(first.time, Date.UTC(2026, 11, 21, 10));
  // When the random bits run out within a millisecond, the time moves on by one.
  const full = createV7(fixed(0xff), () => 1000);
  const a = full();
  const b = full();
  assert.ok(a < b);
  const bi = inspectUuid(b);
  assert.ok(bi.ok);
  assert.equal(bi.time, 1001);
});

test("UUID: version 5 matches Python's uuid.uuid5", () => {
  assert.equal(uuidV5(NAMESPACES.DNS, "python.org"), "886313e1-3b8a-5372-9b90-0c9aee199e5d");
  assert.equal(uuidV5(NAMESPACES.DNS, "www.example.com"), "2ed6657d-e927-568b-95e1-2665a8aea6a2");
  assert.equal(uuidV5(NAMESPACES.URL, "https://heyjohnry.com/"), "52048ef4-d56e-5d2c-b05a-9f61984cc46e");
  assert.equal(uuidV5(NAMESPACES.DNS, "kumusta.ph ☕"), "0117fb15-52fc-5544-8d0e-f2fe910f3997");
});

test("UUID: the checker reads RFC 9562's example UUIDs and any common spelling", () => {
  // RFC 9562, appendix A: all three were made at 2022-02-22 14:22:22 -05:00.
  const when = Date.UTC(2022, 1, 22, 19, 22, 22);
  for (const [id, version] of [
    ["C232AB00-9414-11EC-B3C8-9F6BDECED846", 1],
    ["{1EC9414C-232A-6B00-B3C8-9F6BDECED846}", 6],
    ["urn:uuid:017f22e2-79b0-7cc3-98c4-dc0c0c07398f", 7],
  ] as const) {
    const r = inspectUuid(id);
    assert.ok(r.ok, id);
    assert.equal(r.version, version);
    assert.equal(r.time, when, id);
    assert.equal(r.variantText, "RFC 9562, the standard UUID layout");
  }
  const v4 = inspectUuid("'3F2B8C1E5D4A4E6F9B7C2A1D0E8F6C5B'");
  assert.ok(v4.ok);
  assert.equal(v4.uuid, "3f2b8c1e-5d4a-4e6f-9b7c-2a1d0e8f6c5b");
  assert.equal(v4.version, 4);
  assert.equal(v4.time, null);
  const nil = inspectUuid("00000000-0000-0000-0000-000000000000");
  assert.ok(nil.ok && nil.kind === "nil");
  const max = inspectUuid("FFFFFFFF-FFFF-FFFF-FFFF-FFFFFFFFFFFF");
  assert.ok(max.ok && max.kind === "max");
  const microsoft = inspectUuid("00000000-0000-0000-c000-000000000046");
  assert.ok(microsoft.ok);
  assert.equal(microsoft.kind, "other");
  assert.match(microsoft.variantText, /Microsoft/);
  for (const bad of ["", "123", "not-a-uuid", "3f2b8c1e-5d4a-4e6f-9b7c-2a1d0e8f6c5"]) assert.ok(!inspectUuid(bad).ok, bad);
  assert.equal(formatUuid("886313e1-3b8a-5372-9b90-0c9aee199e5d", { upper: true, hyphens: true, braces: true }), "{886313E1-3B8A-5372-9B90-0C9AEE199E5D}");
  assert.equal(formatUuid("886313e1-3b8a-5372-9b90-0c9aee199e5d", { upper: false, hyphens: false, braces: false }), "886313e13b8a53729b900c9aee199e5d");
});

// ---------------------------------------------------------------- listings

test("batch 2b tools are listed the same way in the migration, the fallback list, the keyword map, the guides and the nav", async () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261221220000_dev_tools_batch2b.sql", import.meta.url), "utf8");
  const rows = JSON.parse(/\$seed\$(\[[\s\S]*?\])\$seed\$/.exec(sql)![1]) as { slug: string; name: string; description: string; category: string; icon_name: string; tags: string[]; display_order: number }[];
  const { toolsList } = await import("../src/data/tools.ts");
  const { seoKeywords } = await import("../src/data/seoKeywords.ts");
  const { toolGuides } = await import("../src/data/toolGuides.ts");
  const { PAGE_CONTENT_DATES } = await import("../src/data/contentDates.ts");
  const icons = readFileSync(new URL("../src/app/(site)/content-icons.tsx", import.meta.url), "utf8");
  const nav = readFileSync(new URL("../src/components/tools/DevToolsNav.tsx", import.meta.url), "utf8");
  assert.deepEqual(rows.map((r) => r.slug), ["regex-tester", "unix-timestamp-converter", "uuid-generator"]);
  assert.deepEqual(rows.map((r) => r.display_order), [260, 270, 280]);
  for (const row of rows) {
    const route = `/tools/${row.slug}`;
    const tool = toolsList.find((t) => t.slug === row.slug);
    assert.ok(tool, `${row.slug} in src/data/tools.ts`);
    assert.deepEqual([tool.name, tool.description, tool.category, tool.iconName, tool.tags], [row.name, row.description, row.category, row.icon_name, row.tags], row.slug);
    assert.equal(row.category, "Developer");
    assert.match(icons, new RegExp(`^\\s+${row.icon_name},$`, "m"), `${row.icon_name} is a known icon`);
    assert.ok(seoKeywords.some((e) => e.route === route), `${row.slug} keyword entry`);
    const guide = toolGuides.find((g) => g.route === route);
    assert.ok(guide, `${row.slug} guide`);
    assert.equal(guide.faqs.length, 6);
    assert.equal(guide.related.length, 3);
    for (const r of guide.related) assert.ok(existsSync(new URL(`../src/app/(site)${r.href}/page.tsx`, import.meta.url)), `${row.slug}: related ${r.href}`);
    assert.ok(nav.includes(`"${route}"`), `${row.slug} in the developer tools nav`);
    assert.ok(PAGE_CONTENT_DATES[route], `${row.slug} has a content date`);
    assert.ok(existsSync(new URL(`../src/app/(site)/tools/${row.slug}/page.tsx`, import.meta.url)), `${row.slug} page`);
  }
  assert.match(sql, /on conflict \(slug\) do nothing;/);
  assert.doesNotMatch(sql, /\b(update|delete|drop|alter)\b/i);
});
