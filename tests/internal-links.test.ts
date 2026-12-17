import { test } from "node:test";
import assert from "node:assert/strict";
import { projects } from "../src/data/projects.ts";
import { specializedServices } from "../src/data/specializedServices.ts";
import { projectServices, servicesForProject, similarProjects } from "../src/data/projectServices.ts";

const routes = new Set(specializedServices.map((s) => s.route));

test("every case study links to two different service pages that exist", () => {
  for (const p of projects) {
    assert.ok(projectServices[p.slug], `${p.slug} has no entry in projectServices`);
    const links = servicesForProject(p.slug);
    assert.equal(new Set(links).size, 2, p.slug);
    for (const route of links) assert.ok(routes.has(route), `${p.slug}: unknown service ${route}`);
  }
  const slugs = new Set(projects.map((p) => p.slug));
  for (const slug of Object.keys(projectServices)) assert.ok(slugs.has(slug), `unknown project ${slug}`);
});

test("a project added in Studio still gets service links", () => {
  for (const route of servicesForProject("not-in-the-map")) assert.ok(routes.has(route));
});

test("every service page is linked from at least three case studies", () => {
  for (const route of routes) {
    const n = projects.filter((p) => servicesForProject(p.slug).includes(route)).length;
    assert.ok(n >= 3, `${route} is linked from ${n} case studies`);
  }
});

test("similar projects: three others, same category first, and none left out", () => {
  const linked = new Set<string>();
  for (const p of projects) {
    const similar = similarProjects(projects, p);
    assert.equal(similar.length, 3, p.slug);
    assert.ok(!similar.some((s) => s.slug === p.slug), p.slug);
    const sameCategory = projects.filter((o) => o.slug !== p.slug && o.category === p.category).length;
    for (const s of similar.slice(0, Math.min(3, sameCategory))) assert.equal(s.category, p.category, p.slug);
    similar.forEach((s) => linked.add(s.slug));
  }
  assert.equal(linked.size, projects.length);
});
