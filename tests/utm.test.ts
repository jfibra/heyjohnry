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
