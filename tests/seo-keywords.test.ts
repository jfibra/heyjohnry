import { test } from "node:test";
import assert from "node:assert/strict";
import { OWNER_TITLES, seoKeywords, splitH1 } from "../src/data/seoKeywords.ts";

const norm = (s: string) => s.toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ").trim();
// Words that may be dropped or reworded when the primary keyword is used in
// a natural sentence ("hire a Next.js developer", "website developer in Cebu").
const FILLER = new Set(["a", "an", "the", "in", "for", "and", "to", "of"]);
const words = (s: string) =>
  norm(s)
    .replace(/[,|:&()]/g, " ")
    .split(" ")
    .map((w) => w.replace(/[.?!;]+$/, ""))
    .filter((w) => w && !FILLER.has(w));

test("every route appears once", () => {
  const routes = seoKeywords.map((e) => e.route);
  assert.equal(new Set(routes).size, routes.length);
});

test("no primary keyword is used on two pages", () => {
  const primaries = seoKeywords.map((e) => norm(e.primary));
  const dupes = primaries.filter((p, i) => primaries.indexOf(p) !== i);
  assert.deepEqual(dupes, []);
});

test("titles are at most 60 characters (or owner-specified) and unique", () => {
  for (const e of seoKeywords) {
    if (OWNER_TITLES.has(e.title)) continue;
    assert.ok(e.title.length <= 60, `${e.route}: title is ${e.title.length} characters`);
  }
  // Every owner title is in use, so the list can't hide a typo.
  for (const t of OWNER_TITLES) assert.ok(seoKeywords.some((e) => e.title === t), `unused owner title: ${t}`);
  const titles = seoKeywords.map((e) => e.title);
  assert.equal(new Set(titles).size, titles.length);
});

test("descriptions are 140–160 characters and unique", () => {
  for (const e of seoKeywords) {
    const n = e.description.length;
    assert.ok(n >= 140 && n <= 160, `${e.route}: description is ${n} characters`);
  }
  const descriptions = seoKeywords.map((e) => e.description);
  assert.equal(new Set(descriptions).size, descriptions.length);
});

test("titles, descriptions and H1s use the primary keyword", () => {
  for (const e of seoKeywords) {
    const primary = words(e.primary);
    for (const field of ["title", "description", "h1"] as const) {
      // The homepage H1 is fixed as "Johnry Fibra — Full-Stack Web Developer".
      if (e.route === "/" && field === "h1") continue;
      const text = new Set(words(e[field]));
      const missing = primary.filter((w) => !text.has(w));
      assert.deepEqual(missing, [], `${e.route}: ${field} is missing ${missing.join(", ")}`);
    }
  }
});

test("the primary keyword sits near the start of the title", () => {
  for (const e of seoKeywords) {
    const first = words(e.primary)[0];
    const at = words(e.title).indexOf(first);
    assert.ok(at >= 0 && at <= 3, `${e.route}: "${first}" is word ${at} of the title`);
  }
});

test("accent words are part of the H1", () => {
  for (const e of seoKeywords) {
    if (!e.h1Accent) continue;
    const [, accent] = splitH1(e);
    assert.equal(accent, e.h1Accent, `${e.route}: "${e.h1Accent}" is not in "${e.h1}"`);
  }
});

test("no placeholder text", () => {
  for (const e of seoKeywords) {
    assert.ok(!JSON.stringify(e).includes("TODO"), `${e.route} contains TODO`);
  }
});

test("tool hub lines use the primary keyword and fit on two lines", () => {
  for (const e of seoKeywords.filter((e) => /^\/tools\/[^/]+$/.test(e.route))) {
    assert.ok(e.hubLine, `${e.route} has no hubLine`);
    const line = norm(e.hubLine);
    assert.ok(line.includes(norm(e.primary)), `${e.route}: hubLine lacks "${e.primary}"`);
    assert.ok(e.hubLine.length <= 115, `${e.route}: hubLine is ${e.hubLine.length} characters`);
  }
});
