import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EMPTY_FIELDS,
  buildPayload,
  fileBaseName,
  isShortLink,
  normalizeUrl,
  parseBulkCsv,
  parseCsv,
  tagShortLink,
  type ContentFields,
  type ContentType,
} from "../src/lib/qr/content.ts";

const fields = (patch: Partial<ContentFields>): ContentFields => ({ ...EMPTY_FIELDS, ...patch });
const text = (type: ContentType, patch: Partial<ContentFields>) => {
  const p = buildPayload(type, fields(patch));
  assert.ok(p.ok, p.ok ? "" : p.error);
  return p.ok ? p.text : "";
};
const error = (type: ContentType, patch: Partial<ContentFields>) => {
  const p = buildPayload(type, fields(patch));
  assert.equal(p.ok, false);
  return p.ok ? "" : p.error;
};

test("links are completed and checked", () => {
  assert.deepEqual(normalizeUrl("heyjohnry.com/tools"), { ok: true, url: "https://heyjohnry.com/tools" });
  assert.equal(normalizeUrl("http://example.com").ok, true);
  for (const bad of ["", "javascript:alert(1)", "ftp://example.com", "localhost", "not a link"]) assert.equal(normalizeUrl(bad).ok, false, bad);
  const p = buildPayload("url", fields({ url: "example.com/menu" }));
  assert.deepEqual(p, { ok: true, text: "https://example.com/menu", link: true });
});

test("Wi-Fi: WPA3, hidden networks, no password, and special characters escaped", () => {
  assert.equal(text("wifi", { wifiSsid: "Studio", wifiPassword: "p@ss", wifiSecurity: "WPA" }), "WIFI:T:WPA;S:Studio;P:p@ss;;");
  assert.equal(text("wifi", { wifiSsid: "Studio", wifiPassword: "x", wifiSecurity: "SAE", wifiHidden: true }), "WIFI:T:SAE;S:Studio;P:x;H:true;;");
  assert.equal(text("wifi", { wifiSsid: "Café Guest", wifiSecurity: "nopass", wifiPassword: "ignored" }), "WIFI:T:nopass;S:Café Guest;;");
  assert.equal(text("wifi", { wifiSsid: 'a;b,c:d"e\\', wifiPassword: "1;2" }), 'WIFI:T:WPA;S:a\\;b\\,c\\:d\\"e\\\\;P:1\\;2;;');
  assert.match(error("wifi", { wifiSsid: "x" }), /password/);
  assert.match(error("wifi", {}), /network name/);
});

test("contacts: vCard with title, address and photo; MeCard", () => {
  const vcard = text("vcard", {
    contactName: "Maria Clara Santos",
    contactOrg: "Santos; Co",
    contactTitle: "Owner",
    contactPhone: "+63 (917) 123-4567",
    contactEmail: "maria@example.com",
    contactUrl: "example.com",
    contactAddress: "12 Rizal St, Cebu City",
    contactPhoto: "https://example.com/me.jpg",
  });
  assert.equal(
    vcard,
    [
      "BEGIN:VCARD",
      "VERSION:3.0",
      "N:Santos;Maria Clara;;;",
      "FN:Maria Clara Santos",
      "ORG:Santos\\; Co",
      "TITLE:Owner",
      "TEL;TYPE=CELL:+639171234567",
      "EMAIL:maria@example.com",
      "URL:https://example.com/",
      "ADR;TYPE=WORK:;;12 Rizal St\\, Cebu City;;;;",
      "PHOTO;VALUE=URI:https://example.com/me.jpg",
      "END:VCARD",
    ].join("\n"),
  );
  assert.equal(
    text("mecard", { contactName: "Maria Santos", contactPhone: "0917 123 4567", contactEmail: "m@example.com", contactOrg: "Shop" }),
    "MECARD:N:Santos,Maria;TEL:09171234567;EMAIL:m@example.com;NOTE:Shop;;",
  );
  assert.match(error("vcard", { contactPhoto: "javascript:x", contactName: "A" }), /Photo/);
});

test("messages, calls, maps and events", () => {
  assert.equal(text("email", { emailTo: "a@example.com", emailSubject: "Hi & bye" }), "mailto:a@example.com?subject=Hi%20%26%20bye");
  assert.equal(text("phone", { phone: "+63 917-123-4567" }), "tel:+639171234567");
  assert.equal(text("sms", { smsNumber: "0917 123 4567", smsMessage: "Order #12" }), "SMSTO:09171234567:Order #12");
  assert.equal(text("whatsapp", { waNumber: "+63 917 123 4567", waMessage: "Hello there" }), "https://wa.me/639171234567?text=Hello%20there");
  assert.equal(text("location", { locationQuery: "SM Seaside, Cebu" }), "https://www.google.com/maps/search/?api=1&query=SM%20Seaside%2C%20Cebu");
  assert.equal(text("location", { locationMode: "coords", locationLat: "10.2810", locationLng: "123.8810" }), "https://www.google.com/maps/search/?api=1&query=10.281%2C123.881");
  assert.match(error("location", { locationMode: "coords", locationLat: "91", locationLng: "0" }), /latitude/);

  const event = text("event", { eventTitle: "Launch, party", eventStart: "2026-12-31T19:00", eventLocation: "Cebu" });
  assert.equal(event, ["BEGIN:VEVENT", "SUMMARY:Launch\\, party", "DTSTART:20261231T190000", "DTEND:20261231T200000", "LOCATION:Cebu", "END:VEVENT"].join("\n"));
  assert.match(error("event", { eventTitle: "x", eventStart: "2026-12-31T19:00", eventEnd: "2026-12-31T18:00" }), /end after/);
});

