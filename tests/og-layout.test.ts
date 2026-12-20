import { test } from "node:test";
import assert from "node:assert/strict";
import { fitText, layoutCard, wrapText, type Measure } from "../src/lib/tools/og-layout.ts";

// Roughly a bold sans-serif: 0.56 em per character.
const measure: Measure = (text, size) => Array.from(text).length * size * 0.56;
const BOX = { width: 1200, height: 630, padX: 80, top: 150, footer: 100 };
const MAX_WIDTH = BOX.width - BOX.padX * 2;

const SEVEN_LINES =
  "How we rebuilt our entire customer onboarding flow from scratch in six weeks, cut support tickets by half, " +
  "and what every early-stage SaaS team should learn from the mistakes we made along the way, including the ones " +
  "we only noticed after launch when real customers started signing up in large numbers";

function checkLayout(title: string, subtitle: string) {
  const layout = layoutCard(title, subtitle, BOX, measure);
  const { title: t, subtitle: s, footerTop } = layout;
  assert.ok(t.lines.length <= 3, `${t.lines.length} title lines`);
  for (const line of [...t.lines]) assert.ok(measure(line, t.fontSize) <= MAX_WIDTH, `title line too wide: ${line}`);
  for (const line of s.lines) assert.ok(measure(line, s.fontSize) <= MAX_WIDTH, `subtitle line too wide: ${line}`);
  assert.ok(t.bottom <= s.top, "the title never runs into the subtitle");
  assert.ok(s.bottom <= footerTop, `subtitle bottom ${s.bottom} stays above the footer at ${footerTop}`);
  assert.ok(t.bottom <= footerTop, "the title never reaches the footer");
  if (subtitle.trim()) assert.ok(s.lines.length >= 1, "the subtitle is always shown");
  return layout;
}

test("a 7-line title shrinks, is cut to 3 lines with an ellipsis, and the subtitle and footer keep their space", () => {
  assert.ok(wrapText(SEVEN_LINES, MAX_WIDTH, 52, measure).length >= 7, "the old layout's 52px wraps to 7+ lines");
  const { title } = checkLayout(SEVEN_LINES, "A comprehensive architectural guide by Johnry Fibra");
  assert.equal(title.truncated, true);
  assert.equal(title.lines.length, 3);
  assert.match(title.lines[2], /…$/);
  assert.ok(title.fontSize < 52);
});

test("a short title stays big and isn't cut", () => {
  const { title } = checkLayout("Building Modern Web Apps with Next.js & Supabase", "A guide");
  assert.equal(title.truncated, false);
  assert.ok(title.fontSize >= 60, `font ${title.fontSize}`);
  assert.equal(title.lines.join(" "), "Building Modern Web Apps with Next.js & Supabase");
});

test("titles of every length keep the layout invariants", () => {
  const words = SEVEN_LINES.split(" ");
  for (let n = 1; n <= words.length; n += 3) {
    checkLayout(words.slice(0, n).join(" "), n % 2 ? "Subtitle " + "text ".repeat(n % 40) : "");
  }
});

test("a very long word is broken instead of overflowing", () => {
  const lines = wrapText("Supercalifragilisticexpialidocious".repeat(6), MAX_WIDTH, 60, measure);
  for (const line of lines) assert.ok(measure(line, 60) <= MAX_WIDTH);
  checkLayout("x".repeat(400), "y".repeat(300));
});

test("fitText picks the largest size that fits", () => {
  const fit = fitText("one two three four", { maxWidth: 200, maxLines: 1, maxSize: 40, minSize: 10 }, measure);
  assert.equal(fit.lines.length, 1);
  assert.ok(measure(fit.lines[0], fit.fontSize) <= 200);
  assert.ok(measure(fit.lines[0], fit.fontSize + 2) > 200);
});
