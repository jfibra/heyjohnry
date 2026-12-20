# Changelog

Changes to the free tools on heyjohnry.com, newest first.

## 2026-12-20

### OG image generator: templates, uploads, Google Fonts, four sizes, link previews and meta tags
- 10 templates (Glow, the previous design, plus Minimal, Bold, Split, Photo, Centered, Editorial, Terminal, Quote and Frame), each laid out for wide and tall images; thumbnails in the picker. Choosing one sets its colors and fonts; background, second color, text and accent can be changed, with a warning below 4.5:1 text contrast (`src/lib/tools/og/render.ts`).
- Background photo (cover fit, adjustable tint) and logo upload (PNG, JPG, WebP, SVG, GIF, AVIF), read in the browser.
- 13 Google Fonts self-hosted with next/font (`preload: false`), downloaded only when chosen; no requests go to Google.
- Sizes: Open Graph / Facebook 1200×630, X 1200×675, LinkedIn 1200×627, Pinterest 1000×1500; PNG or JPG, or all four in a ZIP. Tall images get larger text and margins.
- Approximate link previews for Facebook, X, LinkedIn, Slack and WhatsApp, made from the current image.
- Meta tags (Open Graph and X card, with width, height and alt) as HTML or a Next.js metadata export, from page title, description, page URL, image URL and X username (`meta-tags.ts`).
- Titles now use the largest size that fits the space for the number of lines they need (`layoutCard`), so a short title isn't shrunk for lines it doesn't use; the 3-line, 30–68px default is unchanged.

### Color palette generator: harmonies, shade scales, color-blindness preview, share links and more exports
- Harmonies: Balanced (the previous behavior), Complementary, Analogous, Triadic, Tetradic, Split-complementary and Monochromatic. Choosing one rebuilds the unlocked swatches around the base color; Generate builds around the first locked color, or a random one (`src/lib/tools/palette/harmony.ts`).
- 50–950 shade scale for every color, made in OKLCH; the color keeps its exact value at the nearest step (`shades.ts`, `oklch.ts`). Click a shade to copy it.
- "Preview as" protanopia, deuteranopia, tritanopia or achromatopsia (Machado et al. 2009 matrices), with a message naming colors that look alike (OKLab distance below 0.08; `vision.ts`). Exports keep the real colors.
- Each color has an editable name for code (defaults to its hue family, such as blue or red). Exports: CSS variables, Tailwind v4 `@theme`, Tailwind v3 config, SCSS variables and map, W3C design tokens JSON, with or without shades; copy or download, plus a PNG swatch sheet (`export.ts`).
- Share links: the address holds `?colors=…&names=…&harmony=…` once the palette changes, and Copy share link copies it. Opening a link restores the palette.

### Image resizer: platform presets, percentages, batches with a ZIP, pica resampling
- Presets: Instagram post 1080×1350, square 1080×1080 and story 1080×1920, Facebook cover 1640×624, LinkedIn banner 1584×396, YouTube thumbnail 1280×720, X post 1600×900 and header 1500×500, Open Graph 1200×630, Full HD 1920×1080.
- Scale by percentage: 25/50/75/150/200% or any number typed.
- Batches of up to 50 images: one setting applies to all (a percentage, width or height keeps each image's shape; a preset or unlocked size gives every image that size; `dimsFor` in `src/lib/tools/resize-geometry.ts`). Each image keeps its own crop position and zoom. Download all as one ZIP, or only the image shown; remove single images or clear all.
- Raster images are resampled with pica (MIT, `mks2013` filter) in up to two Web Workers on an OffscreenCanvas, with its WebAssembly path allowed by the worker CSP rule; browsers whose workers can't draw fall back to the page (pica in plain JavaScript). SVGs are drawn on the page at the new size so they stay sharp. The compressor and resizer now share one worker pool (`src/lib/tools/image/worker-pool.ts`).
- The drop zone is keyboard-accessible and takes dropped files; AVIF input is accepted.

### Image compressor: AVIF, smaller PNGs, metadata removal, 50 files, ZIP and compare
- Save as JPG, WebP, AVIF or PNG. Browsers can't write AVIF from a canvas, so AVIF uses jSquash's libavif build (`@jsquash/avif`, Apache-2.0; single-threaded WebAssembly, 3.5 MB, loaded the first time AVIF is chosen). The worker's script (Turbopack's worker bootstrap) and the compressor pages get `'wasm-unsafe-eval'` in their Content-Security-Policy; other pages and scripts don't.
- PNG: "Reduce colors (smaller)" saves a palette PNG with up to 256 colors via UPNG.js (MIT; libimagequant was ruled out because it is GPL-3), keeping transparency; the quality slider sets the number of colors. On five real website screenshots it saved 59–85% at the default setting. "Lossless" keeps every pixel.
- Transparency: WebP, AVIF and PNG keep it. Saving a transparent image as JPG fills it with a color you pick (white by default) and shows a warning.
- Metadata: EXIF (camera details, date, GPS location), XMP, IPTC and comments are removed by default, byte for byte without re-encoding, including from originals that are kept; ICC color profiles stay. Photos are decoded upright, and a file that is kept as it is keeps a small EXIF block with only its rotation. "Keep photo metadata" copies the EXIF into a JPG saved as JPG, with the rotation reset (`src/lib/tools/image/meta.ts`).
- Up to 50 images at a time with a progress bar and the total saving; download one by one or all in a ZIP (names made unique); a before/after view with a draggable divider (arrow keys work too); remove single images.
- Compression runs in up to two Web Workers on an OffscreenCanvas, so the page stays responsive; browsers whose workers can't draw fall back to the page. A result that would be bigger than the original still keeps the original. AVIF input is accepted. The /100kb, /200kb and /1mb pages work as before, with their copy updated.

