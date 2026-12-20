import { test } from "node:test";
import assert from "node:assert/strict";
import { predictChannel, sourceBrand } from "../src/lib/tools/ga4-channels.ts";

test("source brands come from domains", () => {
  assert.equal(sourceBrand("m.facebook.com"), "facebook");
  assert.equal(sourceBrand("news.google.co.uk"), "google");
  assert.equal(sourceBrand("https://www.linkedin.com/feed"), "linkedin");
  assert.equal(sourceBrand("t.co"), "t.co");
  assert.equal(sourceBrand("lnkd.in"), "lnkd");
  assert.equal(sourceBrand("newsletter"), "newsletter");
});

test("GA4 default channels for common tags", () => {
  const cases: [string, string, string, string][] = [
    ["(direct)", "(none)", "", "Direct"],
    ["google", "cpc", "pmax_cross-network", "Cross-network"],
    ["amazon", "cpc", "", "Paid Shopping"],
    ["facebook", "paid", "summer_shop", "Paid Shopping"],
    ["google", "cpc", "", "Paid Search"],
    ["Bing", "PPC", "", "Paid Search"],
    ["facebook", "paid_social", "", "Paid Social"],
    ["linkedin.com", "cpc", "", "Paid Social"],
    ["youtube", "cpv", "", "Paid Video"],
    ["anything", "banner", "", "Display"],
    ["partner", "cpm", "", "Display"],
    ["newsletter", "paid", "", "Paid Other"],
    ["etsy", "referral", "", "Organic Shopping"],
    ["facebook", "post", "", "Organic Social"],
    ["newsletter", "social", "", "Organic Social"],
    ["vimeo", "embed", "", "Organic Video"],
    ["partner", "video_ad", "", "Organic Video"],
    ["duckduckgo", "referral", "", "Organic Search"],
    ["chatgpt", "ai-assistant", "", "AI Assistant"],
    ["blog", "referral", "", "Referral"],
    ["newsletter", "email", "", "Email"],
    ["e-mail", "blast", "", "Email"],
    ["partner", "affiliate", "", "Affiliates"],
    ["spotify", "audio", "", "Audio"],
    ["sms", "text", "", "SMS"],
    ["app", "web_push", "", "Mobile Push Notifications"],
    ["firebase", "x", "", "Mobile Push Notifications"],
    ["flyer", "qr", "", "Unassigned"],
    ["newsletter", "Email", "spring", "Email"],
  ];
  for (const [source, medium, campaign, channel] of cases) {
    assert.equal(predictChannel({ source, medium, campaign }), channel, `${source} / ${medium} / ${campaign}`);
  }
});

test("order matters: a shopping campaign beats search, cpc beats social medium", () => {
  assert.equal(predictChannel({ source: "google", medium: "cpc", campaign: "holiday shopping" }), "Paid Shopping");
  // GA4's regex accepts "shop" at the start or after "e" or a non-letter (eshop, e-shop), not after other letters (workshop).
  assert.equal(predictChannel({ source: "google", medium: "cpc", campaign: "eshop" }), "Paid Shopping");
  assert.equal(predictChannel({ source: "google", medium: "cpc", campaign: "spring-shop" }), "Paid Shopping");
  assert.equal(predictChannel({ source: "google", medium: "cpc", campaign: "workshop" }), "Paid Search");
  assert.equal(predictChannel({ source: "facebook", medium: "social_cpc", campaign: "" }), "Paid Social");
});
