import { test } from "node:test";
import assert from "node:assert/strict";
import { buildUtmUrl, missingRequired, normalizeUtmValue, parseBaseUrl, type UtmValues } from "../src/lib/tools/utm.ts";

const values = (patch: Partial<UtmValues> = {}): UtmValues => ({ source: "linkedin", medium: "social", campaign: "q3_launch", term: "", content: "", ...patch });

function built(base: string, v = values(), normalize = false) {
  const result = buildUtmUrl(base, v, { normalize });
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ok ? result : assert.fail();
}

test("an existing utm_source is replaced by the new value, with a note", () => {
  const r = built("https://example.com/page?utm_source=old");
  assert.equal(r.url, "https://example.com/page?utm_source=linkedin&utm_medium=social&utm_campaign=q3_launch");
  assert.deepEqual(r.replaced, [{ name: "utm_source", oldValue: "old", newValue: "linkedin" }]);
});

test("old tags in any case or encoding are removed, and old tags with no new value are listed as removed", () => {
  const r = built("https://example.com/?UTM_Source=old&utm%5Fmedium=email&utm_term=shoes&id=7");
  assert.equal(r.url, "https://example.com/?id=7&utm_source=linkedin&utm_medium=social&utm_campaign=q3_launch");
  assert.deepEqual(r.replaced, [
    { name: "utm_source", oldValue: "old", newValue: "linkedin" },
    { name: "utm_medium", oldValue: "email", newValue: "social" },
    { name: "utm_term", oldValue: "shoes", newValue: null },
  ]);
});

test("other parameters and the #fragment are kept exactly as typed", () => {
  const r = built("https://shop.example.com/a/b?sig=a%2Fb%3D&q=red+shoes&flag#section-2", values({ content: "hero cta" }));
  assert.equal(r.url, "https://shop.example.com/a/b?sig=a%2Fb%3D&q=red+shoes&flag&utm_source=linkedin&utm_medium=social&utm_campaign=q3_launch&utm_content=hero%20cta#section-2");
  assert.deepEqual(r.replaced, []);
});

test("https:// is added when missing, and only web addresses are accepted", () => {
  assert.equal(built("example.com").url, "https://example.com/?utm_source=linkedin&utm_medium=social&utm_campaign=q3_launch");
  assert.equal(built("example.com:8080/x").url, "https://example.com:8080/x?utm_source=linkedin&utm_medium=social&utm_campaign=q3_launch");
  for (const bad of ["", "   ", "javascript:alert(1)", "ftp://example.com", "not a url", "https://", "mailto:a@b.com", "localhost-ish"]) {
    const r = buildUtmUrl(bad, values());
    assert.equal(r.ok, false, bad);
  }
  assert.ok(parseBaseUrl("http://localhost:3000/"));
});

test("normalize lowercases and turns spaces into underscores", () => {
  assert.equal(normalizeUtmValue("  Summer Sale  2026 "), "summer_sale_2026");
  const r = built("https://example.com", values({ source: "LinkedIn", campaign: "Q3 Launch" }), true);
  assert.equal(r.url, "https://example.com/?utm_source=linkedin&utm_medium=social&utm_campaign=q3_launch");
});

test("source, medium and campaign are required", () => {
  assert.deepEqual(missingRequired(values()), []);
  assert.deepEqual(missingRequired(values({ source: " ", campaign: "" })), ["source", "campaign"]);
});

import { addToHistory, buildBulk, bulkCsv, csvCell, mixedCaseKeys, parseStored, savePreset } from "../src/lib/tools/utm.ts";

const shared = { source: "Newsletter", medium: "email", campaign: "Spring Sale", term: "", content: "" };

test("bulk mode tags every line and takes utm_content after a comma", () => {
  const { rows, skipped } = buildBulk("https://a.com/x\n\n  b.com/y?ref=2 , Header Banner\nnot a url\nhttps://c.com/?utm_source=old", shared, { normalize: true });
  assert.equal(skipped, 0);
  assert.deepEqual(rows.map((r) => r.line), [1, 3, 4, 5]);
  assert.equal(rows[0].result.ok && rows[0].result.url, "https://a.com/x?utm_source=newsletter&utm_medium=email&utm_campaign=spring_sale");
  assert.equal(rows[1].result.ok && rows[1].result.url, "https://b.com/y?ref=2&utm_source=newsletter&utm_medium=email&utm_campaign=spring_sale&utm_content=header_banner");
  assert.equal(rows[2].result.ok, false);
  assert.ok(rows[3].result.ok && rows[3].result.replaced.length === 1);
  const many = Array.from({ length: 505 }, (_, i) => `https://e.com/${i}`).join("\n");
  const big = buildBulk(many, shared);
  assert.equal(big.rows.length, 500);
  assert.equal(big.skipped, 5);
});

test("bulk CSV escapes cells and neutralises formulas", () => {
  assert.equal(csvCell("plain"), "plain");
  assert.equal(csvCell('a,"b"'), '"a,""b"""');
  assert.equal(csvCell("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(csvCell("-1,2"), "\"'-1,2\"");
  const { rows } = buildBulk("https://a.com, =cmd\nbad", shared, { normalize: true });
  const csv = bulkCsv(rows, shared, { normalize: true });
  const lines = csv.trimEnd().split("\r\n");
  assert.equal(lines[0], "original_url,tagged_url,utm_source,utm_medium,utm_campaign,utm_term,utm_content,error");
  assert.equal(lines[1], "https://a.com,https://a.com/?utm_source=newsletter&utm_medium=email&utm_campaign=spring_sale&utm_content=%3Dcmd,newsletter,email,spring_sale,,'=cmd,");
  assert.match(lines[2], /^bad,,newsletter,email,spring_sale,,,"?Enter a full web address/);
  assert.ok(csv.endsWith("\r\n"));
});

test("history keeps 20 unique links, newest first; presets replace by name", () => {
  let list: { url: string; values: typeof shared; at: string }[] = [];
  for (let i = 0; i < 25; i++) list = addToHistory(list, { url: `https://a.com/${i % 22}`, values: shared, at: String(i) });
  assert.equal(list.length, 20);
  assert.equal(list[0].url, "https://a.com/2");
  assert.equal(new Set(list.map((e) => e.url)).size, 20);

  let presets = savePreset([], { name: " Newsletter ", values: shared });
  presets = savePreset(presets, { name: "ads", values: shared });
  presets = savePreset(presets, { name: "newsletter", values: { ...shared, medium: "e-mail" } });
  presets = savePreset(presets, { name: "   ", values: shared });
  assert.deepEqual(presets.map((p) => p.name), ["ads", "newsletter"]);
  assert.equal(presets[1].values.medium, "e-mail");
});

test("stored data is validated and mixed case is spotted", () => {
  assert.deepEqual(parseStored("not json", "presets"), []);
  assert.deepEqual(parseStored('{"a":1}', "history"), []);
  const ok = { name: "x", values: shared };
  assert.deepEqual(parseStored(JSON.stringify([ok, { name: 1 }, null, { name: "y", values: { source: "a" } }]), "presets"), [ok]);
  assert.deepEqual(mixedCaseKeys(shared), ["source", "campaign"]);
});
