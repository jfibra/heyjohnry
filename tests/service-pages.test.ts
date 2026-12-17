import { test } from "node:test";
import assert from "node:assert/strict";
import { landingFacts, landingPages, type LandingFaq } from "../src/data/servicePages.ts";
import { specializedServices } from "../src/data/specializedServices.ts";
import { seoKeywords } from "../src/data/seoKeywords.ts";
import { projects } from "../src/data/projects.ts";
import { engagements } from "../src/data/engagements.ts";

const TODO = "TODO-JOHNRY";
const LINK = /\[([^\]]+)\]\((\/[^)\s]*)\)/g;
const facts = new Set<string>(Object.values(landingFacts));
const ownFaqs = (faqs: (typeof landingPages)[number]["faqs"]) =>
  faqs.filter((f): f is LandingFaq => typeof f === "object" && "a" in f);

/** Every text a page always shows (FAQ answers from landingFacts are hidden while TODO). */
function alwaysShown(page: (typeof landingPages)[number]): string[] {
  return [
    page.intro.title,
    ...page.intro.paragraphs,
    page.cards.title,
    ...page.cards.items.flatMap((c) => [c.title, c.text]),
    page.work.title,
    page.work.description,
    page.steps.title,
    ...page.steps.items.flatMap((s) => [s.title, s.text]),
    ...(page.sections ?? []).flatMap((s) => [s.title, ...s.paragraphs]),
    ...(page.engagements ? [page.engagements.title, page.engagements.description] : []),
    page.cta.title,
    page.cta.text,
    ...ownFaqs(page.faqs).flatMap((f) => (facts.has(f.a) ? [f.q] : [f.q, f.a])),
  ];
}

test("each landing page has keyword SEO and a specialized-services entry with the same label", () => {
  assert.equal(landingPages.length, specializedServices.length);
  for (const page of landingPages) {
    const seo = seoKeywords.find((e) => e.route === page.route);
    assert.ok(seo, `${page.route} is missing from seoKeywords`);
    const listed = specializedServices.find((s) => s.route === page.route);
    assert.ok(listed, `${page.route} is missing from specializedServices`);
    assert.equal(listed.label, seo.label);
  }
});

test("case studies are real projects", () => {
  const slugs = new Set(projects.map((p) => p.slug));
  for (const page of landingPages) {
    assert.ok(page.work.slugs.length >= 2 && page.work.slugs.length <= 3, page.route);
    for (const slug of page.work.slugs) assert.ok(slugs.has(slug), `${page.route}: unknown project ${slug}`);
  }
});

test("no placeholder text is ever shown", () => {
  for (const page of landingPages) {
    for (const text of alwaysShown(page)) assert.ok(!text.includes(TODO), `${page.route}: ${text}`);
  }
});

test("FAQ text is plain (it is also the FAQPage JSON-LD) and questions are unique", () => {
  for (const page of landingPages) {
    const qs = ownFaqs(page.faqs).map((f) => f.q);
    assert.equal(new Set(qs).size, qs.length, page.route);
    for (const f of ownFaqs(page.faqs)) {
      assert.ok(!/\[[^\]]+\]\(/.test(f.q + f.a), `${page.route}: link markup in FAQ "${f.q}"`);
    }
  }
});

test("shared price and timeline FAQs name a real engagement", () => {
  const ids = new Set(engagements.map((e) => e.id));
  for (const page of landingPages) {
    for (const f of page.faqs) {
      if (typeof f !== "object") continue;
      if ("price" in f) assert.ok(ids.has(f.price), `${page.route}: ${f.price}`);
      if ("timeline" in f) assert.ok(ids.has(f.timeline), `${page.route}: ${f.timeline}`);
    }
  }
});

test("inline links point to pages that exist", () => {
  const known = new Set([...seoKeywords.map((e) => e.route), "/projects", "/news", "/contact", "/tools", "/services", ...projects.map((p) => `/projects/${p.slug}`)]);
  for (const page of landingPages) {
    for (const text of alwaysShown(page)) {
      for (const m of text.matchAll(LINK)) assert.ok(known.has(m[2]), `${page.route}: link to ${m[2]}`);
    }
  }
});