### JSON formatter: Tree view, JSON Schema, YAML and CSV, files up to 10 MB
- Output tabs: JSON, Tree, YAML, CSV and Schema. Input can be JSON, YAML or CSV. Numbers stay exactly as typed in every direction (`src/lib/tools/json/yaml.ts`, `csv.ts`).
- Tree view: open and close objects and lists, search keys and values (step through matches), click a row to see and copy its JSONPath (RFC 9535 style: `$.items[1].sku`, `$['first name']`). The parsed data stays in the worker and the page loads 100 rows at a time; lists over 100 items come in groups (`[0 … 99]`, `[0 … 9,999]`), so a 52,000-row file opens without drawing more than 100 rows per list.
- JSON Schema tab (drafts 4, 6, 7, 2019-09, 2020-12) with each problem's JSONPath. Uses `@cfworker/json-schema` (MIT) instead of ajv: ajv compiles schemas with `new Function`, which the site's Content-Security-Policy blocks (no `'unsafe-eval'`), in workers too. A `$ref` to another file isn't fetched.
- YAML via `yaml` (ISC), loaded only when reading YAML: anchors, aliases and merge keys expanded (alias bombs stop at 500,000 values), several documents become a list, `.inf`/`.nan` become null with a note. Writing YAML quotes anything a reader could misread (`yes`, `007`, dates).
- CSV: RFC 4180 with quoted cells and line breaks, comma/semicolon/tab detected, nested objects as dotted columns and back, `{"data": [...]}` uses the list, formula cells guarded with `'` (can be turned off), exported with a BOM for Excel.
- Open file or drag and drop, up to 10 MB. Parsing, converting, searching and schema checks run in a Web Worker (classic worker: Turbopack's bootstrap uses importScripts), falling back to the page if a worker can't start. Inputs over 1 MB show as a summary (Edit anyway), and the output box previews the first 195 KB; Copy and Export give everything. A 9 MB file: about 0.6 s to "Valid JSON", longest main-thread task about 0.3 s (was 3 s before the tree moved into the worker).
- New sample data (an order) replaces the old one, which listed ratings and uptime figures.

### UTM builder: GA4 channel preview, bulk mode, presets and history
- Shows the GA4 default channel a source and medium will count under (Email, Organic Social, Paid Search…), following Google's published rules in their listed order, case-insensitive, with a warning for Unassigned (`src/lib/tools/ga4-channels.ts`). Source and medium fields suggest values that GA4 recognises.
- Values are lowercased with spaces turned into underscores by default, with a note showing what changed; with that turned off, a warning flags capital letters that would split GA4 reports.
- Bulk mode: up to 500 links, one per line, with an optional per-line utm_content after a comma; copy all or download a CSV (cells that start like a spreadsheet formula are neutralised).
- Named presets and the 20 most recent links (added on Copy, Shorten or Make QR), saved in this browser's localStorage only.
- Shorten and Make QR open the link shortener and QR code generator with the tagged link filled in (`?url=`); the shortener now accepts `?url=` too, and still creates nothing until its button is pressed.
- Page title is now "UTM Builder for Google Analytics 4 (GA4): Free Campaign URL Builder", with new sections "How to use UTM links in GA4" and "HeyJohnry vs Google's Campaign URL Builder" (Google's builder checked against its public source code; no Google logo, and a note that HeyJohnry isn't affiliated with Google).

### Password generator: passphrases, PINs, entropy and a private checker
- Passphrase mode: 4 to 8 words from the EFF Long Wordlist (7,776 words, CC BY 3.0 US, loaded only when used), with a choice of separator, optional capitals and an optional number.
- PIN mode (4 to 12 digits), custom symbol lists (keyboard punctuation only), and Generate 10.
- The Security Rating now comes from entropy in bits (exact count for "at least one of each type"), shown with the average time to guess it at 10 billion/s, 10,000/s and 100 per hour.
- "Check a password you already use": zxcvbn-ts scores a typed password in the browser, with its crack times, warning and suggestions. The library loads only when someone types; nothing is sent, and the field has spellcheck and password-manager autofill turned off.

### JSON formatter: long numbers kept exactly, errors with line and column
- Fixed: 12345678901234567890 came back as 12345678901234567000. A new parser (`src/lib/tools/json/lossless.ts`) keeps every number exactly as written, and a notice lists numbers that JavaScript's JSON.parse would round.
- Errors give the line and column, show the line with a caret under the problem, highlight it in the input and offer Go to error. Specific messages for trailing commas, comments, single quotes, unquoted keys, leading zeros, True/False/None and JSON that ends early or has extra text after it.
- The output box is cleared when the input has an error, so stale results are never shown as current.
- The banner says "Valid JSON" (it used to say "Valid JSON Schema"), with lines, bytes, keys and depth. Duplicate keys are flagged.
- New Auto-fix button (comments, trailing commas, single quotes, bare keys, missing commas, NaN/Infinity and other non-JSON numbers), listing what it changed, and a Sort keys A–Z option.
- The /tools card no longer mentions a tree view, which the tool doesn't have yet.

### Password generator: every chosen character type, every time
- Fixed: in a test, 63 of 300 passwords were missing a selected type. Each password now gets one character from every selected set, fills the rest from all of them and is shuffled with Fisher–Yates; characters are drawn with rejection sampling, so none is more likely than another (`src/lib/tools/password.ts`).
- Fixed: all four character types could be unticked. The last one can't be turned off, and a note says "Pick at least one character type."
- Look-alike characters (I, l, 1, |, O, 0, o) were always silently removed; that is now an option, off by default.

### UTM builder: required fields and existing tags
- Fixed: a URL that already had utm_source=old kept it alongside the new one. Existing utm_ parameters (any case) are replaced, and a note lists each old and new value; other parameters and the #fragment are kept.
- Fixed: Copy worked with Source, Medium or Campaign empty. They are marked required, and Copy and Shorten stay disabled until all three are filled.
- Fields have proper labels, and an address that isn't a web URL shows an error.

### Color palette generator: invalid colors are reported
- Fixed: typing an invalid color such as zzz did nothing, silently. The input accepts 3, 4, 6 or 8-digit hex (with or without #), rgb(), rgba(), hsl(), hsla() and the 148 CSS color names, and explains what's wrong otherwise (for example "A hex color has 3, 4, 6 or 8 digits").

### Image compressor: never a bigger file
- Fixed: a 235 KB PNG saved as 80% JPG was offered at 436 KB. When the compressed copy would be larger, the original is kept and the card says "Already optimized, original kept", with the size the new version would have been.

### Image resizer: crop, fit or stretch
- Fixed: resizing 1600 × 900 to 1080 × 1080 stretched the picture. When the shape changes you choose Crop (default; drag or use the arrow keys to move the box, zoom up to 4×), Fit (padding in a chosen color, or transparent for PNG and WebP) or Stretch (`src/lib/tools/resize-geometry.ts`).
- While a preset is active it replaces the aspect-ratio lock, with a button to clear it; typing a size clears the preset.

### OG image generator: long titles fit
- Fixed: a 7-line title ran into the footer and the tagline disappeared. The title shrinks to fit and stops at three lines with an ellipsis, and space for a two-line tagline and the footer is reserved first (`src/lib/tools/og-layout.ts`). The category badge is sized to its text.

### Favicon generator: real favicon.ico and a complete package
- Fixed: the tool advertised an ICO but only made PNGs. One ZIP now has favicon.ico (16, 32 and 48 px), favicon.svg with an optional dark-mode variant, apple-touch-icon.png (180), icon-192.png, icon-512.png, a maskable icon-512, site.webmanifest and a README (`src/lib/tools/favicon.ts`).
- Make it from an emoji, 1 to 3 letters in four font styles, or an uploaded PNG, JPG, WebP or SVG (up to 5 MB, never uploaded); transparent backgrounds.
- Previews of a light and a dark browser tab and iPhone and Android home screens, and the modern four-tag HTML snippet.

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
