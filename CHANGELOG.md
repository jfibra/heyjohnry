# Changelog

Changes to the free tools on heyjohnry.com, newest first.

## 2026-12-20

### Tools directory: filtered cards always show
- Fixed: after picking a category on /tools (and /projects), the filtered cards could stay invisible, and cards could stay hidden after a fast scroll. The grid no longer reveals cards on scroll: they render visible, and after a category or search change only newly shown cards fade in, all fully visible within 400 ms.
- Picking a category while the filter bar is scrolled out of view brings the bar and the first row of results back into view.
- Site-wide scroll reveals no longer send content at opacity 0 from the server: everything shows without JavaScript, only content below the fold is hidden for its fade-in after the page loads, and reduced-motion visitors get no animation.
- Tool badges use a lighter red (#ff4d6a, 5.3:1 contrast instead of 4.3:1).
- Tests: every category on /tools and /projects, fast scrolling, JavaScript off, reduced motion and the scroll-back (`tests/e2e/reveal.spec.ts`).

### QR code generator: tracked vs static advice
- A note under the Tracked/Static switch: tracked codes count scans but rely on heyjohnry.com, so business cards, signs and anything printed to last years should be Static.
- The page title now says static codes never expire ("Free QR Code Generator With Logo – Static Codes Never Expire"), and the "Do these QR codes expire?" answer says tracked codes work only while their short link is active and the site is online.

### QR code generator: custom styles, center image, frames, tracked codes and bulk (phase 3)
- New SVG renderer (`src/lib/qr/`), drawn in the browser from the `qrcode` package's matrix: six dot styles, four corner marker borders and three marker centers, a quiet zone from 0 to 10 modules (warning below 2), and eight templates (Classic, Soft, Bubbles, Elegant, Brand red, Night, Ocean, Minimal) that stay editable. PNG is drawn from the same SVG.
- Settings moved into tabs beside the live preview (under it on phones): Content, Style, Colors, Center image, Frame, Download. Every picker is a radio group with drawn samples, arrow-key navigation, a visible focus ring and names such as "Dots: rounded"; Style, Colors and Center image each have a reset link.
- Colors: solid, linear or radial gradient dots (two stops, angle 0–360°), corner marker colors that follow the dots unless switched off, a background color or transparent, a validated hex field next to every picker and a swap button.
- Center image: upload a PNG, JPG, SVG or WebP up to 2 MB (click or drop; redrawn in a canvas and never uploaded, so SVG scripts can't run) or pick one of 13 original icons tinted with the dots color. Size 10–30%, padding, a square, rounded or circle background, and "Clear dots behind image". Adding an image locks error correction to High with a message, and removing it restores the earlier level.
- Frames: none, box with the label below or above, speech bubble, ticket, rounded badge, phone and banner, with call-to-action text (up to 30 characters, five presets), frame and text colors, three fonts and three sizes. Every download includes the frame.
- Scan check: after each change the code is drawn and read back with zxing-wasm in the browser, with a "Scans OK" or "Won't scan" badge. Contrast is measured on the weakest foreground color (every gradient stop and separate marker colors) against the background, or white when transparent. Below 4:1 it warns; below 2.5:1, or when the check can't read the code, downloads wait for "I tested this code with my phone". Light dots on a dark background get a one-click swap. Fixes light grey (#eeeeee) on white downloading with no warning.
- Tracked (recommended) or Static for links: Tracked creates a heyjohnry.com short link through `/api/shorten`, encodes it with `?src=qr` and shows its stats link once; Static writes the link straight into the code. Links that are already heyjohnry.com short links are tagged instead of shortened again. Fixed during testing: a tracked link created right after typing could be made for the previous text.
- New content types: SMS, WhatsApp, location (address or coordinates), calendar event, app store link, social profile, PDF or file link, payment link (PayPal.me or a pasted link) and MeCard. Wi-Fi adds WPA3, hidden networks and "No password"; vCard adds job title, address and photo URL.
- Downloads: PNG at 512, 1024, 2048 or 4096 px, SVG, and vector PDF (jsPDF + svg2pdf.js), all keeping a transparent background; file names come from the content (`qr-example-com-menu.png`); Copy PNG.
- Bulk: a CSV of up to 500 names and links becomes a ZIP of PNG (up to 1024 px) or SVG codes in the current style, with a `codes.csv` list. In Tracked mode short links are created one at a time within the shortener's rate limit (20 per 10 minutes), waiting when asked to.
- "Save my style" keeps the look in this browser (localStorage) and never the content; a center image is kept only if it's a PNG under 200 KB.
- GA4 events, sent only when the visitor's analytics choice allows them: `qr_style_change` (once per setting per session), `qr_image_added` (upload or icon), `qr_generate`, `qr_download` (format, size, image, frame, dots style, template), `qr_bulk` and `qr_scan_check_failed`.
- Performance: the first view is drawn on the server; the renderer and decoder load on the first interaction or 3.5 seconds after load, and the PDF and ZIP code only when used. The decoder's wasm file is self-hosted at `/vendor/zxing/` (cached for a year), and the QR page's CSP allows `'wasm-unsafe-eval'`.
- Page copy, How-to, features and FAQ rewritten (dot and corner shapes, logos, why error correction switches to High, transparent backgrounds, gradients, the scan check, file formats, bulk); the WebApplication JSON-LD gains a `featureList`; the /tools card lists the new features.
- New dependencies: `zxing-wasm`, `jspdf`, `svg2pdf.js`, `fflate`; `@resvg/resvg-js` for tests only.
- Tests: every dot × marker border × marker center combination, with and without a 25% center image, plus templates, gradients, frames and quiet zones, is drawn with resvg and read back with zxing (`tests/qr.test.ts`); content encoders and CSV parsing (`tests/qr-content.test.ts`); Playwright flows for styling and downloading, the low-contrast block, tracked codes, the keyboard, saved styles and bulk ZIPs (`tests/e2e/qr.spec.ts`).

### Link shortener: redirect page, click stats and reports (phase 2)
- `/s/<name>` now shows a 3-second redirect page instead of redirecting instantly: the destination's domain in large type with the full address below, a countdown, Go now and Cancel, and a footer link to the shortener and a "Report this link" link. Plain HTML with a ~2 KB inline script; a `<noscript>` refresh covers browsers without JavaScript. `noindex` in both the page and the `X-Robots-Tag` header, never cached.
- Non-Latin (punycode) and mixed-alphabet domains are shown decoded with a yellow "check the address" warning.
- Unknown, turned-off and expired links get a friendly 404 page; links flagged by Google Web Risk get a red warning page (410) with the destination as plain text, Back to safety and Report.
- Click-time safety: a link whose last Web Risk check is over 24 hours old is checked again when clicked; if it's now listed, the visitor sees the warning, the link is turned off and admins get a Studio notification.
- Link-preview fetchers and crawlers are redirected straight to the destination (so chat apps show its preview) and aren't counted.
- `?src=qr` marks QR scans. The redirect page sends one GA4 event, `short_link_redirect` (slug, source, destination_domain), only when the visitor's analytics choice allows it, without loading gtag.js.
- New `link_clicks` table: date, link or QR, referring site's host, country (from Vercel), device type. No IP addresses or user agents; rows older than 90 days are deleted by the daily cron.
- Reports (`link_reports`: reason and date only) from a form that works without JavaScript; one per visitor per link per day, same-site only. The third report turns the link off pending review and notifies admins.
- The private stats page now shows clicks per day for 30 days, link vs QR, top countries, devices and referring sites.
- The tool: optional "Add utm_source=heyjohnry to my link" (off by default; an existing utm_source is kept, the rest of the link is untouched), and a Make QR button that opens the QR code generator with the short link plus `?src=qr`.
- Copy, FAQ and the privacy policy describe the redirect page and what each click records.
- Playwright end-to-end tests (`npm run build && npm run test:e2e`) replace the earlier API-only script.
- Migration `20261220120000_short_link_clicks_reports.sql`.

### Link shortener
- Google Web Risk checking is on in production (`WEB_RISK_API_KEY` set in Vercel); the tool's guide and FAQ now say links on Google's malware, phishing and unwanted-software lists are refused.
- Migration `20261220090000_short_links_safety.sql` applied to production: 6 of 21 existing links turned off (3 pointing to other heyjohnry.com short links, 2 with reserved names, 1 to a private IP address). A copy of the table taken just before is kept in `backups.short_links_20261220`.
- Refuses destinations that aren't http or https (now a 400 with a message instead of a 500), IP addresses, private and local networks (checked by DNS, and again when connecting), other link shorteners, other heyjohnry.com short links (no more redirect loops or chains), and links with a user name or password in them.
- Follows a destination's redirects on the server (up to 5, within 5 seconds) and checks every address on the way.
- Checks the destination with Google Web Risk when `WEB_RISK_API_KEY` is set; flagged links are refused, and links checked while the key or the API is unavailable are marked "unchecked".
- Custom names: 2 to 50 letters, numbers, `-` and `_`, unique regardless of case. Invalid names are refused with a message instead of being silently changed; reserved names (admin, tools and every top-level page) return 409; a short list of offensive words is blocked.
- Random names come from a cryptographic source and are retried if taken.
- The API returns `{ slug, short_url, destination_url, created_at, stats_url }` and no longer exposes the internal id; the short URL no longer depends on the request's Origin header.
- New private stats page for each new link (`/s/<name>/stats?key=…`), shown once when the link is created.
- `/s/*` responses carry `X-Robots-Tag: noindex`. Short links that break the rules, or are marked unsafe, no longer redirect.
- Migration `20261220090000_short_links_safety.sql`: new columns (`risk_status`, `last_checked_at`, `stats_key`, `report_count`, `deactivated_reason`), names unique regardless of case, the table no longer readable with the public key, and older links that break the rules turned off with the reason recorded.
