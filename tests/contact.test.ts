import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CONTACT,
  PHONE,
  PHONE_HREF,
  WHATSAPP,
  WHATSAPP_TEXT_MAX,
  cleanWhatsAppText,
  sourcePage,
  whatsappHref,
  whatsappUrl,
} from "../src/lib/contact.ts";
import {
  gaClientId,
  gaSessionId,
  measurementBody,
  newClientId,
  parseCookies,
  serverMayTrack,
  sessionCookieName,
  userLocation,
} from "../src/lib/analytics/measurement-protocol.ts";

const WA = "https://wa.me/639193103370";
const textOf = (url: string) => new URL(url).searchParams.get("text");

test("phone is +63 934 869 1050 for calls; WhatsApp stays on 639193103370", () => {
  assert.equal(PHONE.display, "+63 934 869 1050");
  assert.equal(PHONE_HREF, "tel:+639348691050");
  assert.equal(PHONE.schema, "+63-934-869-1050");
  assert.equal(CONTACT.phoneHref, "tel:+639348691050");
  assert.equal(WHATSAPP.waId, "639193103370");
  assert.equal(WHATSAPP.display, "+63 919 310 3370 (WhatsApp)");
});

test("the redirect goes to wa.me/639193103370 with the default message", () => {
  const expected = `${WA}?text=Hi%20Johnry%2C%20I%20found%20you%20on%20heyjohnry.com`;
  assert.equal(whatsappUrl(), expected);
  assert.equal(whatsappUrl(null), expected);
  assert.equal(whatsappUrl(""), expected);
  assert.equal(whatsappUrl("   \n "), expected, "blank text falls back to the default");
  assert.equal(textOf(expected), "Hi Johnry, I found you on heyjohnry.com");
});

test("a custom text is URL-encoded correctly", () => {
  assert.equal(whatsappUrl("Hi, I need a website quote"), `${WA}?text=Hi%2C%20I%20need%20a%20website%20quote`);
  const tricky = "Price? 50% & more #1 + a=b/c ñ 🙂\nThanks";
  const url = whatsappUrl(tricky);
  assert.ok(url.startsWith(`${WA}?text=`));
  assert.doesNotMatch(url.slice(WA.length + 6), /[ &#+?\n]/, "reserved characters are escaped");
  assert.equal(textOf(url), tricky, "decodes back to the same message");
  assert.equal(textOf(whatsappUrl("  padded  ")), "padded");
  assert.equal(textOf(whatsappUrl("a\u0000b\u0007c\r\nd")), "abc\nd", "control characters dropped, line breaks kept");
});

test("text over 500 characters is cut to 500", () => {
  assert.equal(WHATSAPP_TEXT_MAX, 500);
  assert.equal(textOf(whatsappUrl("x".repeat(600)))!.length, 500);
  assert.equal(textOf(whatsappUrl("y".repeat(500))), "y".repeat(500), "exactly 500 is kept whole");
  // Characters, not UTF-16 units: an emoji is never split in half.
  const emoji = Array.from(textOf(whatsappUrl("🙂".repeat(600)))!);
  assert.equal(emoji.length, 500);
  assert.ok(emoji.every((c) => c === "🙂"));
  assert.equal(Array.from(cleanWhatsAppText("é".repeat(501))).length, 500);
});

test("WhatsApp links on pages carry the page: /whatsapp?from=/page", () => {
  assert.equal(whatsappHref("/contact"), "/whatsapp?from=/contact");
  assert.equal(whatsappHref("/services/nextjs-development"), "/whatsapp?from=/services/nextjs-development");
  assert.equal(whatsappHref("/"), "/whatsapp?from=/");
  assert.equal(whatsappHref(null), "/whatsapp");
  assert.equal(sourcePage("/contact?utm_source=x#form"), "/contact");
  for (const bad of ["", "contact", "https://evil.example/", "//evil.example", "/a b", "/<script>", `/${"a".repeat(100)}`]) {
    assert.equal(sourcePage(bad), "direct", bad);
  }
});

test("server-side consent follows the browser's rules", () => {
  const base = { mode: "notice" as const, respectGpc: true };
  assert.equal(serverMayTrack(base), true, "notice mode, no choice yet");
  assert.equal(serverMayTrack({ ...base, consent: "granted" }), true);
  assert.equal(serverMayTrack({ ...base, consent: "denied" }), false, "Opt out");
  assert.equal(serverMayTrack({ ...base, gpc: "1" }), false, "GPC honoured");
  assert.equal(serverMayTrack({ ...base, dnt: "1" }), false, "DNT honoured");
  assert.equal(serverMayTrack({ ...base, respectGpc: false, gpc: "1" }), true, "GPC ignored when the site doesn't respect it");
  assert.equal(serverMayTrack({ ...base, studioExcluded: "1", consent: "granted" }), false, "Studio browsers never count");
  assert.equal(serverMayTrack({ mode: "opt_in", respectGpc: false }), false, "opt-in needs a yes");
  assert.equal(serverMayTrack({ mode: "opt_in", respectGpc: false, consent: "granted" }), true);
  assert.equal(serverMayTrack({ mode: "off", respectGpc: false, consent: "denied" }), false);
});

test("GA client and session IDs come from the visitor's own cookies", () => {
  const cookies = parseCookies("a=1; _ga=GA1.1.1234567890.1712345678; _ga_SDRPJ7S980=GS2.1.s1765000000$o3$g1$t1765000100$j60$l0$h0; hj_analytics=granted");
  assert.equal(cookies.get("hj_analytics"), "granted");
  assert.equal(gaClientId(cookies.get("_ga")), "1234567890.1712345678");
  assert.equal(sessionCookieName("G-SDRPJ7S980"), "_ga_SDRPJ7S980");
  assert.equal(gaSessionId(cookies.get("_ga_SDRPJ7S980")), "1765000000");
  assert.equal(gaSessionId("GS1.1.1712345678.3.1.1712345999.0.0.0"), "1712345678");
  assert.equal(gaClientId("nonsense"), null);
  assert.equal(gaSessionId(undefined), null);
  assert.match(newClientId(1_700_000_000_000, () => 0.5), /^\d+\.1700000000$/);
});

test("the Measurement Protocol body: location, device, session and 100-character values", () => {
  assert.deepEqual(userLocation({ country: "ph", region: "07", city: "Cebu%20City" }), { country_id: "PH", region_id: "PH-07", city: "Cebu City" });
  assert.equal(userLocation({ country: "XX" }), undefined);
  const body = measurementBody({
    clientId: "1.2",
    sessionId: "1765000000",
    name: "whatsapp_click",
    params: { source_page: "/contact", page_location: `https://heyjohnry.com/${"p".repeat(150)}` },
    location: { country_id: "PH" },
    device: { category: "mobile" },
  });
  assert.equal(body.client_id, "1.2");
  assert.deepEqual(body.user_location, { country_id: "PH" });
  assert.deepEqual(body.device, { category: "mobile" });
  const [event] = body.events;
  assert.equal(event.name, "whatsapp_click");
  assert.equal(event.params.source_page, "/contact");
  assert.equal(event.params.session_id, "1765000000");
  assert.equal(event.params.engagement_time_msec, 1);
  assert.equal(String(event.params.page_location).length, 100);
});