test("app, file, social and payment links", () => {
  assert.equal(text("app", { appUrl: "https://apps.apple.com/app/id123" }), "https://apps.apple.com/app/id123");
  assert.equal(text("file", { fileUrl: "example.com/menu.pdf" }), "https://example.com/menu.pdf");
  assert.equal(text("social", { socialPlatform: "tiktok", socialHandle: "@heyjohnry" }), "https://www.tiktok.com/@heyjohnry");
  assert.equal(text("social", { socialPlatform: "instagram", socialHandle: "john.doe" }), "https://www.instagram.com/john.doe");
  assert.equal(text("social", { socialHandle: "facebook.com/heyjohnry" }), "https://facebook.com/heyjohnry");
  assert.match(error("social", { socialHandle: "bad name!" }), /Usernames/);
  assert.equal(text("payment", { payUser: "paypal.me/HeyJohnry", payAmount: "250", payCurrency: "php" }), "https://paypal.me/HeyJohnry/250PHP");
  assert.equal(text("payment", { payUser: "HeyJohnry" }), "https://paypal.me/HeyJohnry");
  assert.equal(text("payment", { payProvider: "link", payUrl: "https://example.com/pay/abc" }), "https://example.com/pay/abc");
  assert.match(error("payment", { payUser: "x", payAmount: "1,000" }), /amount/);
});

test("short links are recognised and tagged for QR scans", () => {
  assert.equal(isShortLink("https://heyjohnry.com/s/spring-sale"), true);
  assert.equal(isShortLink("https://heyjohnry.com/s/spring-sale?src=qr"), true);
  assert.equal(isShortLink("https://heyjohnry.com/tools"), false);
  assert.equal(isShortLink("https://evil.example/heyjohnry.com/s/x"), false);
  assert.equal(tagShortLink("https://heyjohnry.com/s/spring-sale"), "https://heyjohnry.com/s/spring-sale?src=qr");
});

test("download names come from the content", () => {
  const name = (type: ContentType, patch: Partial<ContentFields>) => fileBaseName(type, fields(patch), buildPayload(type, fields(patch)));
  assert.equal(name("url", { url: "https://heyjohnry.com" }), "qr-heyjohnry-com");
  assert.equal(name("url", { url: "https://www.example.com/Spring Menu/2026" }), "qr-example-com-spring-menu-2026");
  assert.equal(name("wifi", { wifiSsid: "Café Guest 5G", wifiPassword: "x" }), "qr-wifi-cafe-guest-5g");
  assert.equal(name("vcard", { contactName: "Maria Santos" }), "qr-contact-maria-santos");
  assert.equal(name("text", { text: "hello" }), "qr-text");
  assert.equal(name("url", { url: "" }), "qr-url");
});

test("bulk CSV: headers, quotes, bad rows, duplicates and the 500-row limit", () => {
  assert.deepEqual(parseCsv('a,"b, c","say ""hi"""\r\n1,2,3'), [
    ["a", "b, c", 'say "hi"'],
    ["1", "2", "3"],
  ]);
  const r = parseBulkCsv('\uFEFFname,url\nMenu,example.com/menu\n"Shop, main",https://example.com/shop\nMenu,https://example.com/menu-2\nBad,javascript:alert(1)\n,\nNo link,\n');
  assert.deepEqual(
    r.rows.map((x) => [x.line, x.name, x.url, x.file]),
    [
      [2, "Menu", "https://example.com/menu", "qr-menu"],
      [3, "Shop, main", "https://example.com/shop", "qr-shop-main"],
      [4, "Menu", "https://example.com/menu-2", "qr-menu-2"],
    ],
  );
  assert.deepEqual(r.errors.map((e) => e.line), [5, 7]);
  // A plain list of links works too, named after each link.
  assert.deepEqual(parseBulkCsv("example.com/a\nexample.com/b").rows.map((x) => x.file), ["qr-example-com-a", "qr-example-com-b"]);
  // Column order from the header.
  assert.equal(parseBulkCsv("url,name\nexample.com,Home").rows[0].name, "Home");
  const many = parseBulkCsv(Array.from({ length: 505 }, (_, i) => `r${i},https://example.com/${i}`).join("\n"));
  assert.equal(many.rows.length, 500);
  assert.equal(many.skipped, 5);
});
