import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import {
  LINKEDIN_RECOMMENDATION_COUNT,
  LINKEDIN_RECOMMENDATIONS_URL,
  initialsOf,
  recommendations,
} from "../src/data/testimonials.ts";

const src = path.resolve(import.meta.dirname, "../src");

// The recommenders' exact words, as supplied from LinkedIn.
const EXPECTED = [
  {
    name: "Hernan Malubay",
    role: "Senior Web Developer",
    date: "Aug 2024",
    quote:
      "I can confidently say he is an outstanding Full Stack Web Developer. Johnry's expertise spans both front-end and back-end development, making him a versatile and invaluable asset to any team.",
    longQuote:
      "His problem-solving skills are top-notch, and he consistently delivers high-quality code on time, even under tight deadlines. Beyond his technical skills, Johnry is a great communicator and collaborator.",
  },
  {
    name: "Lister Yatan",
    role: "Data Enrichment Specialist",
    date: "Apr 2019",
    quote:
      "Johnry Fibra was a fantastic person to work with, and is not only a multi-skilled and insightful colleague, but also an inspiring strategist. … Great employee with a very strong problem solving skills.",
  },
  {
    name: "Kristian John Cap-atan",
    role: "Account Manager at Orbital Online Solutions",
    date: "Apr 2019",
    quote:
      "His skills in leadership make him see solutions rather than problems. … Detail oriented team player. Johnry Fibra worked far beyond the call of duty.",
  },
];

test("LinkedIn recommendations are quoted exactly, Hernan's first", () => {
  assert.equal(recommendations.length, EXPECTED.length);
  recommendations.forEach((r, i) => {
    const e = EXPECTED[i]!;
    assert.equal(r.name, e.name);
    assert.equal(r.role, e.role);
    assert.equal(r.relationship, "Worked with Johnry on the same team");
    assert.equal(r.date, e.date);
    assert.equal(r.quote, e.quote);
    assert.equal(r.longQuote, e.longQuote);
  });
});

test("recommendations link to their source and carry no placeholders", () => {
  assert.equal(LINKEDIN_RECOMMENDATIONS_URL, "https://www.linkedin.com/in/johnry-fibra/details/recommendations/");
  assert.equal(LINKEDIN_RECOMMENDATION_COUNT, 5);
  assert.ok(!readFileSync(path.join(src, "data/testimonials.ts"), "utf8").includes("TODO-JOHNRY"));
  assert.deepEqual(recommendations.map((r) => initialsOf(r.name)), ["HM", "LY", "KC"]);
});

test("no Review, AggregateRating or rating structured data anywhere", () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.(ts|tsx)$/.test(name)) files.push(full);
    }
  };
  walk(src);
  const offenders = files.filter((f) =>
    /["']@type["']\s*:\s*["'](Review|AggregateRating|Rating)["']|aggregateRating|reviewRating|ratingValue/.test(readFileSync(f, "utf8"))
  );
  assert.deepEqual(offenders, []);
});
