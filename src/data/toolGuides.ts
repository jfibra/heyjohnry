/**
 * Help content shown under each free tool (never above it): intro, how-to
 * steps, features, optional extra sections, a visible FAQ and three related
 * tools. The FAQ strings are also the page's FAQPage JSON-LD, so they are
 * plain text. Intro, feature and section text may contain [anchor](/path)
 * links to pages on this site.
 *
 * Every statement must match what the tool really does (see each
 * src/app/(site)/tools/<slug>/*Tool.tsx). Server-only: no client component
 * imports this file.
 */
export interface GuideTable {
  /** Shown above the table and read out as its caption. */
  caption: string;
  head: string[];
  rows: string[][];
}

export interface ToolGuide {
  route: string;
  /** Heading of the intro block. */
  title: string;
  intro: string[];
  howToTitle: string;
  steps: string[];
  featuresTitle?: string;
  features?: { title: string; text: string }[];
  /** Extra sections; a table (plain text cells) renders after the paragraphs, then `after`. */
  sections?: { title: string; paragraphs: string[]; table?: GuideTable; after?: string[] }[];
  faqs: { q: string; a: string }[];
  related: { href: string; anchor: string; text: string }[];
  /** The WebApplication JSON-LD featureList. */
  featureList?: string[];
}

const compressorSizeLinks =
  "Working to a fixed limit? These pages open the compressor with the size already chosen: [compress an image to 100KB](/tools/image-compressor/100kb), [compress an image to 200KB](/tools/image-compressor/200kb) and [compress an image to 1MB](/tools/image-compressor/1mb).";

export const toolGuides: ToolGuide[] = [
  {
    route: "/tools/image-compressor",
    title: "About this free image compressor",
    intro: [
      "This free image compressor online makes JPG, PNG, WebP and AVIF files smaller without sending them anywhere. Your browser decodes each image and saves a new copy at the quality or file size you pick, in the background, so the page stays responsive even with 50 photos. The photos never leave your device, so it is safe to use for ID scans, client work and anything else you would rather not upload to a stranger's server.",
      "There are two ways to work. Choose a quality, and every image is saved at that setting: the quickest way to slim down photos for a website. Or choose a target size such as 100 KB or 1 MB when a form, job portal or email provider tells you exactly how big a file may be.",
    ],
    howToTitle: "How to compress an image online",
    steps: [
      "Pick a target file size (20 KB, 100 KB, 200 KB, 500 KB or 1 MB), or choose Set quality and move the slider.",
      "Choose the format to save as: JPG works almost everywhere, WebP and AVIF are smaller at the same quality, and PNG with Reduce colors suits screenshots and logos.",
      "Drop your images on the box, or click it to browse. You can add up to 50 at once.",
      "Check the new size on each card, and press its compare button to see the original and the compressed copy side by side.",
      "Download the images one by one, or all of them in a ZIP.",
      "Change the size, quality or format at any time: every image is compressed again with the new settings.",
    ],
    featuresTitle: "Features and when to use it",
    features: [
      {
        title: "Compress to an exact size",
        text: "With a target size, the tool searches for the highest quality that still fits, so you get the best-looking file under the limit rather than an over-squashed one. If even the lowest quality is too big, it reduces the dimensions step by step until the file fits.",
      },
      {
        title: "No upload, stays on your device",
        text: "Compression happens in your browser, in a Web Worker, with the Canvas API and, for AVIF, the libavif encoder compiled to WebAssembly. Your images are never uploaded or emailed, and no watermark is added — enter your email once to unlock downloads.",
      },
      {
        title: "Batch compression",
        text: "Add up to 50 photos at once. A progress bar counts them off, each card shows the before and after size and the final dimensions, and the total saving is shown above the list. Download them one by one or in a single ZIP.",
      },
      {
        title: "JPG, WebP, AVIF or PNG output",
        text: "Save as JPG for the widest support in upload forms and email, or as WebP or AVIF for the smallest files on your own website. AVIF is usually the smallest of all, and takes a little longer to make. WebP, AVIF and PNG keep transparency; JPG can't, so transparent areas are filled with a color you choose (white unless you pick another) and the page warns you.",
      },
      {
        title: "Smaller PNGs",
        text: "Reduce colors saves a PNG with at most 256 colors, picked to match the image, and keeps its transparency. Screenshots, logos and graphics often come out 60–80% smaller and look the same. The quality slider sets how many colors to use. Lossless keeps every pixel exactly.",
      },
      {
        title: "Before and after compare",
        text: "Drag the divider across an image, or move it with the arrow keys, to compare the original with the compressed copy before you download it.",
      },
      {
        title: "Never bigger than your original",
        text: "If a compressed copy would be larger than the file you added, which happens with small or already optimized images and simple graphics, the tool keeps your original and says so instead of offering the bigger file.",
      },
      {
        title: "Location data removed",
        text: "Camera details, GPS location, XMP and comments are removed by default, even from an original the tool keeps, and photos stay the right way up. Tick Keep photo metadata to keep them when a JPG is saved as JPG.",
      },
      {
        title: "When to use it",
        text: "Before uploading photos to a website or CMS, when an application form rejects a file as too large, before emailing pictures, or when a page speed report flags oversized images.",
      },
    ],
    sections: [{ title: "Compress to a common size", paragraphs: [compressorSizeLinks] }],
    faqs: [
      {
        q: "Are my images uploaded to a server?",
        a: "No. Your browser reads, compresses and saves each image on your own device. Nothing is sent to HeyJohnry or anyone else, and the images are cleared from memory when you close or reload the page.",
      },
      {
        q: "How does compressing to a target size work?",
        a: "The tool saves the image at a high quality first. If that is over the limit, it tries lower qualities and keeps the best one that fits. If even the lowest quality is too large, it reduces the width and height and tries again.",
      },
      {
        q: "Does 100 KB mean 100,000 or 102,400 bytes?",
        a: "The tool counts 1 KB as 1,000 bytes, so a file it makes under 100 KB is also under the limit on sites that count 1 KB as 1,024 bytes.",
      },
      {
        q: "Why couldn't my image reach the size I chose?",
        a: "Very large or detailed images, or tiny targets like 20 KB, sometimes can't fit even at the smallest quality and size the tool allows. The card says so and gives you the smallest version it made. Cropping the image first usually helps.",
      },
      {
        q: "Should I save as JPG, WebP or AVIF?",
        a: "Choose JPG when a form or a person will receive the file, because almost every system accepts it. For images on your own website, WebP and AVIF are smaller at the same quality and work in all current browsers; AVIF is usually the smallest. Choose PNG for screenshots, logos and graphics with sharp edges or transparency.",
      },
      {
        q: "How does it make PNG files smaller?",
        a: "With Reduce colors, it saves the PNG with at most 256 colors (fewer at a lower quality), chosen to match the image as closely as possible, and keeps the transparency. Screenshots, logos and graphics usually look the same and often shrink by 60–80%. Lossless keeps every pixel, so it can only remove metadata and wasted space.",
      },
      {
        q: "Why did the transparent background turn white?",
        a: "JPG can't store transparency, so transparent areas are filled with a background color: white unless you pick another next to the format buttons. To keep the transparency, save as WebP, AVIF or PNG instead.",
      },
      {
        q: "Will it remove the location data from my photos?",
        a: "Yes, by default. GPS location, camera details and date, XMP and comments are removed from every file it gives you, including originals it otherwise keeps as they are. The rotation is kept, so photos still show the right way up. To keep the metadata, tick Keep photo metadata: it is then copied over when a JPG is saved as JPG, and left in originals that are kept.",
      },
      {
        q: "Why does it say Already optimized, original kept?",
        a: "Compressing that file would have made it bigger, usually because it's small, already compressed, or a simple graphic such as a logo or screenshot that PNG stores very efficiently. Rather than give you a larger file, the tool keeps your original and shows the size the new version would have been.",
      },
      {
        q: "Is there a limit on file size or the number of images?",
        a: "You can add up to 50 images at a time; download them, clear the list, then add more. There is no fixed file size limit, but very large images use more memory, so on an older phone it is best to add a few at a time.",
      },
    ],
    related: [
      { href: "/tools/image-resizer", anchor: "Resize an image to exact pixels or KB", text: "Change the width and height, or cap the file size, before you upload." },
      { href: "/tools/og-image-generator", anchor: "Design a 1200×630 OG image", text: "Make the picture shown when your page is shared on social media." },
      { href: "/tools/favicon-generator", anchor: "Make a favicon and apple touch icon", text: "Get favicon.ico, an SVG favicon and the apple touch icon in one ZIP." },
    ],
  },
  {
    route: "/tools/image-resizer",
    title: "About this free image resizer",
    intro: [
      "This free image resizer online changes an image's width and height in pixels, by a percentage or to a social media preset, and can also keep the file under a size you set in KB or MB. It runs in your browser: photos are resampled on your device with pica, a high-quality resizing library, and saved from there, so nothing is uploaded and there is nothing to sign up for.",
      "Use pixel sizes when a website, template or social network asks for exact dimensions, and a percentage to shrink a set of photos evenly. Add a maximum file size when a form also has an upload limit, such as 200 KB for an application photo or 1 MB for an attachment. Add up to 50 images to resize them all at once and download a ZIP.",
    ],
    howToTitle: "How to resize an image in pixels, KB or MB",
    steps: [
      "Click the box and choose one or more images (up to 50): JPG, PNG, WebP, AVIF, SVG or another format your browser can open.",
      "Type a new width or height, scale by a percentage such as 50%, or tap a preset such as Instagram post (1080 × 1350). With the aspect ratio locked, the other side follows automatically, for each image's own shape.",
      "If the new size is a different shape from your image, choose Crop and drag the box over the part to keep, Fit to show the whole image with a border in a color you pick (or transparent), or Stretch.",
      "Pick the format to save as: PNG, JPG or WebP.",
      "Optionally, enter a maximum file size and choose KB or MB.",
      "Press Download Resized Image, or Download all as ZIP when you added several. The note under the button shows the final size.",
    ],
    featuresTitle: "Features and when to use it",
    features: [
      {
        title: "Exact pixels or a percentage",
        text: "Set any width and height up to 10,000 pixels, or scale by a percentage (25%, 50%, 75%, 150%, 200% or any number you type). The live preview shows the result before you save.",
      },
      {
        title: "Crop, fit or stretch",
        text: "When the new size has a different shape, nothing is stretched unless you ask. Crop (the default) lets you drag and zoom the area to keep, separately for each image in a batch; Fit shows the whole image with padding in any color or transparent; and Stretch fills the frame exactly. The aspect ratio lock keeps the original proportions.",
      },
      {
        title: "Social and web presets",
        text: "One tap sets an Instagram post (1080 × 1350), square (1080 × 1080) or story (1080 × 1920), a Facebook cover (1640 × 624), a LinkedIn banner (1584 × 396), a YouTube thumbnail (1280 × 720), an X post (1600 × 900) or header (1500 × 500), a link preview (1200 × 630) or Full HD (1920 × 1080).",
      },
      {
        title: "Batch resize with a ZIP",
        text: "Add up to 50 images and one setting resizes them all: a percentage or a width keeps each image's own shape, while a preset gives every image the same size. Download them together in one ZIP.",
      },
      {
        title: "Sharp results",
        text: "Photos are resampled with pica's filter, which resizes and sharpens in one pass and gives the same result in every browser, in a background worker so the page stays responsive. SVG files are drawn at the new size, so logos stay crisp however large you make them.",
      },
      {
        title: "Resize to a file size in KB or MB",
        text: "With a limit, JPG and WebP are saved at the best quality that fits. PNG has no quality setting, so a PNG is made smaller in pixels until it fits, and the note tells you the new size.",
      },
      {
        title: "Private by design",
        text: "Your images are processed on your device and never uploaded. The saved files contain only the picture, without the original's camera or location data.",
      },
      {
        title: "When to use it",
        text: "Preparing product photos for an online store, profile pictures for a portal with strict rules, banners for social media, or screenshots for documentation.",
      },
    ],
    faqs: [
      {
        q: "Is my image uploaded when I resize it?",
        a: "No. Resizing happens in your browser. The image stays on your device and nothing is stored.",
      },
      {
        q: "Can I resize many images at once?",
        a: "Yes. Add up to 50 images. The size you set applies to all of them: a percentage or a width keeps each image's shape, and a preset gives them all the same size. Press Download all as ZIP to save them together, or pick one and download it on its own.",
      },
      {
        q: "How do I resize an image by percentage?",
        a: "Tap 25%, 50%, 75%, 150% or 200%, or type any percentage in the Scale by percentage box. The width and height update to match, and with several images each is scaled from its own size.",
      },
      {
        q: "How do I resize an image to a size in KB?",
        a: "Set the width and height you need, choose JPG or WebP, type the limit (for example 200) under Maximum file size and pick KB. The tool saves the best quality that fits under that limit.",
      },
      {
        q: "What is the difference between resizing and compressing?",
        a: "Resizing changes the number of pixels, which makes the picture itself smaller. Compressing keeps the pixels but stores them more efficiently. For the smallest files, do both: resize to the size the image is shown at, then compress.",
      },
      {
        q: "Why did my PNG come out smaller than the dimensions I typed?",
        a: "A PNG can't be saved at a lower quality, so with a size limit the only way to shrink it is to reduce its dimensions. Choose JPG or WebP to keep your exact dimensions.",
      },
      {
        q: "How do I resize an image without stretching it?",
        a: "Keep the aspect ratio locked. When you need an exact shape such as 1080 × 1080, choose Crop to cut the image to that shape (drag the box to pick the part you keep) or Fit to add padding around it. Only Stretch changes the proportions.",
      },
      {
        q: "Will enlarging a small image make it sharper?",
        a: "No. Enlarging stretches the existing pixels, so the image gets bigger but not more detailed. Start from the largest original you have.",
      },
      {
        q: "What size should an image be for social media?",
        a: "The presets cover the common ones: 1080 × 1350 for an Instagram portrait post, 1080 × 1920 for stories, 1640 × 624 for a Facebook cover, 1584 × 396 for a LinkedIn banner, 1280 × 720 for a YouTube thumbnail, 1600 × 900 for an X post and 1200 × 630 for link previews. Networks change their recommendations from time to time, so check their help pages for the latest.",
      },
    ],
    related: [
      { href: "/tools/image-compressor", anchor: "Compress images to 100 KB or 1 MB", text: "Shrink file sizes in bulk without changing what the image shows." },
      { href: "/tools/og-image-generator", anchor: "Create a social share image", text: "Design a 1200×630 Open Graph card with your title and brand." },
      { href: "/tools/color-palette-generator", anchor: "Get a color palette from an image", text: "Find the dominant colors in a photo, logo or screenshot." },
    ],
  },
  {
    route: "/tools/qr-code-generator",
    title: "About this free QR code generator",
    intro: [
      "This free QR code generator makes codes for 15 kinds of content: a website or Google Form link, text, Wi-Fi, a contact card (vCard or MeCard), an email, a phone call or SMS, WhatsApp, a map location, a calendar event, an app store link, a social profile, a PDF or other file, and a payment link. Preview your design live in the browser with no watermark, then enter your email to download PNG, SVG, PDF or tracked stats.",
      "Links can be tracked or static. A tracked code opens a free heyjohnry.com short link, which counts scans, checks the destination with Google Web Risk and shows a 3-second redirect page before sending people on. A static code holds your link directly: nothing passes through a server, nothing is counted, and it never expires. Text, Wi-Fi, contacts and the other types that aren't links are always static, and what you type for them isn't sent anywhere.",
      "You can style the code with six dot shapes, separate shapes and colors for the three corner markers, solid or gradient colors and a transparent background; put your logo or one of 13 icons in the middle; and add one of eight frames with a call to action. Every change is read back by a QR decoder in your browser, so you know before you download whether the code scans.",
    ],
    featureList: [
      "15 content types: URL, text, Wi-Fi, vCard, MeCard, email, phone, SMS, WhatsApp, location, calendar event, app link, social profile, file link and payment link",
      "Tracked codes with private scan stats, or static codes that never expire",
      "Six dot styles, four corner marker borders and three corner marker centers",
      "Solid, linear and radial gradient colors, and transparent backgrounds",
      "Center logo upload or 13 built-in icons, with automatic High error correction",
      "Eight frames with call-to-action text",
      "In-browser scan check and contrast warnings",
      "PNG up to 4096 px, SVG and vector PDF downloads",
      "Bulk CSV to ZIP, up to 500 codes",
      "Save your style in your browser",
    ],
    howToTitle: "How to make a QR code",
    steps: [
      "On the Content tab, choose what the code should do and fill in the details. For links, pick Tracked to count scans or Static for a code that holds the link itself.",
      "On the Style tab, pick a template or set the dots, corner markers and white margin. Set the colors on the Colors tab.",
      "Add your logo or an icon on the Center image tab, and a frame with a call to action such as \"Scan for menu\" on the Frame tab.",
      "Check the badge under the preview. \"Scans OK\" means the code was read back; if it says it won't scan, raise the contrast, make the image smaller or use square markers.",
      "Download a PNG (512 to 4096 px), an SVG or a PDF, or copy the PNG, and test-scan it with your phone before you print.",
    ],
    featuresTitle: "Features and when to use it",
    features: [
      {
        title: "Dot and corner styles",
        text: "Six dot shapes (square, rounded, dots, classy, classy rounded and extra rounded), four corner marker borders and three marker centers, plus eight ready-made templates you can still adjust.",
      },
      {
        title: "Your logo in the middle",
        text: "Upload a PNG, JPG, SVG or WebP up to 2 MB, or pick one of 13 icons. Set its size, padding and background shape. The image stays in your browser, and error correction switches to High so the code still scans.",
      },
      {
        title: "Frames with a call to action",
        text: "Eight frames, from a simple box to a ticket, speech bubble, phone or banner, with your own text of up to 30 characters, your colors and one of three fonts. The frame is part of every download.",
      },
      {
        title: "Tracked or static",
        text: "Tracked codes count scans on a private stats page, separately from clicks on the same short link. Static codes need no server and never expire.",
      },
      {
        title: "PNG, SVG and PDF, one or 500 at a time",
        text: "PNG up to 4096 px, and SVG or vector PDF for print at any size; transparent backgrounds stay transparent. Upload a CSV of names and links to get up to 500 codes in one ZIP.",
      },
      {
        title: "A scan check before you print",
        text: "Every change is read back by a QR decoder in your browser, and the contrast between the dots and the background is measured. Codes that probably won't scan can only be downloaded after you confirm you tested one.",
      },
      {
        title: "When to use it",
        text: "Flyers, restaurant menus, product packaging, event badges, business cards, posters, table tents and feedback forms.",
      },
    ],
    sections: [
      {
        title: "Example: a QR code for a Google Form",
        paragraphs: [
          "Say you want people at an event to fill in a feedback form. Open the form in Google Forms and click Send. Choose the link tab, tick Shorten URL and copy the forms.gle link.",
          "Paste the link into the Website URL field above. Choose Static if the code should hold the form's address itself, or Tracked to see how many people scanned it. Add a frame that says \"Scan to give feedback\", download the PNG and put it on a slide or a printed card. A static code works for as long as the form accepts responses.",
          "Already made a short link with the [free link shortener](/tools/link-shortener)? Press its Make QR button: the code it opens here counts scans separately from clicks on the link.",
        ],
      },
      {
        title: "Keeping a styled code scannable",
        paragraphs: [
          "Phone cameras look for dark dots on a light background, three square-ish corner markers and a clear margin around the code. Rounded dots, circle markers, gradients and a logo all work, as long as the dots stay clearly darker than the background: aim for a contrast of at least 4:1, measured on the lightest color you use.",
          "Keep a white margin (the quiet zone) of at least 2 modules, keep the center image at 30% of the width or less, and avoid light dots on a dark background, which many phones can't read. Then print a test copy at the size you'll use and scan it with a phone or two.",
        ],
      },
    ],
    faqs: [
      {
        q: "Do these QR codes expire?",
        a: "Static codes don't: the content is stored in the code itself, so it works for as long as the link or details inside it are valid. Tracked codes rely on heyjohnry.com: they open a short link, so they work only while that link is active and the site is online. A short link is turned off if Google Web Risk flags its destination or it's reported as harmful three times. For business cards, signs or anything printed to last years, choose Static.",
      },
      {
        q: "Can I track how many people scan my code?",
        a: "Yes, with Tracked. The code opens a heyjohnry.com short link tagged as a QR scan, and its private stats page shows scans per day for the last 30 days, link clicks and QR scans separately, and the top countries and devices. The stats link is shown once, so save it. Static codes can't be counted, because scans don't pass through any server.",
      },
      {
        q: "How do I change the dot and corner shapes?",
        a: "Open the Style tab. Pick one of six dot styles, then the corner markers: the border (square, rounded, extra rounded or circle) and the center (square, rounded or circle). Each choice shows a small drawing, and the preview updates at once. Templates set the shapes and colors in one click, and you can change any of them afterwards.",
      },
      {
        q: "Can I add a logo or an image to the middle?",
        a: "Yes. On the Center image tab, upload a PNG, JPG, SVG or WebP up to 2 MB, or pick one of 13 icons. You can set the size (10 to 30% of the width), the padding and a square, rounded or circle background behind it. The image never leaves your browser, and SVG files are redrawn as a plain picture first, so nothing inside them can run.",
      },
      {
        q: "Why does error correction switch to High when I add an image?",
        a: "The image covers part of the code. High (H) error correction stores enough backup data to rebuild about 30% of the code, so phones can still read it. It stays on High while the image is there and goes back to your earlier choice when you remove it.",
      },
      {
        q: "Can I make a QR code with a transparent background?",
        a: "Yes. On the Colors tab, turn on Transparent; PNG, SVG and PDF downloads keep it. Put the code on a light surface: scanners need dark dots on a light background, so the contrast check measures it against white.",
      },
      {
        q: "Do gradients affect scanning?",
        a: "They can. A gradient is only as readable as its lightest color, so the contrast check uses the weakest color in the gradient (and in the corner markers, if they have their own colors). It warns below 4:1, and below 2.5:1 downloads pause until you confirm you tested the code with your phone.",
      },
      {
        q: "Is the \"Scans OK\" badge a guarantee?",
        a: "No. After each change the code is drawn and read back by a QR decoder in your browser, which catches most problems. Cameras, lighting, print size and paper vary, so always test the printed code with a phone before printing many copies.",
      },
      {
        q: "Should I download a PNG, SVG or PDF?",
        a: "PNG is best for screens, documents and social posts; choose 2048 or 4096 px for large prints. SVG and PDF are vector files that stay sharp at any size, which makes them the better choice for print shops and large signs.",
      },
      {
        q: "Can I make many QR codes at once?",
        a: "Yes. On the Download tab, upload a CSV with two columns, name and url, of up to 500 rows. Every code gets your current style and you get one ZIP of PNG or SVG files with a list of the codes. In Tracked mode, short links are created at up to 20 every 10 minutes, so large batches take a while.",
      },
      {
        q: "How do I make a QR code for a Google Form?",
        a: "In Google Forms, click Send, choose the link tab, tick Shorten URL and copy the link. Paste it into the Website URL field and download your code.",
      },
      {
        q: "Do I need to sign up or pay?",
        a: "No account or password is required, and no watermark is added. Designing and previewing is free; enter your email once to download files or create tracked QR codes.",
      },
    ],
    related: [
      { href: "/tools/link-shortener", anchor: "Shorten a link with a custom name", text: "Make a short, readable link that counts clicks, then put it in your QR code." },
      { href: "/tools/utm-builder", anchor: "Add UTM tracking for GA4", text: "Tag the link in a printed QR code so visits show up in Google Analytics." },
      { href: "/tools/color-palette-generator", anchor: "Pick brand colors for your QR code", text: "Build a palette and check contrast before you choose QR colors." },
    ],
  },
  {
    route: "/tools/link-shortener",
    title: "About this custom name URL shortener",
    intro: [
      "This custom name URL shortener turns a long address into a short heyjohnry.com/s/ link. It works as a free custom link maker: give the link a name that people can read and remember, like heyjohnry.com/s/spring-sale, or leave the name empty to get a random six-character one. Enter your email to generate the link and receive your private stats link in your inbox.",
      "Unlike the other tools here, a short link has to be stored so it can send people on. Saved with each link: the name, the destination URL, the date it was created, the total number of clicks, the result of its safety check, the number of reports and a private key for its stats page. Each click is recorded with only its date and time, whether it came from the link or its QR code, the referring website's name, the country (from the hosting network) and the device type (phone, tablet or computer). No IP addresses or browser details are kept, and click details are deleted after 90 days; the total stays with the link. To prevent abuse, creating links is rate-limited with a short-lived key derived from your connection, which is kept in server memory and never written to the database. The site's general analytics are described in the [privacy policy](/privacy).",
    ],
    howToTitle: "How to make a custom short link",
    steps: [
      "Paste the long URL you want to share into Destination URL.",
      "Type a custom name if you want one. Use letters, numbers, hyphens and underscores, with no spaces; the preview shows your final link.",
      "Click Shorten URL. If the name is taken or reserved, try another.",
      "Copy the short link, test it, or press Make QR to turn it into a QR code whose scans are counted separately.",
      "Save the private stats link shown with your new link: it shows clicks per day for 30 days, link versus QR code, countries and devices. You can also enter the link under How many clicks? at any time to see its total.",
    ],
    featuresTitle: "Features and when to use it",
    features: [
      {
        title: "Custom names",
        text: "A readable name tells people where a link goes and is easy to say out loud, print on a flyer or type from a slide. Names are lowercase and 2 to 50 characters long.",
      },
      {
        title: "Click stats you can check",
        text: "Every click adds one to the link's counter, and its private stats page shows the last 30 days: clicks per day, link versus QR code, top countries and devices. There's no dashboard or login.",
      },
      {
        title: "A QR code in one click",
        text: "Make QR sends the short link to the [QR code generator](/tools/qr-code-generator), tagged so its scans show up separately in your stats. Shorter links make simpler QR codes that scan more easily.",
      },
      {
        title: "A short, safe redirect page",
        text: "Clicks pass through a short heyjohnry.com redirect page that checks the link for safety and counts the click, shows where it goes, then opens it after 3 seconds. No adverts.",
      },
      {
        title: "When to use it",
        text: "Social media bios, printed materials, podcasts and videos where people must type the link, text messages, and anywhere a long tracking URL looks messy.",
      },
    ],
    sections: [
      {
        title: "Which links can't be shortened",
        paragraphs: [
          "Short links are a favourite way to hide where a link really goes, so some destinations are refused: anything that isn't an http or https address, IP addresses and private or local networks, other link shorteners and other heyjohnry.com short links, links with a user name or password in them, and links that redirect more than five times.",
          "Before a link is saved, this site requests the address once from its server, without loading the page, to see where any redirects lead, and checks each of those addresses the same way. The address you enter and the one it finally lands on are also checked against Google Web Risk, Google's lists of known malware, phishing and unwanted-software sites, and links on those lists are refused. Short links that break these rules are turned off.",
          "Links are checked against Google Web Risk again when they're clicked, at most once a day. If a destination has been listed since, visitors see a warning instead of being sent there, and the link is turned off. Anyone can report a link from its redirect page; a link reported three times is turned off until it has been reviewed.",
        ],
      },
      {
        title: "What people see when they click",
        paragraphs: [
          "Clicks pass through a short heyjohnry.com redirect page that checks the link for safety and counts the click. It shows the destination's domain in large type with the full address below, counts down 3 seconds and then opens the page. Visitors can go straight away, cancel, or report the link. If the address uses non-Latin or look-alike characters, a yellow warning asks them to check it's the site they expect.",
          "Because visitors pass through heyjohnry.com, the site you link to sees them as coming from heyjohnry.com. To label these visits in your own analytics, tick Add utm_source=heyjohnry when you make the link (a link that already has a utm_source keeps its own), or tag the long address with the [UTM builder](/tools/utm-builder) first. Link previews in most chat apps and social networks still show your page's own title and image.",
        ],
      },
      {
        title: "How to pick a good custom link name",
        paragraphs: [
          "Keep it short enough to say out loud: two or three words joined by hyphens, such as open-house or summer-menu, are easier to remember and to type than one long word. Capital letters are turned into lowercase, so you don't need to worry about how people type them on a poster.",
          "Name the link after what people get, not after the date or the campaign code. If you need to know which post or ad a visitor came from, put that in the long address with the [UTM builder](/tools/utm-builder) first, then shorten the tagged link. The custom name stays clean and your analytics still get the detail.",
        ],
      },
    ],
    faqs: [
      {
        q: "Is this custom link maker free?",
        a: "Yes. Making a short link, choosing its name and checking its clicks are all free, and you don't need an account.",
      },
      {
        q: "Can I use my own domain for the short links?",
        a: "Not with this tool. Every short link starts with heyjohnry.com/s/, followed by the name you choose.",
      },
      {
        q: "What does this link shortener store?",
        a: "With each link: the short name, the destination URL, the date it was created, the total clicks, the result of its safety check, the number of reports, the email used to create it and a private key for its stats page. With each click: the date and time, link or QR code, the referring website's name, the country and the device type. IP addresses and browser details are not stored, and click details are deleted after 90 days.",
      },
      {
        q: "Can I choose my own short link name?",
        a: "Yes. Type it in the Custom name field. Use letters, numbers, hyphens or underscores, between 2 and 50 characters, with no spaces; capital letters become lowercase. If the name has other characters, is reserved (such as admin or tools) or is already taken, you'll be asked to choose another.",
      },
      {
        q: "Why was my link refused?",
        a: "Links to IP addresses, private or local networks, other link shorteners or other heyjohnry.com short links are refused, as are links with a user name or password in them, links that redirect more than five times and addresses that aren't http or https. Use the full, final address of the page instead. Links that Google Web Risk lists as malware, phishing or unwanted software are refused too.",
      },
      {
        q: "What is the private stats link?",
        a: "A page that shows your short link's clicks per day for the last 30 days, how many came from its QR code, the top countries, devices and referring sites, and its total since it was created. It's shown once, when you create the link, and only people with its address can open it, so save it somewhere safe.",
      },
      {
        q: "Why is there a 3-second page before my link opens?",
        a: "Clicks pass through a short heyjohnry.com redirect page that checks the link for safety and counts the click. It shows people where the link goes before they get there, so a short link can't hide a dangerous destination, and it lets them cancel or report it. There are no adverts on it.",
      },
      {
        q: "How do I see how many clicks my link got?",
        a: "Enter the short link or its name in the How many clicks? box and press Check. It shows the total number of clicks since the link was created.",
      },
      {
        q: "Do short links expire?",
        a: "Links are created without an expiry date.",
      },
      {
        q: "Can I edit or delete a short link?",
        a: "Short links can't be edited from this page after they are created. If the destination changes, create a new short link.",
      },
      {
        q: "Can other people see where my link goes?",
        a: "Yes. The redirect page shows the destination's full address before sending anyone there, so don't shorten private links such as password reset or document sharing links.",
      },
    ],
    related: [
      { href: "/tools/qr-code-generator", anchor: "Turn your short link into a QR code", text: "Styled QR codes with your colors, logo and a frame, in PNG, SVG or PDF." },
      { href: "/tools/utm-builder", anchor: "Build a UTM campaign URL for GA4", text: "Tag the long URL first, then shorten it for sharing." },
      { href: "/tools/og-image-generator", anchor: "Design the preview image for your links", text: "Make the 1200×630 card people see when a link is shared." },
    ],
  },
  {
    route: "/tools/json-formatter",
    title: "About this JSON formatter and validator",
    intro: [
      "Paste JSON into this JSON formatter and validator to check that it is valid and make it readable. It indents nested objects and arrays, points to the line and column of any syntax error, can repair common mistakes such as trailing commas and comments, and can minify JSON back to a single line for production or for pasting into a config value.",
      "It also reads YAML and CSV, shows your data as a tree you can search and copy paths from, checks it against a JSON Schema, and converts it to YAML or CSV. Open or drop a file up to 10 MB; the work happens in a background thread, so the page stays responsive.",
      "Everything runs in your browser. Your data is not uploaded, logged or stored, so you can use it with API responses, configuration files and payloads that contain customer details. (If you ever paste a secret key somewhere you don't control, rotate it.) Numbers are copied exactly as written, so long IDs keep every digit, in every format.",
    ],
    howToTitle: "How to format and validate JSON",
    steps: [
      "Paste or type your JSON into the input box, or click Open file (or drop a file on the box). For YAML or CSV, pick YAML or CSV above the box first; files are recognized by their extension.",
      "Click Beautify (2 Spaces) or Beautify (4 Spaces) to validate and indent it, or Minify (1 Line) to remove all whitespace. Tick Sort keys A–Z to put every object's keys in order.",
      "If the input is invalid, the error shows the line and column with the spot marked. Fix it (Go to error jumps there), or click Auto-fix to repair trailing commas, comments, single quotes and unquoted keys.",
      "Use the tabs above the result to see it as JSON, a Tree, YAML or CSV, or to check it against a JSON Schema.",
      "Copy the result or export it as a .json, .yaml or .csv file.",
    ],
    featuresTitle: "Features and when to use it",
    features: [
      {
        title: "Validation with clear errors",
        text: "Invalid JSON is caught as soon as you format it. The message names the line and column, shows that line with a marker under the problem, and highlights it in the input. Duplicate keys are flagged too.",
      },
      {
        title: "Auto-fix common mistakes",
        text: "Auto-fix removes comments and trailing commas, turns single quotes into double quotes, quotes bare keys, adds missing commas and replaces NaN and Infinity with null, then lists what it changed.",
      },
      {
        title: "Long numbers kept exactly",
        text: "Numbers are copied character for character, so an ID like 12345678901234567890 doesn't turn into 12345678901234567000. A notice tells you when your JSON has numbers that JavaScript code would round.",
      },
      {
        title: "Beautify or minify",
        text: "Pretty-print with 2 or 4 spaces for reading and code reviews, or minify to the smallest valid JSON for network payloads and environment variables.",
      },
      {
        title: "Tree view with search and JSONPath",
        text: "Open and close objects and lists, search every key and value, and step through the matches. Click any row to see its JSONPath (such as $.items[1].sku) and copy it for code, tests or a jq-style query. Long lists come in groups of 100, so even a 10 MB file opens at once.",
      },
      {
        title: "JSON Schema check",
        text: "Paste a JSON Schema (drafts 4, 6, 7, 2019-09 or 2020-12) and see every place your data doesn't match, each with its JSONPath and the rule it breaks.",
      },
      {
        title: "JSON, YAML and CSV, both ways",
        text: "Turn JSON into YAML or CSV, or read YAML and CSV into JSON. YAML anchors and merge keys are expanded; CSV handles quoted cells, line breaks inside cells, and comma, semicolon or tab separators. Nested objects become dotted columns (address.city) and back again.",
      },
      {
        title: "Files up to 10 MB",
        text: "Open or drop a file up to 10 MB. Formatting, converting and searching run in a Web Worker, a background thread, so the page doesn't freeze.",
      },
      {
        title: "Quick stats",
        text: "See the number of lines, the size in bytes, the number of keys and the nesting depth at a glance.",
      },
      {
        title: "Private: nothing is uploaded",
        text: "Parsing, conversion and schema checks happen on your device. Close the tab and the data is gone.",
      },
      {
        title: "When to use it",
        text: "Debugging API responses, checking webhook payloads, tidying package.json or tsconfig files, reviewing data exports, and preparing examples for documentation.",
      },
    ],
    sections: [
      {
        title: "The most common JSON errors",
        paragraphs: [
          "Most invalid JSON comes from habits that JavaScript allows but JSON doesn't: a trailing comma after the last item, single quotes instead of double quotes, keys without quotes, comments, and values like undefined or NaN. Line breaks and double quotes inside a string must also be escaped.",
          "If you copied JSON from a document or a chat app, look for curly “smart” quotes. They look like straight quotes but are not valid JSON.",
        ],
      },
    ],
    faqs: [
      {
        q: "Is my JSON sent to a server?",
        a: "No. The JSON is parsed in your browser, so the data never leaves your device and nothing is saved.",
      },
      {
        q: "What does a JSON validator check?",
        a: "That the text follows the JSON standard: double-quoted keys and strings, no trailing commas, no comments, and only valid values (strings, numbers, true, false, null, objects and arrays).",
      },
      {
        q: "Why does my JSON fail with an unexpected token error?",
        a: "Usually because of a trailing comma, single quotes, an unquoted key, a comment or a smart quote copied from a document. The error shows the line and column where parsing stopped, and Auto-fix can repair most of these.",
      },
      {
        q: "What is the difference between formatting and minifying JSON?",
        a: "Formatting adds line breaks and indentation so people can read it. Minifying removes all unnecessary whitespace so the file is as small as possible. Both contain exactly the same data.",
      },
      {
        q: "Should I indent JSON with 2 or 4 spaces?",
        a: "Either is valid. Two spaces is common in JavaScript projects; use whatever your codebase or team already uses.",
      },
      {
        q: "Can formatting change my data?",
        a: "No. Keys, values and their order stay the same (unless you tick Sort keys A–Z), and numbers are copied exactly as written, so long IDs keep every digit. If your JSON has numbers that JavaScript would round, the tool tells you, so you can check the code that reads them.",
      },
      {
        q: "How do I convert JSON to CSV?",
        a: "Paste the JSON and open the CSV tab. A list of objects becomes one row per object, with a column for every key; nested objects become dotted columns such as address.city, and lists inside a row are written as JSON text. If the JSON is an object holding a list (like {\"data\": [...]}), that list is used. Cells that start with =, +, - or @ get a leading apostrophe so spreadsheets don't run them as formulas; you can turn that off.",
      },
      {
        q: "Can I convert YAML to JSON, or JSON to YAML?",
        a: "Yes. Pick YAML above the input to read YAML (anchors, aliases and merge keys are expanded, and several documents become a list), or open the YAML tab to write JSON as YAML. Strings that YAML could misread, such as yes, no or 007, are quoted so they stay strings.",
      },
      {
        q: "How do I validate JSON against a schema?",
        a: "Open the Schema tab, paste your JSON Schema (or try the example), and click Check against schema. Each problem lists the JSONPath of the value and the rule it breaks. The draft is read from the schema's $schema; without one, 2020-12 is used. A $ref to another file isn't fetched, so put shared parts under $defs.",
      },
      {
        q: "What is a JSONPath?",
        a: "An address for one value inside a JSON document: $ is the whole document, .name or ['first name'] picks a key, and [0] picks a list item. So $.items[1].sku is the sku of the second item. Click a row in the Tree view to see its path, then copy it.",
      },
      {
        q: "How large a JSON file can it handle?",
        a: "Up to 10 MB. Big files are processed in a background thread, the input is shown as a summary instead of a huge text box (you can still edit it), and the output box previews the first 195 KB while Copy and Export give you all of it.",
      },
    ],
    related: [
      { href: "/tools/password-generator", anchor: "Generate a strong random secret", text: "Create passwords and API secrets with your browser's secure random numbers." },
      { href: "/tools/utm-builder", anchor: "Build campaign URLs with clean query strings", text: "Add correctly encoded UTM parameters to any link." },
      { href: "/tools/color-palette-generator", anchor: "Export a color palette as CSS or Tailwind tokens", text: "Turn a palette into code you can paste into a project." },
    ],
  },
  {
    route: "/tools/color-palette-generator",
    title: "About this color palette generator",
    intro: [
      "This color palette generator gives you five colors that work together: at random, around a hex code you already use, or from the colors in an image. Pick a color harmony (complementary, analogous, triadic, tetradic, split-complementary or monochromatic), lock the swatches you like and generate again to replace the rest.",
      "Every color gets a 50–950 shade scale, a WCAG contrast check against white and black text, and a preview of how it looks with color blindness. Export the palette as CSS variables, a Tailwind v4 @theme block, a Tailwind v3 config, SCSS, JSON design tokens or a PNG, and share it with a link. Everything runs in your browser; images are never uploaded.",
    ],
    howToTitle: "How to create a color palette",
    steps: [
      "Choose a harmony, such as Complementary or Triadic. Balanced mixes a dark shade, a neighbor, the complement and a light tint.",
      "Enter your brand color under Start from a color (a hex code, rgb(), hsl() or a name such as teal) and click Build, or click Generate New Palette (or press the space bar) for a random one.",
      "To match a photo, logo or screenshot, click Choose a photo, logo or screenshot under Palette from an image.",
      "Lock the colors you want to keep with the padlock, then generate again: the rest are rebuilt around your first locked color.",
      "Rename the colors for your code, check the shade scales and the color-blindness preview, then click Export for CSS, Tailwind, SCSS, JSON or a PNG, or Copy share link.",
    ],
    featuresTitle: "Features and when to use it",
    features: [
      {
        title: "Color harmonies",
        text: "Complementary (180°), analogous (30° steps), triadic (120°), tetradic (90°), split-complementary (150° and 210°) and monochromatic palettes, built from your color by turning its hue while keeping its saturation and lightness.",
      },
      {
        title: "50–950 shade scales",
        text: "Each color gets eleven shades, from near white (50) to near black (950), made in the OKLCH color space so the steps look even. Your color keeps its exact value at the step closest to its lightness, as in Tailwind's own palette.",
      },
      {
        title: "Color-blindness preview",
        text: "See the palette as people with protanopia, deuteranopia, tritanopia or achromatopsia see it (Machado et al. 2009 model). The tool names any two colors that become hard to tell apart, so you know where to add labels or icons.",
      },
      {
        title: "Color palette from an image or a hex code",
        text: "The image option shrinks your picture in the browser and finds its five dominant colors. The hex option accepts hex, rgb(), hsl() and CSS color names, and says what is wrong if a value isn't a color.",
      },
      {
        title: "WCAG contrast checker",
        text: "Every swatch is tested against white and black text with the WCAG 2 formula and marked AAA (7:1), AA (4.5:1), AA Large (3:1) or Fail.",
      },
      {
        title: "Exports and share links",
        text: "CSS custom properties, Tailwind v4 @theme, Tailwind v3 config, SCSS variables with a map, W3C design tokens (JSON) and a PNG swatch sheet, with or without the shades. The address bar always holds a link to the current palette.",
      },
      {
        title: "When to use it",
        text: "Starting a brand or website theme, matching a slide deck to a product photo, choosing accessible button and background colors, or handing a palette to a developer as tokens.",
      },
    ],
    faqs: [
      {
        q: "What is the difference between complementary, analogous and triadic colors?",
        a: "Complementary colors sit opposite each other on the color wheel (180° apart) and give strong contrast. Analogous colors are neighbors (here 30° apart) and feel calm. Triadic colors are three hues spaced evenly (120° apart). Tetradic uses four hues 90° apart, and split-complementary uses the two colors beside the complement.",
      },
      {
        q: "How do I get Tailwind shades (50–950) for my brand color?",
        a: "Enter your color under Start from a color and click Build. The Shade scales section shows eleven steps for each color. Click Export, choose Tailwind v4 (an @theme block) or Tailwind v3 (a colors object for tailwind.config.js) and keep Include shades 50–950 ticked.",
      },
      {
        q: "How do I check a palette for color blindness?",
        a: "Choose a type under Preview as. The swatches and shades change to a simulation, and a message names any colors that look alike. Your exports always keep the real colors.",
      },
      {
        q: "How do I get a color palette from an image?",
        a: "Under Palette from an image, choose a photo, logo or screenshot. The tool finds its five dominant colors and fills the unlocked swatches, most common first. The image stays on your device.",
      },
      {
        q: "What do the AA and AAA contrast labels mean?",
        a: "They are WCAG 2 levels for text contrast. AA needs at least 4.5:1 for normal text, AAA needs 7:1, and AA Large needs 3:1 for large text (about 18pt, or 14pt bold). Fail means the pair is below 3:1.",
      },
      {
        q: "How do I share or save a palette?",
        a: "The page address updates as you work, so bookmark it or click Copy share link. Anyone who opens the link sees the same colors, names and harmony. Nothing is stored on a server.",
      },
      {
        q: "Are my images uploaded?",
        a: "No. Images are read with a canvas in your browser. Nothing is uploaded or stored.",
      },
    ],
    related: [
      { href: "/tools/qr-code-generator", anchor: "Make a branded QR code in your colors", text: "Use your palette for a QR code with your logo in the centre." },
      { href: "/tools/og-image-generator", anchor: "Design a social share image", text: "Create a 1200×630 card for links shared on social media." },
      { href: "/tools/favicon-generator", anchor: "Create a favicon in your brand color", text: "Turn an emoji or letter into a tab icon and apple touch icon." },
    ],
  },
  {
    route: "/tools/password-generator",
    title: "About this strong password generator",
    intro: [
      "This strong password generator creates random passwords from 8 to 64 characters, passphrases of 4 to 8 words and PINs of 4 to 12 digits with your browser's cryptographic random number generator (crypto.getRandomValues), the source browsers use for security features. Each one is made on your device and is never sent, logged or saved.",
      "Choose which characters to include: uppercase, lowercase, numbers and symbols. Every password contains at least one character of each type you pick. To make a password easier to read and type, you can also leave out characters that look alike, such as O and 0 or l and 1. Every result shows its entropy in bits and how long it would take to crack.",
    ],
    howToTitle: "How to generate a secure password",
    steps: [
      "Choose Password, Passphrase or PIN.",
      "Set the length with the slider. Sixteen characters, or five words or more, is a good default for accounts.",
      "For a password, turn character types on or off to match the site's rules (at least one stays on), change the symbols if the site allows only some, and tick Leave out look-alike characters if you'll need to read or type it.",
      "Check the Security Rating, the entropy and the crack-time estimates under the result.",
      "Click Copy and paste it into your password manager or the sign-up form, or click Generate 10 to choose from a list.",
    ],
    featuresTitle: "Features and when to use it",
    features: [
      {
        title: "Cryptographically secure randomness",
        text: "Characters are picked with crypto.getRandomValues, not Math.random, which is predictable and unsuitable for passwords. Every allowed character is equally likely.",
      },
      {
        title: "Nothing leaves your browser",
        text: "There is no server call and no storage. The password exists only on your screen and wherever you paste it.",
      },
      {
        title: "Every type you choose",
        text: "Each password has at least one character from every type you switch on, so it meets rules like 'must contain a number and a symbol'. Their positions are shuffled at random.",
      },
      {
        title: "Passphrases from the EFF wordlist",
        text: "Passphrase mode joins 4 to 8 words picked at random from the EFF Long Wordlist of 7,776 words, with a hyphen, space, period or underscore between them. Capitals and a number are optional.",
      },
      {
        title: "PINs and lists of 10",
        text: "Make numeric PINs of 4 to 12 digits, or generate 10 passwords, passphrases or PINs at once, each with its own copy button.",
      },
      {
        title: "Custom symbols",
        text: "Some sites allow only certain symbols. Edit the symbol list and the generator uses just those.",
      },
      {
        title: "Optional look-alike filter",
        text: "Tick Leave out look-alike characters to skip I, l, 1, |, O, 0 and o, which look alike in many fonts. You lose a little strength and avoid typing mistakes.",
      },
      {
        title: "Entropy and crack time",
        text: "Each result shows its entropy in bits, a rating, and the average time to guess it at three attack speeds, from a fast offline attack to a rate-limited login.",
      },
      {
        title: "Check a password you already use",
        text: "Type an existing password into the checker under the generator. It's tested in your browser with the open-source zxcvbn-ts library for common words, names, dates and keyboard patterns, and nothing you type is sent.",
      },
      {
        title: "When to use it",
        text: "New accounts, Wi-Fi networks, database and server passwords, secrets in .env files, and replacing a password after a data breach.",
      },
    ],
    sections: [
      {
        title: "How the Security Rating works",
        paragraphs: [
          "The rating comes from the entropy: how many equally likely results your settings can produce, counted in bits. Under 45 bits is Weak, 45 to 59 Moderate, 60 to 74 Strong and 75 or more Very Strong. Each extra bit doubles the number of guesses an attacker needs.",
          "The crack times are the average time to guess the result at three speeds: 10 billion guesses a second (an offline attack on a leaked database with a fast hash), 10,000 a second (a slow hash such as bcrypt) and 100 an hour (a login page that slows down repeated tries). They assume the attacker knows exactly how it was made, so they are cautious estimates.",
          "A strong password is only half the job. Keep it in a password manager rather than a note or spreadsheet, and turn on two-factor authentication wherever a site offers it, so a stolen password alone isn't enough to get in.",
        ],
      },
    ],
    faqs: [
      {
        q: "Is this password generator safe to use?",
        a: "Yes. Passwords are created in your browser with its cryptographic random number generator and are never sent over the network or stored. Once you close the page, the password exists only where you pasted it.",
      },
      {
        q: "How long should a password be?",
        a: "For accounts, 16 characters or more with mixed character types, or a passphrase of five words or more, is a sensible default. Go longer wherever a site allows it, especially for email, banking and admin accounts.",
      },
      {
        q: "Will every password include a number and a symbol?",
        a: "Yes, when those types are switched on. Every password has at least one character from each type you choose, which is what most sites' password rules ask for.",
      },
      {
        q: "Can I leave out characters that look alike?",
        a: "Yes. Tick Leave out look-alike characters and the tool skips I, l, 1, |, O, 0 and o, which are easy to mix up when reading or typing a password. The remaining characters still give an enormous number of combinations.",
      },
      {
        q: "Is a passphrase as strong as a password?",
        a: "It can be. Each word picked at random from the 7,776-word EFF list adds about 12.9 bits, so six words (77.5 bits) are about as strong as a random 12-character password with all four character types (77.4 bits), and much easier to type and remember.",
      },
      {
        q: "Is it safe to type my password into the checker?",
        a: "The checker runs zxcvbn-ts in your browser, and the password isn't sent, saved or put in the page address. As a habit, only type a real password into sites you trust, and change any password the checker rates weak.",
      },
      {
        q: "Can I reuse a strong password?",
        a: "Better not. Use a different password for every account so that one leak can't unlock the others. A password manager makes that practical.",
      },
      {
        q: "What makes a password strong?",
        a: "Length and randomness. A long password chosen at random from a large set of characters is far harder to guess than a short one with predictable substitutions like P@ssw0rd.",
      },
      {
        q: "Does this site store the passwords I generate?",
        a: "No. No server is involved in generating them, and there is no database behind this tool.",
      },
    ],
    related: [
      { href: "/tools/qr-code-generator", anchor: "Share Wi-Fi with a QR code", text: "Let guests join your network by scanning instead of typing the password." },
      { href: "/tools/json-formatter", anchor: "Format and validate JSON config files", text: "Check settings files and API payloads in your browser." },
      { href: "/tools/link-shortener", anchor: "Shorten a link with a custom name", text: "Make long links short and readable, with a click count." },
    ],
  },
  {
    route: "/tools/og-image-generator",
    title: "About this OG image generator",
    intro: [
      "An OG image (Open Graph image) is the picture that appears when someone shares your page on Facebook, LinkedIn, X, Slack, WhatsApp or iMessage. This OG image generator makes one from your headline, subtitle, brand name and domain: pick one of 10 templates, add your own background photo and logo, choose Google Fonts and colors, and download a PNG or JPG.",
      "Make it in four sizes: 1200 × 630 for Open Graph and Facebook, 1200 × 675 for X, 1200 × 627 for LinkedIn and 1000 × 1500 for Pinterest pins, one at a time or all four in a ZIP. Previews show roughly how the link will look on Facebook, X, LinkedIn, Slack and WhatsApp, and the tool writes the meta tags for your page. Everything is drawn in your browser with no watermark; enter your email once to download and receive a copy.",
    ],
    howToTitle: "How to create an OG image",
    steps: [
      "Under Text, enter the headline people should see, a subtitle, a category label, your brand name and your domain. Long headlines shrink to fit and end with an ellipsis instead of overlapping the rest.",
      "Under Design, pick a template, then change its fonts and colors if you like. A warning appears if the text color is hard to read on the background.",
      "Under Images, add a background photo (and set how much it is tinted) and your logo.",
      "Choose a size (Open Graph / Facebook, X, LinkedIn or Pinterest) and PNG or JPG, then download it, or download all four sizes as a ZIP.",
      "Check the link previews, fill in your page and image addresses under Meta tags, and copy the HTML or Next.js code into your page.",
    ],
    featuresTitle: "Features and when to use it",
    features: [
      {
        title: "10 templates",
        text: "Glow, Minimal, Bold, Split, Photo, Centered, Editorial, Terminal, Quote and Frame. Each is laid out for wide images and for tall Pinterest pins, so text and logos never collide.",
      },
      {
        title: "Your photo, logo and Google Fonts",
        text: "Use any image as the background, with a tint to keep the text readable, and add a PNG, SVG or JPG logo. Thirteen Google Fonts are served from this site and downloaded only when you choose one; your images never leave your browser.",
      },
      {
        title: "Sizes for each network",
        text: "1200 × 630 (1.91:1) for og:image on Facebook, WhatsApp, Slack and most sites; 1200 × 675 (16:9) for images posted on X; 1200 × 627 for LinkedIn; and 1000 × 1500 (2:3) for Pinterest pins.",
      },
      {
        title: "Link previews",
        text: "See approximately how the shared link looks on Facebook, X, LinkedIn, Slack and WhatsApp, including how a tall or wide image is cropped.",
      },
      {
        title: "Meta tags",
        text: "Open Graph and X card tags with the image's width, height and alt text, as HTML or as a Next.js metadata export, ready to copy.",
      },
      {
        title: "When to use it",
        text: "Blog posts, landing pages, product and event announcements, documentation pages, Pinterest pins and any link you expect to be shared in chats or on social media.",
      },
    ],
    sections: [
      {
        title: "Adding the image to your page",
        paragraphs: [
          "Upload the image to your website, put its full https address under Image URL, and copy the meta tags into the page's head. They include og:image with the image's width and height, and twitter:card set to summary_large_image so X shows the large version. In Next.js, copy the metadata export instead.",
          "Social networks cache previews. After changing an image, refresh it with the platform's tool, such as Facebook's Sharing Debugger or LinkedIn's Post Inspector.",
        ],
      },
    ],
    faqs: [
      {
        q: "What size should an OG image be?",
        a: "1200 × 630 pixels is the standard for og:image. It suits large previews on Facebook, LinkedIn, X, Slack and WhatsApp, and other apps scale it down. Keep important text away from the edges, since some apps crop slightly.",
      },
      {
        q: "Do I need a separate image for X (Twitter) or LinkedIn?",
        a: "Usually not. With twitter:card set to summary_large_image, X uses your Open Graph image for link cards, and LinkedIn reads the same tags. LinkedIn recommends 1200 × 627 for link images, which is nearly the same shape as 1200 × 630. The 1200 × 675 (16:9) size is for images you post directly on X.",
      },
      {
        q: "What size is a Pinterest pin?",
        a: "1000 × 1500 pixels (2:3). When someone saves your page to Pinterest, they choose from the images on the page, so add the pin image to the page itself. The templates use larger text on pins so they read well in the feed.",
      },
      {
        q: "Is this OG image generator free?",
        a: "Yes — it's free, with no watermark. Previewing is instant, and entering your email unlocks downloads and emails you a copy of your generated image.",
      },
      {
        q: "Is PNG or JPG better for OG images?",
        a: "PNG keeps text and flat colors crisp. With a photo background, JPG is much smaller: on four real photos, the JPG was 13–16% of the PNG's size. Both work on every major network.",
      },
      {
        q: "Can it make an OG image from a URL?",
        a: "No. It doesn't fetch web pages; you type the title and text yourself. That keeps it private, and it works for pages that aren't published yet.",
      },
      {
        q: "Why doesn't my new image show when I share the link?",
        a: "Networks cache previews for a while. Check that the og:image tag uses a full https address, refresh the cache with the platform's debugging tool and share again.",
      },
    ],
    related: [
      { href: "/tools/image-compressor", anchor: "Compress your OG image before uploading", text: "Shrink PNG and JPG files in your browser, with no upload." },
      { href: "/tools/favicon-generator", anchor: "Generate a matching favicon", text: "Make a tab icon and apple touch icon for the same site." },
      { href: "/tools/utm-builder", anchor: "Tag shared links with UTM parameters", text: "See which posts and channels bring visitors in GA4." },
    ],
  },
  {
    route: "/tools/favicon-generator",
    title: "About this favicon generator",
    intro: [
      "A favicon is the small icon in browser tabs, bookmarks and search results. This favicon generator builds one from an emoji, 1 to 3 letters or your own logo, on a colored or transparent background in a rounded, square or circle shape, and gives you every file a site needs in one ZIP: favicon.ico with 16, 32 and 48 pixel images, favicon.svg with a dark-mode variant, a 180 × 180 apple touch icon, 192 and 512 pixel app icons, a maskable icon for Android and a site.webmanifest.",
      "It also gives you the HTML link tags to paste into your site's head. Everything is drawn in your browser and your logo is never uploaded, so it's quick, private and free: ideal for side projects, prototypes, internal tools and new sites that need an icon today.",
    ],
    howToTitle: "How to make a favicon",
    steps: [
      "Choose Emoji, Letters or Your image, then pick an emoji, type 1 to 3 letters and a font, or choose a PNG, JPG, WebP or SVG logo.",
      "Choose a background color (or transparent) and a shape: rounded, square or circle. Optionally set different colors for dark mode.",
      "Check the previews: a light and a dark browser tab, and iPhone and Android home screens.",
      "Click Download favicon package (.zip).",
      "Unzip the files into your site's root folder and paste the HTML tags into the head of your pages.",
    ],
    featuresTitle: "Features and when to use it",
    features: [
      {
        title: "The whole favicon package in one ZIP",
        text: "favicon.ico (16, 32 and 48 pixels) for older browsers and tools, favicon.svg for current browsers, the 180 × 180 apple touch icon, 192 and 512 pixel icons and a maskable icon for Android, and a site.webmanifest that lists them.",
      },
      {
        title: "Dark mode favicon",
        text: "The SVG favicon can switch colors when the browser uses a dark theme, so the icon stays visible on dark tab bars.",
      },
      {
        title: "Emoji, letters or your logo",
        text: "Bold emoji and one to three letters stay recognisable at 16 pixels. You can also upload a logo: an SVG logo becomes the SVG favicon as it is.",
      },
      {
        title: "Copy-ready HTML",
        text: "Four link tags cover the ICO, the SVG, the apple touch icon and the manifest, with the file names in the ZIP.",
      },
      {
        title: "When to use it",
        text: "New websites, side projects, prototypes, documentation sites, internal dashboards and anything still showing the framework's default icon.",
      },
    ],
    sections: [
      {
        title: "Tips for a favicon people recognise",
        paragraphs: [
          "At 16 pixels there is room for one idea. Use a single bold emoji or one letter, and give it strong contrast with the background so it stands out in a row of tabs, in both light and dark browser themes.",
          "Check the smallest preview before you download: if you can't tell what it is at 16 × 16, simplify it. Then use the same icon everywhere your brand appears small, such as the apple touch icon and your social profile pictures, so people learn to spot it.",
        ],
      },
    ],
    faqs: [
      {
        q: "What sizes does a favicon need?",
        a: "Browsers use 16 × 16 and 32 × 32 pixel icons in tabs and bookmarks (Windows also uses 48 × 48), Apple devices use a 180 × 180 apple touch icon, and Android uses 192 and 512 pixel icons from the web manifest. This tool creates all of them, plus a scalable SVG.",
      },
      {
        q: "What is an apple touch icon?",
        a: "It's the icon iPhone and iPad show when someone adds your site to their home screen. Without one, the device falls back to a page screenshot or a plain letter.",
      },
      {
        q: "Do I still need a favicon.ico file?",
        a: "Yes, it's still worth having: some browsers, feed readers and crawlers request /favicon.ico directly. The ZIP includes one with 16, 32 and 48 pixel images, alongside the SVG that current browsers prefer.",
      },
      {
        q: "Why does my emoji look different on another device?",
        a: "The preview uses your device's emoji font, and the PNG captures exactly what you see. Once saved, the image looks the same everywhere.",
      },
      {
        q: "Can I use my logo instead of an emoji?",
        a: "Yes. Choose Your image and pick a PNG, JPG, WebP or SVG file up to 5 MB. It's drawn in your browser and never uploaded. A square logo with simple shapes works best, and an SVG logo is also used as favicon.svg.",
      },
      {
        q: "What is a maskable icon?",
        a: "Android crops home-screen icons into circles or rounded squares. A maskable icon keeps your design inside the central safe area with the background filling the edges, so nothing important is cut off.",
      },
      {
        q: "Where do I put the favicon files?",
        a: "Upload them to the root of your website (the public folder in Next.js, Vite and similar) and paste the tags into the head of every page. In Next.js you can instead place favicon.ico, icon.svg and apple-icon.png in the app folder.",
      },
    ],
    related: [
      { href: "/tools/og-image-generator", anchor: "Create a 1200×630 social share image", text: "Design the preview card shown when your site is shared." },
      { href: "/tools/color-palette-generator", anchor: "Choose brand colors with a palette generator", text: "Pick a background color that matches the rest of your site." },
      { href: "/tools/image-resizer", anchor: "Resize a logo to exact pixel sizes", text: "Make square versions of your logo in your browser." },
    ],
  },
  {
    route: "/tools/utm-builder",
    title: "About this UTM builder for GA4",
    intro: [
      "UTM parameters are short tags at the end of a link, like ?utm_source=newsletter&utm_medium=email, that tell Google Analytics 4 where a visitor came from. This UTM builder for GA4 adds them correctly: fill in the fields and it encodes the values and joins them to your URL, ready to copy.",
      "Without UTMs, clicks from emails, PDFs, QR codes and many apps show up as direct traffic, and you can't tell which campaign worked. The builder runs in your browser; presets and recent links are kept in your browser only, never on a server.",
    ],
    howToTitle: "How to build a campaign URL",
    steps: [
      "Paste the address of the page you want to send people to, or choose Many links (bulk) and paste up to 500, one per line.",
      "Fill in Campaign Source (where the link is placed, such as newsletter), Campaign Medium (the type of channel, such as email) and Campaign Name (such as spring_sale). These three are required: Copy and Shorten stay off until they're filled in. The line under the fields shows which GA4 channel the visits will count under.",
      "Optionally add Campaign Term for paid keywords and Campaign Content to tell apart two links in the same campaign.",
      "Copy the full campaign URL, or press Shorten or Make QR to open the link shortener or QR code generator with the link already filled in.",
      "Save the values as a preset to reuse them next time. Recent links are listed under the result.",
    ],
    featuresTitle: "Features and when to use it",
    features: [
      {
        title: "GA4-ready parameters",
        text: "utm_source, utm_medium and utm_campaign fill GA4's Session source, Session medium and Session campaign; utm_term and utm_content fill the manual term and manual ad content dimensions.",
      },
      {
        title: "See the GA4 channel",
        text: "The builder applies GA4's default channel rules to your source and medium and shows the channel, such as Email, Organic Social or Paid Search, with a warning when visits would land in Unassigned. Suggestions in the source and medium fields follow the same rules.",
      },
      {
        title: "Clean, consistent values",
        text: "Values are lowercased and spaces become underscores, so Summer Sale is sent as summer_sale. You can turn this off; then a warning shows when capital letters would split your reports.",
      },
      {
        title: "Presets, history and bulk",
        text: "Save values you use often as named presets, reuse recent links, or tag up to 500 links at once and download them as a CSV. Presets and history stay in your browser.",
      },
      {
        title: "Correct encoding",
        text: "Spaces and special characters are encoded for you, and existing query parameters on your URL are kept, so links don't break. UTM tags already on the link are replaced, and a note lists what changed.",
      },
      {
        title: "Private",
        text: "Links are built in your browser and nothing is sent to a server. Presets and recent links are saved only in this browser.",
      },
      {
        title: "When to use it",
        text: "Email newsletters, social posts, ads on networks without auto-tagging, partner and influencer links, QR codes on print, and links inside PDFs. Then shorten the result with the [free link shortener](/tools/link-shortener).",
      },
    ],
    sections: [
      {
        title: "Naming tips for clean GA4 reports",
        paragraphs: [
          "GA4 treats Email and email as two different values, so pick lowercase and stick to it, with underscores or hyphens instead of spaces.",
          "Use mediums GA4 recognises in its default channel groups, such as email, cpc, social or referral, so traffic lands in the right channel instead of Unassigned.",
          "Don't add UTM tags to links between pages of your own site. They overwrite where the visit really came from.",
        ],
      },
      {
        title: "How to use UTM links in GA4",
        paragraphs: [
          "Tag every link you place outside your own site: emails, social posts, ads on networks without auto-tagging, partner sites, PDFs and QR codes. Use the same source, medium and campaign names every time; presets make that easy.",
          "To see the results, open Reports, then Acquisition, then Traffic acquisition, and set the primary dimension to Session source / medium or Session campaign. For new visitors, the User acquisition report shows First user source and First user campaign. The Session default channel group column shows which channel each visit counted under. Standard reports can take 24 to 48 hours to show new data.",
          "Visits whose source and medium don't match any of GA4's channel rules are grouped as Unassigned. If you see many, check the mediums you used; the builder's channel line shows the result before you share a link.",
        ],
      },
      {
        title: "HeyJohnry vs Google's Campaign URL Builder",
        paragraphs: [
          "Google's Campaign URL Builder, part of its free GA Dev Tools, is the official option. It builds the tagged link in your browser, replaces UTM tags already on the address, remembers the last values you typed, has a Campaign ID (utm_id) field and a separate builder for Google Play app links, and can shorten links through Bitly once you sign in to a Bitly account.",
          "This builder adds what Google's doesn't (checked against Google's public source code in December 2026): a preview of the GA4 channel your source and medium will count under, lowercasing with a warning about capital letters, named presets and a list of recent links, bulk tagging of up to 500 links with a CSV download, and one-click handoff to a free link shortener and QR code generator without a separate account.",
          "Use Google's builder when you need a campaign ID or Google Play links, and this one for everyday campaigns, bulk tagging and tidier reports. HeyJohnry isn't affiliated with Google; Google Analytics is a trademark of Google LLC.",
        ],
      },
    ],
    faqs: [
      {
        q: "Which UTM parameters does GA4 need?",
        a: "Always fill in utm_source, utm_medium and utm_campaign. utm_term and utm_content are optional.",
      },
      {
        q: "What happens if my link already has UTM parameters?",
        a: "The builder replaces them with the values you enter, so a link never carries two utm_source tags, and shows a note listing the old and new values. Other query parameters and the # part of the address are kept as they are.",
      },
      {
        q: "What is the difference between source and medium?",
        a: "Source is where the traffic comes from, such as google, newsletter or linkedin. Medium is the type of channel, such as cpc, email or social. Together they decide which default channel group a visit falls into.",
      },
      {
        q: "Are UTM parameters case-sensitive?",
        a: "Yes. GA4 reports Facebook and facebook as separate sources, so use lowercase everywhere to keep reports tidy. The builder lowercases values for you unless you turn that off.",
      },
      {
        q: "Can I tag many links at once?",
        a: "Yes. Choose Many links (bulk), paste up to 500 links, one per line, and fill in the values once. Add a comma and a value after a link to give it its own utm_content. Then copy all the tagged links or download them as a CSV.",
      },
      {
        q: "Where are my presets and recent links saved?",
        a: "Only in your browser's local storage on this device. They're never sent to HeyJohnry, and clearing your browser data removes them.",
      },
      {
        q: "Where do I see UTM data in GA4?",
        a: "In Reports, open Acquisition, then Traffic acquisition, and change the primary dimension to Session source / medium or Session campaign.",
      },
      {
        q: "Should I use UTMs on Google Ads links?",
        a: "Usually not. With Google Ads linked to GA4 and auto-tagging on, the gclid parameter already records the campaign. Use UTMs for other ad networks and for links Google can't tag.",
      },
      {
        q: "Do UTM parameters affect SEO?",
        a: "Not on links you share outside your site. Pages that declare a canonical URL tell search engines that tagged versions are the same page. Just avoid UTMs on internal links.",
      },
    ],
    related: [
      { href: "/tools/link-shortener", anchor: "Shorten your campaign URL with a custom name", text: "Turn a long tagged link into a tidy one that counts clicks." },
      { href: "/tools/qr-code-generator", anchor: "Put a tagged link in a QR code", text: "Track visits from flyers, posters and packaging in GA4." },
      { href: "/tools/og-image-generator", anchor: "Design the preview image for shared links", text: "Make a 1200×630 card for social posts and chats." },
    ],
  },  {
    route: "/tools/website-audit",
    title: "About this free website audit",
    intro: [
      "This free website audit checks a page the way a careful consultant would on a first visit. Can Google find and understand it? Does it load quickly? Does it work on a phone? Is it safe? And does it make it easy for a visitor to become a customer? It runs over 50 checks in five groups (SEO, Speed, Mobile, Security, and Trust & leads) and gives the page an overall score out of 100 with a grade from A to F.",
      "Every issue comes with what the audit actually found (the real title, the real file size, the missing header), why it matters in one sentence, and how to fix it in one to three steps. Where WordPress, Shopify or Wix do things differently, there's a note for those too. The whole report is free to read on the page. You only give an email address if you want a PDF copy or want the report sent to your inbox."
    ],
    howToTitle: "How to audit a website",
    steps: [
      "Type the address in the box. example.com, www.example.com or a full link to any page all work; the audit adds https:// for you.",
      "Press Audit my site. Each stage shows as it happens: checking the address, fetching the page, checking SEO and measuring speed. Most sites take 10 to 20 seconds.",
      "Read the score, the grade and the five category scores. Tap a category to see only its checks.",
      "Start with the Top 3 fixes, then work through the critical issues and the warnings. Passed checks are folded away at the bottom.",
      "Google PageSpeed results (Core Web Vitals) arrive a little later and update the speed score when they do.",
      "Copy the share link, download the PDF or email the report to yourself or to whoever runs your website."
    ],
    featuresTitle: "What the audit checks",
    features: [
      {
        "title": "SEO",
        "text": "Title and meta description length, one H1 and heading order, the canonical tag, noindex tags and headers, robots.txt, the XML sitemap, image alt text, internal and external links, up to 50 links tested for errors, JSON-LD structured data, Open Graph and X tags, favicon, language, word count, keyword focus, URL readability, and whether the http:// and www versions redirect in one step."
      },
      {
        "title": "Speed",
        "text": "Server response time, HTML size, compression, render-blocking scripts and stylesheets, image formats and sizes, image dimensions and caching of static files. From Google PageSpeed Insights: mobile and desktop performance scores, Largest Contentful Paint, Interaction to Next Paint (from real Chrome users when Google has enough data), Cumulative Layout Shift, total page weight and the number of requests."
      },
      {
        "title": "Mobile",
        "text": "The viewport tag, whether people can zoom, a home-screen icon and web app manifest, sideways scrolling on a phone-sized screen, and whether buttons and links are big enough to tap."
      },
      {
        "title": "Security",
        "text": "HTTPS, the SSL certificate and the days it has left, HSTS, Content Security Policy, clickjacking protection, X-Content-Type-Options, Referrer-Policy, insecure http:// files on secure pages, and Google's Web Risk list of unsafe sites."
      },
      {
        "title": "Trust & leads",
        "text": "A tap-to-call number, an email link or contact form, a linked contact page, an address or LocalBusiness structured data, a map, Messenger, WhatsApp or Viber links, analytics (and which tool: GA4, Tag Manager, Meta Pixel and others), a privacy policy, social profiles, testimonials and an up-to-date copyright year."
      }
    ],
    sections: [
      {
        "title": "How the score works",
        "paragraphs": [
          "Each check counts for a set amount inside its category. A pass earns full points, a warning half and a critical issue none; notes are shown but not scored. The category scores then combine into the overall score: SEO counts for 30%, Speed for 25%, and Mobile, Security and Trust & leads for 15% each.",
          "Grades follow the score: A is 90 or more, B is 80 to 89, C is 70 to 79, D is 60 to 69 and F is below 60. The score shows where to start; it isn't a ranking promise, because Google also weighs things that aren't on your page, such as links from other sites."
        ]
      },
      {
        "title": "What the audit does and doesn't do",
        "paragraphs": [
          "The audit reads one page (usually your homepage) plus your robots.txt, your sitemap, a sample of the links, images and files on the page. It doesn't crawl the whole site, log in, fill in forms or try your checkout. It visits as HeyJohnryAuditBot and follows robots.txt: if robots.txt asks bots like it to stay away from a page, the audit stops and says so.",
          "Results are saved for 24 hours, so checking the same address again shows the saved report; the Re-run button runs a fresh audit, once an hour. Each person can run 5 audits an hour and each site can be audited 30 times a day. Share links work for 30 days. Want a second opinion? Run the [SEO checker](/tools/seo-checker) on your other important pages, or the [meta tag checker](/tools/meta-tag-checker) before you share a link."
        ]
      }
    ],
    faqs: [
      {
        "q": "Is the website audit really free?",
        "a": "Yes, it is free. You get your score, category breakdown and top issues right away; enter your email to unlock the full interactive report and receive a branded PDF copy."
      },
      {
        "q": "How long does an audit take?",
        "a": "Most sites finish in 10 to 20 seconds. Google PageSpeed results can take up to another minute; the report appears first and the speed score updates when they arrive."
      },
      {
        "q": "Why is my score different from other SEO tools?",
        "a": "Every tool picks its own checks and weights. This one weighs SEO at 30%, speed at 25%, and mobile, security and lead basics at 15% each, and explains every point it takes off, so you can see exactly why."
      },
      {
        "q": "Why does the server response time look slow?",
        "a": "It's measured from the audit server in Sydney, Australia, on an open connection, so it mostly shows how long your server takes to build the page. A page that isn't cached or a slow host shows up here. Visitors elsewhere may see a different number depending on where your site is hosted."
      },
      {
        "q": "Can I audit a competitor's site?",
        "a": "Yes. Under your report, use Compare with a competitor to run the same checks on another site and see the scores side by side."
      },
      {
        "q": "What happens to my email if I download the PDF?",
        "a": "It's saved with the report, along with whether you ticked the box allowing Johnry to contact you about the results. The privacy policy explains how it's used."
      }
    ],
    related: [
      {
        "href": "/tools/seo-checker",
        "anchor": "Check a single page's SEO",
        "text": "Titles, headings, sitemap, schema and broken links, SEO tab first."
      },
      {
        "href": "/tools/website-speed-test",
        "anchor": "Test page speed and Core Web Vitals",
        "text": "Google PageSpeed data with a fix for every slow spot."
      },
      {
        "href": "/tools/meta-tag-checker",
        "anchor": "Preview a link on Google, Facebook and X",
        "text": "See the title, description and image people will see."
      }
    ],
    featureList: [
      "Over 50 checks in five categories",
      "Score out of 100 with an A to F grade",
      "Top 3 fixes",
      "Plain-language fix for every issue",
      "WordPress, Shopify and Wix notes",
      "Google PageSpeed Insights and Core Web Vitals",
      "Google, Facebook, LinkedIn and X previews",
      "Share link, PDF and email report",
      "Compare with a competitor"
    ],
  },
  {
    route: "/tools/seo-checker",
    title: "About this SEO checker",
    intro: [
      "This SEO checker looks at a page the way a search engine does before deciding whether to rank it. It reads the HTML your server sends, plus robots.txt and the XML sitemap, and checks the on-page basics: the title Google shows, the description under it, the headings, whether the page may be indexed, which address it says is the real one, and whether its links work.",
      "It runs the same engine as the [free website audit](/tools/website-audit), opened on the SEO tab, so the speed, mobile, security and lead checks are one tap away. Each problem lists what was found, why it matters and how to fix it, with notes for WordPress, Shopify and Wix."
    ],
    howToTitle: "How to check a page's SEO",
    steps: [
      "Paste the address of the page you want to check: your homepage, a service page or a blog post.",
      "Press Check SEO and wait 10 to 20 seconds while the page, robots.txt, sitemap and links are fetched.",
      "Read the SEO score and the issues under the SEO tab, critical ones first.",
      "Fix the title and meta description first, because they decide how your result looks in Google. Then fix headings, indexing and broken links.",
      "Check again after you publish your changes. Results are saved for 24 hours, so press Re-run for a fresh check (once an hour)."
    ],
    featuresTitle: "SEO checks, in plain words",
    features: [
      {
        "title": "Title and description",
        "text": "The title should be 30 to 60 characters and the meta description 70 to 160, so neither gets cut off. You'll see the exact text and its length, plus a preview of the Google result."
      },
      {
        "title": "Headings and keyword focus",
        "text": "One H1, headings that don't skip levels, and whether the main phrase from your title also appears in the H1 and the first 100 words. The most used phrases on the page are listed, so you can see what the page is really about."
      },
      {
        "title": "Indexing",
        "text": "Noindex in the robots meta tag or the X-Robots-Tag header, the canonical tag, whether robots.txt lets Googlebot in, and whether your sitemap lists the page."
      },
      {
        "title": "Links",
        "text": "How many internal and external links the page has, and up to 50 of them tested for errors. Sites that refuse automated checks are counted as couldn't check, not as broken."
      },
      {
        "title": "Structured data",
        "text": "Every JSON-LD block is read and its types are listed (Organization, LocalBusiness, Product, FAQPage and so on), and broken JSON is flagged."
      },
      {
        "title": "Sharing and the rest",
        "text": "Open Graph and X card tags, favicon, page language, word count, URL readability, and whether the http:// and www versions redirect to your main address in a single step."
      }
    ],
    sections: [
      {
        "title": "Reading the results",
        "paragraphs": [
          "Each check is marked passed, warning or critical. A warning usually costs a little; a critical issue can stop a page from ranking at all. The SEO score at the top counts every SEO check, weighted by how much it matters: the status code and indexing count most, then the title, description, H1 and robots.txt, then the rest."
        ]
      },
      {
        "title": "A fix order that makes sense",
        "paragraphs": [
          "Start with anything critical under indexing. A noindex tag or a robots.txt block hides the page from Google entirely, and nothing else matters until it's gone.",
          "Next, write a clear title and description for each important page, and make sure each page has one H1 that says what it offers and where. After that, fix broken links, add alt text to meaningful images and add structured data for your business."
        ]
      },
      {
        "title": "What an SEO checker can't tell you",
        "paragraphs": [
          "On-page checks cover the part of SEO you control directly. Rankings also depend on links from other sites, your Google Business Profile, reviews, competition for the search and how well the page answers it. Google Search Console shows the searches you already appear for; use this report as the checklist for the page itself, and the [meta tag checker](/tools/meta-tag-checker) to see how the page looks when it's shared."
        ]
      }
    ],
    faqs: [
      {
        "q": "What's the ideal title length?",
        "a": "Aim for 30 to 60 characters. Google cuts titles by pixel width rather than by characters, so about 60 characters is a safe limit on most screens. Put the most important words first."
      },
      {
        "q": "Does the SEO checker crawl my whole site?",
        "a": "No. It checks one page at a time, plus your robots.txt, your sitemap and up to 50 of the page's links. Run it on each page you care about."
      },
      {
        "q": "My page passed but doesn't rank. Why?",
        "a": "Passing the on-page basics makes a page easy for Google to understand; it doesn't guarantee a ranking. Links from other sites, competition, depth of content and your Google Business Profile matter too."
      },
      {
        "q": "Why does it say my sitemap doesn't list this page?",
        "a": "The checker looked in the sitemaps named in robots.txt (or at /sitemap.xml) and didn't find this exact address, ignoring a trailing slash and www. Add the page to your sitemap, or make sure the address there matches the one you use."
      },
      {
        "q": "Is the SEO checker free?",
        "a": "Yes, it is free (up to 5 checks an hour). You see the score and summary right away, and entering your email unlocks the full check list and emails you a PDF copy."
      }
    ],
    related: [
      {
        "href": "/tools/website-audit",
        "anchor": "Run the full website audit",
        "text": "SEO plus speed, mobile, security and lead checks in one report."
      },
      {
        "href": "/tools/meta-tag-checker",
        "anchor": "Check meta tags and link previews",
        "text": "Title, description, Open Graph and X cards at a glance."
      },
      {
        "href": "/tools/seo-audit-philippines",
        "anchor": "SEO audit for Philippine businesses",
        "text": "The same checks, explained for customers who browse on phones."
      }
    ],
    featureList: [
      "Title and meta description length",
      "H1 and heading order",
      "Canonical, noindex and robots.txt",
      "XML sitemap lookup",
      "Broken link check of up to 50 links",
      "JSON-LD structured data",
      "Open Graph and X tags",
      "Keyword focus and top phrases",
      "Plain-language fixes with WordPress, Shopify and Wix notes"
    ],
  },
  {
    route: "/tools/seo-audit-philippines",
    title: "About this SEO audit for the Philippines",
    intro: [
      "This SEO audit Philippines business owners can run on their own site checks what matters when customers find you on a phone, often on mobile data, and would rather send a message than call. A site that loads slowly on a phone, hides its number or has no chat link can lose those people before they ever ask a question.",
      "The audit runs over 50 checks in five groups (SEO, Speed, Mobile, Security, and Trust & leads) and gives your site a score out of 100 with a grade from A to F. Every issue comes with plain steps to fix it, with notes for WordPress, Shopify and Wix."
    ],
    howToTitle: "How to audit your business website",
    steps: [
      "Type your website address, for example yourbusiness.ph, yourbusiness.com.ph or a full link to a page.",
      "Press Audit my site and wait 10 to 20 seconds.",
      "Look at Trust & leads first: it shows whether visitors can tap to call, find a chat link and see where you are.",
      "Then work through the Top 3 fixes and the critical issues. If someone else manages your website, download the PDF and send it to them.",
      "Compare your site with a competitor's to see where you're ahead and where they are."
    ],
    featuresTitle: "What it checks for Philippine business sites",
    features: [
      {
        "title": "Phone-first speed",
        "text": "Google's mobile test simulates a mid-range phone on a slow 4G connection. You'll see the mobile score, Core Web Vitals and what slows the page down, from heavy photos to slow hosting."
      },
      {
        "title": "Messenger, Viber and WhatsApp",
        "text": "The audit looks for m.me, Viber and wa.me links and for chat widgets, and flags a site that gives visitors no way to message you."
      },
      {
        "title": "Tap to call and a contact page",
        "text": "A tel: link so phones can dial your number with one tap, an email link or contact form, and a contact page linked from the menu or footer."
      },
      {
        "title": "Local trust",
        "text": "An address or LocalBusiness structured data, a Google Maps link or embed, links to your Facebook page and other profiles, testimonials, and a current copyright year."
      },
      {
        "title": "Privacy policy",
        "text": "Whether a privacy policy is linked. The Data Privacy Act of 2012 (Republic Act No. 10173) gives people the right to be told how their personal data is used, and a visible policy is the usual way to do that."
      },
      {
        "title": "Google basics",
        "text": "Title, description, headings, sitemap, structured data and broken links: the same checks as the [SEO checker](/tools/seo-checker)."
      }
    ],
    sections: [
      {
        "title": "Why phones come first",
        "paragraphs": [
          "Google ranks pages by their mobile version, so what a visitor on a phone sees is what Google judges. A layout that scrolls sideways, buttons that are hard to tap and photos that take ages to load all count against you, and they're the first things a customer on a phone notices.",
          "The audit checks the page at the width of Google's test phone, flags anything wider than the screen and tests whether links and buttons are big enough to tap. Speed comes from Google PageSpeed Insights, the same test you can run on Google's own site."
        ]
      },
      {
        "title": "Quick wins worth checking first",
        "paragraphs": [
          "Put your mobile number in the header as a tap-to-call link. Show it the way people dial it (for example 0917 XXX XXXX) and use the +63 format inside the link itself.",
          "Add a Messenger or Viber link next to the number, so visitors who would rather message can reach you at any hour.",
          "Shrink photos before uploading them. Photos straight from a phone are often several megabytes each, and a gallery of them is slow on mobile data. The free [image compressor](/tools/image-compressor) makes them WebP or AVIF in your browser.",
          "Make sure your SSL certificate renews by itself. An expired certificate shows visitors a full-page warning instead of your site."
        ]
      }
    ],
    faqs: [
      {
        "q": "Does this work for .ph and .com.ph domains?",
        "a": "Yes. Any public website works, whatever its domain ending."
      },
      {
        "q": "Is my site checked from the Philippines?",
        "a": "The page is fetched from the audit server in Sydney, Australia, and the speed test uses Google PageSpeed Insights, which simulates a mid-range phone on a slow 4G connection. Real visitors in the Philippines may see different times depending on where your site is hosted."
      },
      {
        "q": "What does my score mean?",
        "a": "90 and above is an A, with only polish left. 80 to 89 is a B, 70 to 79 a C, 60 to 69 a D and below 60 an F. Start with the Top 3 fixes; they're picked to make the biggest difference first."
      },
      {
        "q": "Can you fix the problems for me?",
        "a": "If you'd like help, book a free 30-minute call from the report and we'll go through it together."
      },
      {
        "q": "Is the audit free?",
        "a": "Yes, it is free. Your score, category breakdown and top issues appear right away; enter your email to unlock the full interactive report and receive a PDF copy."
      }
    ],
    related: [
      {
        "href": "/tools/website-audit",
        "anchor": "Free website audit",
        "text": "The same over 50 checks, with the full category breakdown."
      },
      {
        "href": "/tools/website-speed-test",
        "anchor": "Test your site's speed on phones",
        "text": "Core Web Vitals from Google PageSpeed, with fixes."
      },
      {
        "href": "/tools/seo-checker",
        "anchor": "Check a page's SEO",
        "text": "Titles, headings, sitemap, schema and broken links."
      }
    ],
    featureList: [
      "Over 50 checks in five categories",
      "Messenger, Viber and WhatsApp link detection",
      "Tap-to-call and contact page checks",
      "Mobile speed from Google PageSpeed Insights",
      "Privacy policy and local trust signals",
      "Plain-language fixes",
      "PDF and email report",
      "Compare with a competitor"
    ],
  },
  {
    route: "/tools/website-speed-test",
    title: "About this website speed test",
    intro: [
      "This website speed test combines two views of the same page. First the audit server fetches the page and measures what it can see directly: how long your server takes to answer, how big the HTML is, whether it's compressed, which scripts block the page, how heavy the images are and how long files are cached. Then Google PageSpeed Insights loads the page in a real browser, as a phone and as a desktop, and reports the Core Web Vitals.",
      "When enough Chrome users have visited the page, Google also has field data: how fast the page really was for them over the last 28 days. The speed test shows field data when it exists and says when the numbers come from Google's lab test instead. Every slow spot comes with a fix."
    ],
    howToTitle: "How to test your website speed",
    steps: [
      "Enter the address of the page to test. Start with your homepage and your most visited pages.",
      "Press Test speed. The first results appear in 10 to 20 seconds.",
      "Wait for the Google PageSpeed results. They take up to another minute and update the Speed score and Core Web Vitals when they arrive.",
      "Work through the Speed tab from the top: critical items first, usually the largest images and the server response.",
      "Test again after each change. Results are saved for 24 hours; press Re-run for a fresh test (once an hour)."
    ],
    featuresTitle: "What the speed test measures",
    features: [
      {
        "title": "Core Web Vitals",
        "text": "Largest Contentful Paint (when the main content appears; good is 2.5 seconds or less), Interaction to Next Paint (how quickly the page reacts to taps; good is 200 ms or less) and Cumulative Layout Shift (how much the page jumps; good is 0.1 or less). INP comes only from real Chrome users; without enough data, Total Blocking Time from the lab test stands in."
      },
      {
        "title": "PageSpeed scores",
        "text": "Google's performance score out of 100 for mobile and desktop. 90 and up is good, 50 to 89 needs improvement and below 50 is poor."
      },
      {
        "title": "Server response",
        "text": "The time from sending the request to the first byte back, measured from Sydney, Australia, on an open connection. A slow first answer is measured again and the faster of the two counts. Over 600 ms is a warning and over 1.5 seconds is critical."
      },
      {
        "title": "Page weight",
        "text": "HTML size (a warning over 100 KB), total page weight and the number of requests on mobile, and images that are over 200 KB or not WebP, AVIF or SVG (up to 20 images checked)."
      },
      {
        "title": "Loading and caching",
        "text": "Render-blocking scripts and stylesheets in the head, Brotli or gzip compression, image width and height (which stop the page jumping) and how long static files are cached."
      }
    ],
    sections: [
      {
        "title": "Lab data and field data",
        "paragraphs": [
          "Lab data comes from one test load under fixed conditions, so it's repeatable and good for finding problems. Field data comes from real Chrome users over 28 days, and it's what Google looks at for page experience. A page can do well in one and badly in the other: a fast lab result with slow field data often means real visitors use slower phones or networks than the test assumes."
        ]
      },
      {
        "title": "Where to start",
        "paragraphs": [
          "If the server response is the slow part, look at hosting and caching before anything else: every other number waits for it.",
          "Resize and compress images before uploading them, and use WebP or AVIF. The free [image compressor](/tools/image-compressor) does both in your browser. Chat widgets, trackers and sliders are often the heaviest scripts on a phone; load them after the page, or only on the pages that need them.",
          "Turn on page caching or a CDN so the server doesn't rebuild every page for every visitor, and remove plugins, widgets and fonts you don't need. Then run the [free website audit](/tools/website-audit) to see how speed fits with your SEO, mobile and security results."
        ]
      }
    ],
    faqs: [
      {
        "q": "Why do my PageSpeed results change each time?",
        "a": "Lab tests vary with network conditions and server load at the moment of the test, so a few points either way is normal. Field data, when there is some, changes slowly because it covers 28 days of visits."
      },
      {
        "q": "What is a good LCP?",
        "a": "2.5 seconds or less for at least 75% of visits is good. Over 4 seconds is poor."
      },
      {
        "q": "Why is there no INP number?",
        "a": "INP comes only from real Chrome users. If Google doesn't have enough visits for the page or the site, the test shows Total Blocking Time from the lab test instead, which points at the same problem: scripts keeping the browser busy."
      },
      {
        "q": "Why does the speed test take up to a minute?",
        "a": "Google PageSpeed Insights loads the page in a real browser twice, as a phone and as a desktop, which can take 20 to 60 seconds. The rest of the report appears first."
      },
      {
        "q": "Is the speed test free?",
        "a": "Yes, it is free (up to 5 tests an hour). Enter your email after the test to unlock the full breakdown and receive a PDF copy."
      }
    ],
    related: [
      {
        "href": "/tools/website-audit",
        "anchor": "Run the full website audit",
        "text": "Speed plus SEO, mobile, security and lead checks."
      },
      {
        "href": "/tools/image-compressor",
        "anchor": "Compress images for a faster site",
        "text": "JPG, PNG, WebP and AVIF, right in your browser."
      },
      {
        "href": "/tools/seo-checker",
        "anchor": "Check a page's SEO",
        "text": "Titles, headings, sitemap, schema and broken links."
      }
    ],
    featureList: [
      "Google PageSpeed Insights for mobile and desktop",
      "Core Web Vitals: LCP, INP and CLS",
      "Chrome UX Report field data",
      "Server response time",
      "HTML size, page weight and request count",
      "Image format and size check",
      "Render-blocking resources, compression and caching",
      "A fix for every slow spot"
    ],
  },
  {
    route: "/tools/meta-tag-checker",
    title: "About this meta tag checker",
    intro: [
      "Meta tags are the hidden lines in a page's head that tell Google and social apps what to show: the title and description in search results, and the picture, headline and text when someone shares the link on Facebook, LinkedIn, Messenger or X. This meta tag checker fetches the page, reads those tags the way the platforms do, and shows the previews side by side.",
      "It's the quick, light version of the [free website audit](/tools/website-audit). It checks only the title, meta description, canonical, robots tags, Open Graph, X card, favicon and language, which makes it handy right before you post a link or launch a campaign."
    ],
    howToTitle: "How to check a page's meta tags",
    steps: [
      "Paste the full address of the page you're about to share.",
      "Press Check meta tags. Results usually appear within a few seconds.",
      "Compare the Google, Facebook, LinkedIn and X previews with what you want people to see.",
      "Fix anything marked critical or warning, publish the change, then check again.",
      "Facebook and LinkedIn keep their own copy of a link's preview, so refresh it in Facebook's Sharing Debugger and LinkedIn's Post Inspector after a change."
    ],
    featuresTitle: "What the checker reads",
    features: [
      {
        "title": "Search tags",
        "text": "The title (30 to 60 characters), the meta description (70 to 160 characters), the canonical link, and any noindex in the robots meta tag or the X-Robots-Tag header. It also checks the favicon Google shows next to your result on phones, and the page's language."
      },
      {
        "title": "A score for the tags",
        "text": "Every tag check is marked passed, warning or critical and adds up to a score out of 100, so you can see at a glance whether a page is ready to share."
      },
      {
        "title": "Open Graph",
        "text": "og:title, og:description and og:image, which Facebook, LinkedIn, Messenger, WhatsApp and Slack use for link previews. Without og:image a preview has no picture, or one the platform picks from the page."
      },
      {
        "title": "X (Twitter) cards",
        "text": "twitter:card decides between a large image and a small thumbnail. X falls back to the Open Graph title, description and image when its own tags are missing."
      },
      {
        "title": "Previews",
        "text": "Approximate Google, Facebook, LinkedIn and X previews built from the tags themselves. Platforms crop and restyle from time to time, so treat them as a close guide."
      },
      {
        "title": "Make the image",
        "text": "No og:image yet? Design a 1200 × 630 card in the free [OG image generator](/tools/og-image-generator), then tag your links with the [UTM builder](/tools/utm-builder) before you share them."
      }
    ],
    sections: [
      {
        "title": "What good meta tags look like",
        "paragraphs": [
          "A good title puts the page's topic first and the brand last, for example “Aircon Cleaning in Cebu City | CoolPro”. A good description says what the visitor gets and why to click: prices, a free quote, opening hours or delivery areas.",
          "For sharing, og:image works best as a real picture of the product, place or people rather than only a logo, with any text large enough to read on a phone. Set og:title and og:description separately when the social version should read differently from the search one, for example shorter and more conversational.",
          "The canonical tag should point to the page itself. If it points to another address, Google may show that address in results instead."
        ]
      },
      {
        "title": "Why link previews matter",
        "paragraphs": [
          "A shared link is often the first thing people see of your business. A clear picture and headline tell them what they'll get before they click; a wrong title or an old picture can put them off.",
          "Each page should have its own title, description and image. If every page shares the homepage's tags, every shared link looks the same, and people can't tell a blog post from a price list."
        ]
      }
    ],
    faqs: [
      {
        "q": "Why does Facebook still show my old image?",
        "a": "Facebook keeps a copy of each link's preview. After you change og:image, open Facebook's Sharing Debugger, paste the link and press Scrape Again. LinkedIn's Post Inspector does the same for LinkedIn."
      },
      {
        "q": "What size should og:image be?",
        "a": "1200 × 630 pixels works for Facebook, LinkedIn and X large cards. Keep important text away from the edges, because some apps crop the image."
      },
      {
        "q": "Does it check every page on my site?",
        "a": "No, one page at a time. Each page should have its own title, description and image."
      },
      {
        "q": "How is this different from the website audit?",
        "a": "This checker reads only the meta tags and builds the previews. The free website audit adds over 40 more checks for SEO, speed, mobile, security and leads."
      },
      {
        "q": "Is the meta tag checker free?",
        "a": "Yes, it is free (up to 20 checks an hour). You see the score and summary immediately, and entering your email unlocks every meta tag check and emails you a copy."
      }
    ],
    related: [
      {
        "href": "/tools/og-image-generator",
        "anchor": "Design an Open Graph image",
        "text": "Make a 1200×630 card for social posts and chats."
      },
      {
        "href": "/tools/website-audit",
        "anchor": "Run the full website audit",
        "text": "Over 50 checks for SEO, speed, mobile, security and leads."
      },
      {
        "href": "/tools/utm-builder",
        "anchor": "Tag the link before you share it",
        "text": "See which post or ad sent each visitor in GA4."
      }
    ],
    featureList: [
      "Title and meta description length",
      "Canonical and noindex check",
      "Open Graph tags",
      "X (Twitter) card tags",
      "Google search result preview",
      "Facebook, LinkedIn and X card previews",
      "Favicon and language"
    ],
  },  {
    route: "/tools/robots-txt-generator",
    title: "About this robots.txt generator",
    intro: [
      "A robots.txt file sits at the root of your site (example.com/robots.txt) and tells crawlers which pages they may visit. This robots.txt generator builds one from a preset and a short form, so you don't have to remember the syntax, and checks it for the mistakes that quietly hide a site from Google.",
      "The tester reads rules the way Google documents them: the group for the most specific user agent applies, the longest matching rule wins, and Allow wins a tie. Test your draft before you upload it, or fetch any site's live file and see which crawlers may open a page. Everything except fetching a live file runs in your browser."
    ],
    howToTitle: "How to create and test a robots.txt file",
    steps: [
      "Type your website, so the Sitemap line points to the right address.",
      "Pick a preset: Allow all for most sites, Block AI training to opt out of AI model training, or WordPress or Shopify to match those platforms' defaults.",
      "Adjust the rules: add Disallow lines for folders crawlers shouldn't visit, and tick any other AI crawlers you want to block.",
      "Read the notes under the file and fix anything marked as an error. Then copy the text or download robots.txt.",
      "Press Test this file, type an address and pick a crawler, and check it's allowed or blocked the way you expect.",
      "Upload robots.txt to the root of your site, then fetch it in the Test tab to confirm the live file matches."
    ],
    featuresTitle: "What it does",
    features: [
      {
        "title": "Presets that match real defaults",
        "text": "The WordPress preset is the file WordPress itself serves, and the Shopify preset carries the main rules from Shopify's default file. Allow all and Block everything cover the two extremes."
      },
      {
        "title": "AI crawlers, sorted by what they do",
        "text": "Training crawlers (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, meta-externalagent and CCBot) are kept apart from AI search crawlers (OAI-SearchBot, Claude-SearchBot and PerplexityBot), because blocking a search crawler can keep you out of AI answers. Each one links to its company's documentation."
      },
      {
        "title": "A tester that explains itself",
        "text": "You see Allowed or Blocked, the exact rule that decided it and its line number, plus a table showing the same path for 12 common crawlers."
      },
      {
        "title": "Mistakes caught before upload",
        "text": "Rules before any User-agent line, paths without a leading slash, sitemap lines without a full address, unknown directives, a site-wide block and files over Google's 500 KiB limit are all flagged."
      }
    ],
    sections: [
      {
        "title": "What robots.txt can and can't do",
        "paragraphs": [
          "robots.txt controls crawling, not indexing. A blocked page can still appear in Google if other sites link to it, just without a description. To keep a page out of search results, let Google crawl it and add a noindex tag instead; the [SEO checker](/tools/seo-checker) shows whether a page has one.",
          "It's a request, not a lock. Well-behaved crawlers follow it, but it doesn't protect private files, so use a password for those. And because anyone can read robots.txt, don't list secret folders in it."
        ]
      },
      {
        "title": "Blocking AI crawlers",
        "paragraphs": [
          "Blocking a training crawler such as GPTBot or ClaudeBot asks that your pages not be used to train future models. It doesn't remove what was collected before, and it doesn't affect Google Search. Google-Extended and Applebot-Extended aren't separate crawlers but tokens: Google and Apple still crawl your pages for search and simply don't use them for AI training.",
          "AI search crawlers are different. Blocking OAI-SearchBot, Claude-SearchBot or PerplexityBot can keep your site out of answers in ChatGPT search, Claude and Perplexity. Fetchers that act for one person (ChatGPT-User, Claude-User and Perplexity-User) may not follow robots.txt at all, according to their own documentation."
        ]
      }
    ],
    faqs: [
      {
        "q": "Where do I put robots.txt?",
        "a": "At the root of your domain, so it opens at https://yourdomain.com/robots.txt. A file in a subfolder is ignored, and each subdomain (shop.example.com, blog.example.com) needs its own."
      },
      {
        "q": "Does a robots.txt file help SEO?",
        "a": "It doesn't raise rankings by itself. It helps by keeping crawlers out of pages that waste their time, such as cart, internal search and admin pages, and by pointing them to your sitemap. The biggest risk is a mistake that blocks important pages, which is what the tester and the notes are for."
      },
      {
        "q": "What does Disallow: / mean?",
        "a": "It blocks the whole site for the user agents in that group. Under User-agent: * it blocks every crawler, Google included, so the site drops out of search over time. It's only meant for staging or private sites."
      },
      {
        "q": "Will blocking GPTBot remove my site from ChatGPT?",
        "a": "No. GPTBot collects pages for training. ChatGPT search uses OAI-SearchBot, which you can block separately; OpenAI says sites that block OAI-SearchBot won't be shown in ChatGPT search answers, though they can still appear as plain links."
      },
      {
        "q": "Does Google follow Crawl-delay?",
        "a": "No. Google ignores Crawl-delay and sets its crawl rate from how your server responds. Bing and some other crawlers do follow it."
      },
      {
        "q": "How do I change robots.txt on Shopify or WordPress?",
        "a": "Shopify builds robots.txt from the robots.txt.liquid template in your theme, so edit that template instead of uploading a file. WordPress serves a built-in file until you upload your own robots.txt to the site root or change it with an SEO plugin."
      }
    ],
    related: [
      {
        "href": "/tools/xml-sitemap-generator",
        "anchor": "Create an XML sitemap",
        "text": "Crawl your site and download the sitemap your robots.txt points to."
      },
      {
        "href": "/tools/seo-checker",
        "anchor": "Check a page's SEO",
        "text": "See noindex, canonical and robots.txt problems on one page."
      },
      {
        "href": "/tools/redirect-checker",
        "anchor": "Check a redirect",
        "text": "Follow a link through every 301 and 302 hop."
      }
    ],
    featureList: [
      "Presets: allow all, block AI training, WordPress, Shopify, block everything",
      "AI crawler checklist with links to each company's documentation",
      "Allow and Disallow rules per user agent",
      "Crawl-delay and Sitemap lines",
      "robots.txt tester for any address and crawler",
      "Fetch and test a site's live robots.txt",
      "Mistake checks before upload",
      "Copy or download robots.txt"
    ],
  },
  {
    route: "/tools/xml-sitemap-generator",
    title: "About this XML sitemap generator",
    intro: [
      "An XML sitemap lists the pages you want search engines to find, in one file they can read in seconds. This XML sitemap generator builds one by crawling your site the way a search engine does: it starts at the address you enter, follows the links in each page's HTML and checks every page it reaches.",
      "Only pages that should be indexed go in. Pages that redirect, return errors, carry a noindex tag, point their canonical tag elsewhere or are blocked by robots.txt are left out, and the list shows why, so the crawl doubles as a quick health check of your site."
    ],
    howToTitle: "How to create an XML sitemap",
    steps: [
      "Enter your homepage address, such as example.com.",
      "Leave \"Skip addresses with ?parameters\" ticked for most sites. Untick it only if your real pages have a ? in their address.",
      "Press Generate sitemap and wait while the crawler checks your pages. A small site takes seconds; a few hundred pages can take a minute or more.",
      "Look through the Left out and Errors lists. Fix broken links and pages that shouldn't redirect, then crawl again.",
      "Download sitemap.xml and upload it to the root of your site, so it opens at yourdomain.com/sitemap.xml.",
      "Add a Sitemap line to robots.txt and submit the sitemap in Google Search Console, under Sitemaps."
    ],
    featuresTitle: "What it does",
    features: [
      {
        "title": "A crawl, not a guess",
        "text": "Pages are found by following links, the way search engines find them. A page that no link points to won't be found, which is worth knowing: Google may not find it either."
      },
      {
        "title": "Only pages that can be indexed",
        "text": "Each page is checked for its status code, redirects, noindex in the robots meta tag or the X-Robots-Tag header, its canonical tag and robots.txt, and only the clean ones are listed."
      },
      {
        "title": "Clean XML",
        "text": "The file follows the sitemaps.org format Google reads: full addresses, special characters escaped and no duplicates. Optional lastmod dates come from the server's Last-Modified header."
      },
      {
        "title": "Polite and limited",
        "text": "It crawls one site at a time, at most 2 requests a second, follows robots.txt, and stops at 500 pages or 4½ minutes, whichever comes first. If the site answers 429 (too many requests) or 503 (unavailable), the crawl stops straight away."
      }
    ],
    sections: [
      {
        "title": "Why priority and changefreq are left out",
        "paragraphs": [
          "Google says it ignores the priority and changefreq values in sitemaps, so this generator doesn't write them. Google does use lastmod when the dates are consistently accurate, which is why that option is off until you turn it on."
        ]
      },
      {
        "title": "When a generated sitemap isn't enough",
        "paragraphs": [
          "Sites that change often, such as blogs and shops, are better served by a sitemap the site builds itself, so new pages appear without crawling again. WordPress (since version 5.5) serves one at /wp-sitemap.xml, Shopify at /sitemap.xml, and Next.js and most frameworks can build one on every deploy. This tool suits small sites that don't have one, and shows what a crawler can actually reach.",
          "The crawler reads the HTML your server sends. If your menu and links only appear after JavaScript runs, it may find little more than the homepage. Links in the HTML help search engines too, so that's worth fixing either way; the [free website audit](/tools/website-audit) checks the rest of the page."
        ]
      }
    ],
    faqs: [
      {
        "q": "How many pages can it crawl?",
        "a": "Up to 500 addresses per crawl, within 4½ minutes, on the domain you enter. A sitemap file can hold up to 50,000 addresses, so for a bigger site use your platform's built-in sitemap."
      },
      {
        "q": "Why is a page missing from my sitemap?",
        "a": "Either no link leads to it from the pages the crawler reached, or it was left out for the reason shown in the Left out list: a redirect, an error, a noindex tag, a canonical tag pointing to another address or a robots.txt block. Addresses with ?parameters are skipped when that option is ticked."
      },
      {
        "q": "Where do I upload sitemap.xml?",
        "a": "To the root of your site, so it opens at https://yourdomain.com/sitemap.xml. Then add the line Sitemap: https://yourdomain.com/sitemap.xml to robots.txt and submit it in Google Search Console and Bing Webmaster Tools."
      },
      {
        "q": "Does a sitemap improve rankings?",
        "a": "Not directly. It helps search engines find and recrawl your pages, which matters most for new sites, large sites and pages with few links pointing to them."
      },
      {
        "q": "Does it crawl subdomains or other sites?",
        "a": "No. It stays on the exact host it lands on after any redirect from the address you enter, so www.example.com and shop.example.com are crawled separately, and links to other sites aren't followed."
      },
      {
        "q": "Is anything about my site saved?",
        "a": "No. The crawl runs on the server, the results stream to your browser and the sitemap is built in your browser. Nothing is stored."
      }
    ],
    related: [
      {
        "href": "/tools/robots-txt-generator",
        "anchor": "Generate a robots.txt file",
        "text": "Add your sitemap's address to robots.txt and test your rules."
      },
      {
        "href": "/tools/website-audit",
        "anchor": "Run a free website audit",
        "text": "Check SEO, speed, mobile and security in one report."
      },
      {
        "href": "/tools/redirect-checker",
        "anchor": "Check a redirect",
        "text": "See every hop of a page that redirects, with its headers."
      }
    ],
    featureList: [
      "Crawls up to 500 pages on one domain",
      "Follows robots.txt",
      "Leaves out redirects, errors, noindex and canonicalized pages",
      "Reasons for every page left out",
      "Optional lastmod from Last-Modified",
      "Skips ?parameter duplicates",
      "Download or copy sitemap.xml"
    ],
  },
  {
    route: "/tools/redirect-checker",
    title: "About this redirect checker",
    intro: [
      "A redirect sends visitors and search engines from one address to another. This redirect checker follows a link the way a browser does, one hop at a time, and shows every response along the way: the status code, the address it points to and the full response headers.",
      "Use it after moving a site to https, changing domains, renaming pages or making a short link, to confirm that every old address lands on the right page in one permanent step, with no loops, error pages or detours through http."
    ],
    howToTitle: "How to check a redirect",
    steps: [
      "Paste the address you want to check, such as an old page, a domain without www or an http:// link.",
      "Choose who to visit as: our checker, a desktop browser or a phone browser. Some sites send phones to a different address.",
      "Press Check redirects. Each response appears as a step, with its status code and how long it took.",
      "Read the notes. They flag chains, temporary redirects that should be permanent, redirects back to http, loops and final pages that return errors.",
      "Open Response headers on any step to see its exact Location, caching, cookies and security headers."
    ],
    featuresTitle: "What it shows",
    features: [
      {
        "title": "Every hop, in order",
        "text": "Up to 10 redirects are followed. Each step shows the status code and its meaning, whether the redirect is permanent or temporary, and what changed: http to https, adding or removing www, a trailing slash, a new path or a new domain."
      },
      {
        "title": "Full response headers",
        "text": "Each response's headers are listed as the server sent them, so you can check Location, Cache-Control, Set-Cookie, Strict-Transport-Security and anything else."
      },
      {
        "title": "Loops and dead ends",
        "text": "A redirect that leads back to an address already visited is reported as a loop, a chain longer than 10 hops is stopped, and a chain that ends in a 404 or 500 error is flagged."
      },
      {
        "title": "Meta refresh too",
        "text": "If the final page sends visitors on with a meta refresh tag instead of a server redirect, that's flagged as well, because search engines handle a 301 better."
      }
    ],
    sections: [
      {
        "title": "301, 302, 307 and 308: which to use",
        "paragraphs": [
          "301 and 308 are permanent: search engines treat the new address as the one to show in results. 302 and 307 are temporary: the old address usually stays in results. Use 301 or 308 when a page has moved for good, and 302 or 307 only for short-term moves, such as a seasonal page. 307 and 308 also keep the request method, which matters for forms and APIs rather than ordinary links."
        ]
      },
      {
        "title": "Why redirect chains matter",
        "paragraphs": [
          "Each hop is another round trip before the page starts loading, which hurts most on slow mobile connections. Google follows up to 10 hops, but long chains waste crawl time and break if any step breaks. When you move pages, point old redirects straight at the final address, and update your own links so they need no redirect at all. The [free website audit](/tools/website-audit) also checks that the http and www versions of your homepage redirect in one step."
        ]
      }
    ],
    faqs: [
      {
        "q": "What is a redirect chain?",
        "a": "Two or more redirects in a row, such as http://example.com to https://example.com to https://www.example.com. Each extra step slows the page and gives search engines more to follow, so point the first address straight at the last one."
      },
      {
        "q": "Is a 302 redirect bad for SEO?",
        "a": "Not when the move really is temporary. When it's permanent, a 302 tells search engines to keep the old address in results, so use a 301 or 308 instead."
      },
      {
        "q": "Why does my site redirect differently on phones?",
        "a": "Some sites send phones to a separate mobile address, or pick a language or app page from the browser. Choose Phone browser to see the redirects a mobile visitor gets."
      },
      {
        "q": "What does a redirect loop mean?",
        "a": "The redirects lead back to an address already visited, so browsers give up with a \"too many redirects\" error. It's often two settings fighting, such as a plugin forcing www while the host removes it, or https forced in two places."
      },
      {
        "q": "Can I check where a short link goes?",
        "a": "Yes. Paste the short link to see every step to its final destination, which is a safe way to check a link before you open it."
      },
      {
        "q": "Does it follow JavaScript redirects?",
        "a": "No. It follows server redirects (3xx responses) and reports a meta refresh on the final page. JavaScript redirects only happen inside a browser, and search engines handle them less reliably than a 301."
      }
    ],
    related: [
      {
        "href": "/tools/website-audit",
        "anchor": "Run a free website audit",
        "text": "Check SEO, speed, mobile and security in one report."
      },
      {
        "href": "/tools/link-shortener",
        "anchor": "Shorten a link",
        "text": "Make a short link with UTM tags and click stats."
      },
      {
        "href": "/tools/xml-sitemap-generator",
        "anchor": "Create an XML sitemap",
        "text": "List only pages that load without redirects."
      }
    ],
    featureList: [
      "Follows up to 10 redirects",
      "Status code and meaning for every hop",
      "Permanent and temporary redirects labeled",
      "Full response headers per hop",
      "Loop and chain detection",
      "Meta refresh detection",
      "Desktop and phone browser user agents",
      "Shows http to https, www and path changes"
    ],
  },  {
    route: "/tools/broken-link-checker",
    title: "About this broken link checker",
    intro: [
      "A broken link sends visitors to an error page instead of what they clicked for. This broken link checker crawls your site the way a search engine does, reading up to 100 pages, and tests every link on them: links between your own pages, links to files such as PDFs and images, and links to other websites.",
      "Each broken link is listed with the pages it's on and its link text, so you know exactly where to fix it. Links that return 404 (not found), 410 (gone) or a server error count as broken. Some sites refuse automated checks, so those links are listed separately instead of being called broken."
    ],
    howToTitle: "How to find broken links on your website",
    steps: [
      "Enter your homepage address, such as example.com.",
      "Leave \"Also check links to other websites\" ticked to test outgoing links too, or untick it for a faster check of your own pages.",
      "Press Check links. The checker reads your pages first, then tests the links it found. A small site takes under a minute; 100 pages with many outgoing links can take a few minutes.",
      "Open the Broken list. Each entry shows the error, the link's address and the pages it appears on, with the link text.",
      "Fix each link in your site's editor: change it to the right address, point it at a replacement page or remove it. If you moved a page, also add a 301 redirect from its old address.",
      "Download the CSV to share the list or work through it, then run the check again."
    ],
    featuresTitle: "What it checks",
    features: [
      {
        "title": "Your pages and files",
        "text": "Links between your own pages are checked as the crawler reads them, following redirects to the page they end on. Links to PDFs, images and pages the crawl didn't reach get a quick request of their own."
      },
      {
        "title": "Links to other sites",
        "text": "Outgoing links are tested with a HEAD request, falling back to GET when a server refuses HEAD, and redirects are followed to the final page. Up to 300 addresses are tested per check."
      },
      {
        "title": "Where each link is",
        "text": "Every broken link lists the pages it's on, up to 25, with the link's text, so you can find it in your editor. The CSV has one row per link and page."
      },
      {
        "title": "Gentle on every site",
        "text": "At most 2 requests a second to any one site, robots.txt is followed on yours, and a site that answers 429 (too many requests) or 503 (unavailable) isn't asked again during that check."
      }
    ],
    sections: [
      {
        "title": "Broken, or couldn't be checked?",
        "paragraphs": [
          "A link is broken when the server answers 404 (not found), 410 (gone), another 4xx error or a 5xx server error, when its domain doesn't exist, or when its redirects go round in a loop. Those need fixing.",
          "Some sites, including many social networks, refuse automated requests with 403, 429 or 999, or need a login (401). That says nothing about whether the link works for people, so those links are listed under Couldn't check. Open them in your browser to be sure."
        ]
      },
      {
        "title": "Why broken links matter",
        "paragraphs": [
          "Visitors who hit an error page often leave, and every broken internal link is a dead end for search engines crawling your site. Fixing them keeps people moving through your pages and lets crawlers reach everything you link to. The [XML sitemap generator](/tools/xml-sitemap-generator) uses the same crawler to list the pages that load cleanly."
        ]
      }
    ],
    faqs: [
      {
        "q": "How many pages does it check?",
        "a": "Up to 100 pages on the domain you enter, plus up to 300 other addresses linked from them: files, pages the crawl didn't reach and other websites. The crawl gets 2½ minutes and the whole check 4½ minutes, so a very slow site may be checked only in part."
      },
      {
        "q": "Why is a link that works listed under Couldn't check?",
        "a": "The site refused or limited our automated request, usually with 403, 429 or 999. Many social networks and some shops do this. It isn't proof the link is broken, so open it in a browser to confirm."
      },
      {
        "q": "Does it check images, scripts and stylesheets?",
        "a": "It checks links (a and area tags), including links that point to images, PDFs and other files. Images displayed on the page, scripts and stylesheets aren't checked."
      },
      {
        "q": "Does it follow robots.txt?",
        "a": "Yes, on your site. Addresses robots.txt asks crawlers or Googlebot to stay out of aren't read or tested, and the summary counts them."
      },
      {
        "q": "Will it slow down my site?",
        "a": "It asks for at most 2 pages a second, only one check of a site runs at a time, and it stops as soon as your server answers 429 or 503."
      },
      {
        "q": "Is anything about my site saved?",
        "a": "Nothing about your pages or links. The check runs on the server and the results stream to your browser. Only salted, hashed counters are kept for the usage limits."
      }
    ],
    related: [
      {
        "href": "/tools/xml-sitemap-generator",
        "anchor": "Create an XML sitemap",
        "text": "List the pages that load without errors or redirects."
      },
      {
        "href": "/tools/redirect-checker",
        "anchor": "Check a redirect",
        "text": "See every hop of a link that redirects, with its headers."
      },
      {
        "href": "/tools/website-audit",
        "anchor": "Run a free website audit",
        "text": "Check SEO, speed, mobile and security in one report."
      }
    ],
    featureList: [
      "Crawls up to 100 pages on one domain",
      "Tests links to your pages, files and other sites",
      "Flags 404, 410 and server errors",
      "Pages and link text for every broken link",
      "Separate list for sites that refuse automated checks",
      "Follows robots.txt",
      "At most 2 requests a second per site",
      "CSV download"
    ],
  },
  {
    route: "/tools/schema-markup-generator",
    title: "About this schema markup generator",
    intro: [
      "Schema markup is a block of code that describes a page in a vocabulary search engines understand: this is a bakery, open 9 to 6, at this address; this is a product that costs ₱1,499 and is in stock. Google uses it to understand the page and, for some types, to show extra details in results.",
      "This schema markup generator writes that code as JSON-LD, the format Google recommends. Pick a type, fill in the form and copy the finished script tag. Every field is labeled as required or recommended by Google, and the checks flag anything missing or malformed before you test it."
    ],
    howToTitle: "How to add schema markup to a page",
    steps: [
      "Choose what the page is about: local business, organization, article, product, FAQ page, event, person or breadcrumbs.",
      "Fill in the fields. Start with the ones marked Required, then add the Recommended ones you have.",
      "Read the checks under the code and correct anything they flag.",
      "Press Copy code and paste the script tag into the page's HTML, in the head or the body.",
      "Open Google's Rich Results Test, choose Code, paste the code and press Test code. Once the page is live, test its address and request indexing in Search Console."
    ],
    featuresTitle: "What it does",
    features: [
      {
        "title": "Eight types",
        "text": "Local business (with 35 business types, opening hours and map location), organization, article, product, FAQ page, event, person (as a profile page) and breadcrumbs."
      },
      {
        "title": "Google's rules built in",
        "text": "Fields follow Google's structured data documentation and are marked Required or Recommended, with notes where Google limits a feature, such as event results that only show in some countries."
      },
      {
        "title": "Checks as you type",
        "text": "Addresses, emails, phone numbers, prices, currency codes, dates and barcodes are checked, and so are mistakes like an event that ends before it starts."
      },
      {
        "title": "Ready to paste",
        "text": "The output is a complete script tag, with dates in ISO 8601 format and your time zone, empty fields left out and special characters escaped."
      }
    ],
    sections: [
      {
        "title": "Which type should I use?",
        "paragraphs": [
          "Use the type that matches what the page is mainly about. A homepage or About page usually gets Organization, or Local business if customers can visit you. Blog posts get Article, product pages get Product and a page for one event gets Event. Breadcrumbs can go on almost any page below the homepage, alongside another type."
        ]
      },
      {
        "title": "Rules Google enforces",
        "paragraphs": [
          "Markup has to describe what visitors can see on the page. Google can ignore markup, or take manual action against a site, when it describes hidden content, fake reviews or something other than the page. That's why ratings and reviews aren't in this generator: add them only for genuine reviews shown on the page.",
          "Valid markup doesn't guarantee a rich result; Google decides when to show one, and it retires features over time. It stopped showing FAQ rich results in May 2026, though FAQ markup is still valid schema.org. To preview the title and description of your result, use the [SERP preview](/tools/serp-snippet-preview)."
        ]
      }
    ],
    faqs: [
      {
        "q": "What is JSON-LD?",
        "a": "JavaScript Object Notation for Linked Data: structured data written as JSON inside a script tag, separate from the page's visible HTML. Google recommends it because it's the easiest format to add and maintain."
      },
      {
        "q": "Where do I put the code?",
        "a": "Anywhere in the page's HTML, in the head or the body. Each page gets its own markup describing that page."
      },
      {
        "q": "Can I use more than one type on a page?",
        "a": "Yes. Add one script tag per type, for example Organization and Breadcrumbs on an About page. Generate each one here and paste them one after the other."
      },
      {
        "q": "Will schema markup improve my rankings?",
        "a": "Not directly. It helps Google understand the page and can make it eligible for rich results, which can make your listing stand out. Useful content and a fast, crawlable site matter more."
      },
      {
        "q": "Why doesn't my FAQ markup show in Google?",
        "a": "Google stopped showing FAQ rich results in May 2026, for every site. The markup is still valid, but it won't change how your result looks in Google."
      },
      {
        "q": "Does Google show event results in the Philippines?",
        "a": "Not at the moment. Google lists Australia, Brazil, Canada, Germany, India, Latin America, Spain, the UK and the US for event results. The markup still describes your event clearly."
      },
      {
        "q": "Is what I type saved?",
        "a": "No. The code is built in your browser, and nothing you type is sent anywhere."
      }
    ],
    related: [
      {
        "href": "/tools/serp-snippet-preview",
        "anchor": "Preview your Google result",
        "text": "See your title and meta description at Google's widths."
      },
      {
        "href": "/tools/meta-tag-checker",
        "anchor": "Check a page's meta tags",
        "text": "See a live page's title, description and social previews."
      },
      {
        "href": "/tools/website-audit",
        "anchor": "Run a free website audit",
        "text": "Check SEO, speed, mobile and security in one report."
      }
    ],
    featureList: [
      "Local business, organization, article, product, FAQ, event, person and breadcrumb markup",
      "Fields marked required or recommended by Google",
      "Checks for missing and malformed values",
      "Opening hours, map location and 35 business types",
      "Time zones for dates",
      "Copy-ready JSON-LD script tag",
      "Links to Google's Rich Results Test and the schema.org validator",
      "Runs in your browser"
    ],
  },
  {
    route: "/tools/serp-snippet-preview",
    title: "About this SERP preview tool",
    intro: [
      "Your title tag and meta description are usually the first thing searchers read about your page. This SERP preview tool shows an approximation of how they'll look in a Google result on desktop and phones, so you can see where long text gets cut off before you publish.",
      "Google shortens titles and descriptions by width, not by a set number of characters: a title full of wide letters like W and M runs out of room sooner than one with narrow letters. The meters measure your text's width in pixels, in Arial as most SEO tools do, and compare it with the commonly used limits."
    ],
    howToTitle: "How to preview your Google result",
    steps: [
      "Type or paste your page's title tag.",
      "Add the meta description.",
      "Enter the page's address to see it the way Google shows it, with the site name and path above the title.",
      "Switch between Desktop and Phone and watch the meters: green fits, amber is short and red will probably be cut off.",
      "If you like, add the words people search for to see them in bold, and a date if Google shows one for the page.",
      "Copy the finished title and meta description tags into your page's head."
    ],
    featuresTitle: "What it shows",
    features: [
      {
        "title": "Pixel widths, not just characters",
        "text": "The title is measured against about 600 pixels, and the description against about 920 pixels on desktop and 680 on phones, in 20 and 14 pixel Arial."
      },
      {
        "title": "Cut where Google cuts",
        "text": "Text that doesn't fit is shortened at a word break and ends with ..., the way Google shortens long results."
      },
      {
        "title": "Desktop and phone",
        "text": "See the result at desktop width and at phone width, with your site name, address path, bold search words and an optional date."
      },
      {
        "title": "Copy-ready tags",
        "text": "The title and meta description tags are written for you, with special characters escaped."
      }
    ],
    sections: [
      {
        "title": "How long should a title and meta description be?",
        "paragraphs": [
          "Aim for a title of about 50 to 60 characters that starts with what the page is about, and a description of about 120 to 155 characters that says what the visitor gets. Shorter is fine if it's complete; there's no bonus for using every pixel.",
          "Google sometimes rewrites titles and writes its own description from the page, especially when yours doesn't match the search. A clear, accurate description of the page gives yours the best chance of being shown."
        ]
      },
      {
        "title": "Check a live page",
        "paragraphs": [
          "To see the title and description a published page actually has, with its social sharing previews, use the [meta tag checker](/tools/meta-tag-checker). The [schema markup generator](/tools/schema-markup-generator) adds structured data to the same page."
        ]
      }
    ],
    faqs: [
      {
        "q": "Why pixels instead of characters?",
        "a": "Google's result column has a fixed width, so how much fits depends on the letters: 60 narrow characters can fit where 45 wide ones don't."
      },
      {
        "q": "Is this exactly what Google shows?",
        "a": "No, it's an approximation. Google doesn't publish its limits, changes its layout from time to time and may rewrite your title or description. The limits here are the working targets SEO tools commonly use."
      },
      {
        "q": "Why does Google show a different description?",
        "a": "Google picks the snippet it thinks best answers the search. It often uses your meta description when it describes the page well, and writes its own from the page text when it doesn't or when there isn't one."
      },
      {
        "q": "Does the meta description affect rankings?",
        "a": "Not directly, but a clear description can lead more people to click your result."
      },
      {
        "q": "Is my text saved?",
        "a": "No. Everything runs in your browser."
      }
    ],
    related: [
      {
        "href": "/tools/meta-tag-checker",
        "anchor": "Check a page's meta tags",
        "text": "See the title and description a live page really has."
      },
      {
        "href": "/tools/schema-markup-generator",
        "anchor": "Generate schema markup",
        "text": "Write JSON-LD for your business, articles or products."
      },
      {
        "href": "/tools/seo-checker",
        "anchor": "Check a page's SEO",
        "text": "Find title, heading and indexing problems on one page."
      }
    ],
    featureList: [
      "Desktop and phone previews",
      "Pixel-width meters for title and description",
      "Shortens text at a word break, as Google does",
      "Site name and breadcrumb address",
      "Bold search words",
      "Optional date",
      "Copy title and meta description tags",
      "Runs in your browser"
    ],
  },  {
    route: "/tools/word-counter",
    title: "About this word counter",
    intro: [
      "This word counter counts words, characters, sentences and paragraphs as you type, and estimates how long your text takes to read. Paste a blog post, an essay, a product description or a social media caption, and every number updates at once.",
      "It also checks your text against the limits you write for most often: the width Google shows for a page title and a meta description, and the length of an X post, an Instagram caption and a LinkedIn post. The keyword density table shows which words and phrases you repeat most."
    ],
    howToTitle: "How to count words and characters",
    steps: [
      "Type or paste your text into the box. The counts update as you write.",
      "Read the word count and the character count, with and without spaces, beside the box (below it on phones).",
      "Check the reading time, or the reading-aloud time if you're writing a speech or a video script.",
      "Look at Does it fit? to see whether the text works as a page title, meta description, X post, Instagram caption or LinkedIn post.",
      "Use Keyword density to see the words and phrases you use most, and type a focus keyword to count how often it appears.",
      "Press Clear to start again. Nothing is saved or sent anywhere."
    ],
    featuresTitle: "What it counts",
    features: [
      {
        "title": "Words and characters",
        "text": "Words, characters with and without spaces, sentences and paragraphs. An emoji or a flag counts as one character, and joined words such as e-mail and don't count as one word."
      },
      {
        "title": "Reading time",
        "text": "Based on an average adult silent reading speed of 238 words a minute, and 183 words a minute for reading aloud, from Marc Brysbaert's 2019 review of reading-speed studies."
      },
      {
        "title": "Platform limits",
        "text": "Page titles (about 600 pixels wide) and meta descriptions (about 920 pixels on desktop) in Google, 280 characters on X, 2,200 characters and 30 hashtags on Instagram, and 3,000 characters on LinkedIn."
      },
      {
        "title": "Keyword density",
        "text": "Your most used words and two- or three-word phrases, with common English and Filipino words left out if you like, plus a count for one focus keyword."
      }
    ],
    sections: [
      {
        "title": "How X counts characters",
        "paragraphs": [
          "X doesn't count every character the same way. Under its published rules, a link counts as 23 characters however long it is, every emoji counts as 2, and Chinese, Japanese and Korean characters count as 2. Letters, numbers, punctuation and spaces count as 1. The X post row follows those rules, so its number can be higher than the plain character count.",
          "Instagram and LinkedIn don't say how they count emoji, so this counter counts each emoji once for them. If a caption is close to the limit and full of emoji, leave a little room."
        ]
      },
      {
        "title": "What keyword density tells you",
        "paragraphs": [
          "Keyword density is how often a word or phrase appears, divided by the total number of words. A word used 10 times in a 500-word article has a density of 2%.",
          "Google doesn't publish a target density, and its spam policies name keyword stuffing: repeating words or phrases so often that the text sounds unnatural. Use the table to spot words you overuse and to check that your main topic actually comes up, then write for the reader. The [SERP snippet preview](/tools/serp-snippet-preview) shows how your title and description look in search results."
        ]
      }
    ],
    faqs: [
      {
        "q": "How does it count words?",
        "a": "A word is a run of letters or numbers. Words joined by an apostrophe or a hyphen, such as don't and e-mail, count as one word, and so do numbers such as 1,000 and 3.5. Each Chinese or Japanese character counts as a word, as in most word processors."
      },
      {
        "q": "How is reading time worked out?",
        "a": "Your word count divided by 238 words a minute, the average silent reading speed for non-fiction found in Brysbaert's 2019 review of reading-speed studies. Reading aloud uses 183 words a minute from the same review. People vary, so treat both as estimates."
      },
      {
        "q": "What are the character limits on X, Instagram and LinkedIn?",
        "a": "A standard post on X can have 280 characters. An Instagram caption can have 2,200 characters, 30 hashtags and 20 @ tags, according to Meta's developer documentation. A LinkedIn post can have 3,000 characters."
      },
      {
        "q": "How long should a title and meta description be?",
        "a": "Google cuts titles and descriptions by width, not by a set number of characters. Titles up to about 600 pixels and descriptions up to about 920 pixels on desktop usually show in full, and phones show less of the description. Google doesn't publish exact limits, so treat these as working estimates."
      },
      {
        "q": "Is my text saved or sent anywhere?",
        "a": "No. Everything is counted in your browser, and your text isn't uploaded or stored. If you accept analytics, we only record that the tool was used, never what you typed."
      },
      {
        "q": "Does it work with Filipino text?",
        "a": "Yes. Words and characters are counted the same way in any language, and the common words you can leave out of keyword density include Filipino words such as ang, ng, sa and mga as well as English ones."
      }
    ],
    related: [
      {
        "href": "/tools/serp-snippet-preview",
        "anchor": "Preview your Google result",
        "text": "See your title and meta description as a search result, with pixel widths."
      },
      {
        "href": "/tools/meta-tag-checker",
        "anchor": "Check a page's meta tags",
        "text": "Read the title, description and social tags of a live page."
      },
      {
        "href": "/tools/utm-builder",
        "anchor": "Build a tracked link",
        "text": "Add UTM tags to the links you share in posts."
      }
    ],
    featureList: [
      "Word, character, sentence and paragraph counts",
      "Characters with and without spaces",
      "Reading and reading-aloud time",
      "Google title and meta description width",
      "X, Instagram and LinkedIn limits",
      "Keyword density for words and phrases",
      "Focus keyword count",
      "Runs in your browser"
    ],
  },
  {
    route: "/tools/http-header-checker",
    title: "About this HTTP header and SSL checker",
    intro: [
      "Each time a browser loads a page, the server sends response headers before the page itself: the status code, the type of content, caching rules and a set of security instructions. This HTTP header checker shows all of them for any public address, after following redirects to the final page.",
      "It grades the security headers that protect your visitors, such as HSTS and Content Security Policy, and reads the SSL certificate of the same host: who issued it, which names it covers, when it expires and whether the chain is complete."
    ],
    howToTitle: "How to check HTTP headers and an SSL certificate",
    steps: [
      "Enter an address, such as example.com or the full address of a page.",
      "Choose who to visit as. Our checker suits most sites; pick Desktop browser or Phone browser if a site treats browsers differently.",
      "Press Check headers. Redirects are followed to the final page.",
      "Read Security headers. Each one is marked Good, Needs work, Missing or Optional, with the fix.",
      "Check SSL certificate for the expiry date, the names it covers and the certificate chain.",
      "Copy the full list of response headers if you need to send it to your developer or host."
    ],
    featuresTitle: "What it checks",
    features: [
      {
        "title": "Every response header",
        "text": "The full list from the final response, after up to 10 redirects, with a copy button. Only the headers are requested; the page itself isn't downloaded."
      },
      {
        "title": "Five key security headers",
        "text": "Strict-Transport-Security (HSTS), Content-Security-Policy, clickjacking protection (frame-ancestors or X-Frame-Options), X-Content-Type-Options and Referrer-Policy, each graded with a fix."
      },
      {
        "title": "Optional extras",
        "text": "Permissions-Policy, Cross-Origin-Opener-Policy and the outdated X-XSS-Protection, plus headers that show which server software and version you run."
      },
      {
        "title": "SSL certificate details",
        "text": "Issuer, the names it covers, valid-from and expiry dates, key type, signature, TLS version, cipher, HTTP/2 support and the certificate chain."
      }
    ],
    sections: [
      {
        "title": "Common certificate problems",
        "paragraphs": [
          "Expired: the certificate's end date has passed, and browsers show a full-page warning. Wrong name: the certificate doesn't list the address you visited, often the www version or a subdomain added later. Self-signed or untrusted root: no browser trusts whoever signed it.",
          "Missing intermediate: the server sends only your certificate, not the one that links it to a trusted root. Some desktop browsers repair this on their own, so the site looks fine to you while phones, apps and search engine crawlers fail. Installing the full chain, often a file called fullchain.pem or a CA bundle, fixes it."
        ]
      },
      {
        "title": "Why certificates expire sooner now",
        "paragraphs": [
          "Since 15 March 2026, publicly trusted SSL certificates can be valid for at most 200 days under the CA/Browser Forum's Baseline Requirements. The maximum drops to 100 days on 15 March 2027 and to 47 days on 15 March 2029, so automatic renewal, which most hosts and Let's Encrypt offer, is the practical way to keep up."
        ]
      },
      {
        "title": "About HSTS preload",
        "paragraphs": [
          "The HSTS preload list builds HTTPS-only rules into browsers. It asks for a max-age of at least one year (31536000 seconds), includeSubDomains and preload, and every subdomain must work over HTTPS. Leaving the list is slow, so add preload only when you're sure. The [redirect checker](/tools/redirect-checker) shows whether http:// goes to https:// in one step."
        ]
      }
    ],
    faqs: [
      {
        "q": "What are HTTP response headers?",
        "a": "Short lines of information a server sends before the page: the status code, the type of content, how long it can be cached, cookies and security rules for the browser. Visitors don't see them, but browsers and search engines act on them."
      },
      {
        "q": "Which security headers should every site send?",
        "a": "Strict-Transport-Security (HSTS) once the whole site works over HTTPS, a Content-Security-Policy, protection against framing (frame-ancestors or X-Frame-Options), X-Content-Type-Options: nosniff and a Referrer-Policy. This checker grades those five and lists optional extras."
      },
      {
        "q": "Why does Content Security Policy say Needs work?",
        "a": "Usually because the policy allows 'unsafe-inline' for scripts, which lets injected inline scripts run and undoes most of its protection. Replacing it with nonces or hashes for the scripts you need fixes that."
      },
      {
        "q": "Should I still use X-XSS-Protection?",
        "a": "No. It's deprecated: modern browsers ignore it, and in some older ones it could create security holes. Remove it or set it to 0, and rely on a Content-Security-Policy instead."
      },
      {
        "q": "How long is an SSL certificate valid?",
        "a": "At most 200 days for certificates issued since 15 March 2026, falling to 100 days in March 2027 and 47 days in March 2029. Let's Encrypt's standard certificates last 90 days. Turn on automatic renewal so expiry never catches you out."
      },
      {
        "q": "Is anything about the site stored?",
        "a": "No. The checker makes one request to the address, plus any redirects, and opens one secure connection to read the certificate, much like a browser visit. Private and local network addresses are refused, and the results go straight to your browser."
      }
    ],
    related: [
      {
        "href": "/tools/redirect-checker",
        "anchor": "Check a redirect",
        "text": "See every hop between http://, https://, www and the final page."
      },
      {
        "href": "/tools/website-audit",
        "anchor": "Run a free website audit",
        "text": "Check SEO, speed, mobile and security in one report."
      },
      {
        "href": "/tools/broken-link-checker",
        "anchor": "Find broken links",
        "text": "Crawl your site for links that return 404 or server errors."
      }
    ],
    featureList: [
      "All response headers after redirects",
      "Grades five key security headers",
      "A fix for each missing or weak header",
      "Flags software versions on show",
      "SSL certificate issuer, names and expiry",
      "Certificate chain, TLS version and cipher",
      "HTTP/2 check",
      "Visit as our checker, a desktop or a phone browser"
    ],
  },  {
    route: "/tools/base64-encode-decode",
    title: "About this Base64 encoder and decoder",
    intro: [
      "Base64 writes any data, such as text, an image or a PDF, using only 64 characters that are safe to put in text: A to Z, a to z, 0 to 9, + and /, with = as padding at the end. It's how email attachments travel, how small images are embedded in HTML and CSS as data URIs, and how JSON APIs and JSON Web Tokens carry binary data.",
      "This tool encodes text or a file to Base64 and decodes Base64 back. When the decoded data is a file rather than text, it tells you what kind of file it is, previews images and lets you download the file. Everything runs in your browser."
    ],
    howToTitle: "How to encode or decode Base64",
    steps: [
      "Choose Encode to Base64 or Decode Base64.",
      "To encode, type or paste text, or press Or encode a file and pick a file up to 5 MB.",
      "Tick URL-safe Base64 or a line break every 76 characters if the place you're pasting into needs them. For a file, tick As a data URI to get a link you can use in HTML or CSS.",
      "To decode, paste the Base64 or a whole data: URI. Line breaks and spaces are ignored.",
      "Copy the result, or press Download file when the Base64 holds an image, a PDF or another file.",
      "Press Decode this or Encode this to send the result back the other way."
    ],
    featuresTitle: "What it does",
    features: [
      {
        "title": "Text in any language",
        "text": "Text is converted to bytes as UTF-8 before encoding, so accents, ñ, emoji and other scripts decode back exactly as typed."
      },
      {
        "title": "Files and data URIs",
        "text": "Encode any file up to 5 MB, as plain Base64 or as a data: URI with its file type, ready for an img tag or a CSS background."
      },
      {
        "title": "Decoded files recognized",
        "text": "PNG, JPEG, GIF, WebP and AVIF images get a preview. PDFs, ZIP and Office files, MP3, MP4, fonts and more are named and can be downloaded."
      },
      {
        "title": "Clear errors",
        "text": "When Base64 won't decode, the message says why and where: a character Base64 doesn't use, padding in the middle, or text cut off when it was copied."
      }
    ],
    sections: [
      {
        "title": "Base64 isn't encryption",
        "paragraphs": [
          "Anyone can decode Base64, with this tool or one line of code, so it doesn't hide anything. Don't use it to protect passwords, API keys or personal data. It exists to move data safely through systems built for text, not to keep it secret.",
          "Base64 also makes data bigger: every 3 bytes become 4 characters, so the encoded version is about a third larger than the original, plus any line breaks."
        ]
      },
      {
        "title": "Standard and URL-safe Base64",
        "paragraphs": [
          "Standard Base64 uses + and /, which have special meanings in web addresses and file names. URL-safe Base64, called base64url in RFC 4648, uses - and _ instead and usually leaves out the = padding. JSON Web Tokens use it; the [JWT decoder](/tools/jwt-decoder) reads them part by part.",
          "When you decode, you don't need to say which kind you have: the tool accepts both, with or without padding."
        ]
      },
      {
        "title": "When to use a data URI",
        "paragraphs": [
          "A data URI puts a file straight into your HTML or CSS, so the browser doesn't make a separate request for it. That suits small icons and simple graphics. For photos and larger images it usually costs more than it saves, because the page itself gets about a third bigger and the image can't be cached on its own. [Compress the image](/tools/image-compressor) first if you do embed one."
        ]
      }
    ],
    faqs: [
      {
        "q": "What is Base64 used for?",
        "a": "Sending binary data, such as images, PDFs or keys, through systems that only handle text: email attachments, data URIs in HTML and CSS, JSON APIs, JSON Web Tokens and configuration files."
      },
      {
        "q": "Is Base64 encryption?",
        "a": "No. Base64 is an encoding, and anyone can decode it without a key. Never use it to protect passwords or private data."
      },
      {
        "q": "How do I convert an image to Base64?",
        "a": "Choose Encode to Base64, press Or encode a file and pick the image. Tick As a data URI if you want to use it in an img tag or a CSS url(), then copy the result."
      },
      {
        "q": "How do I convert Base64 to an image?",
        "a": "Choose Decode Base64 and paste the Base64 or the whole data:image URI. If it's an image, you'll see a preview, and Download file saves it with the right file extension."
      },
      {
        "q": "Why won't my Base64 decode?",
        "a": "Usually because part of it was lost when it was copied, or it contains a character Base64 doesn't use. The error message gives the position of the problem. Spaces and line breaks are fine; they're ignored."
      },
      {
        "q": "Is my text or file uploaded?",
        "a": "No. Encoding and decoding happen in your browser, and nothing you paste or pick is sent anywhere or stored. If you accept analytics, we only record which mode was used."
      }
    ],
    related: [
      {
        "href": "/tools/jwt-decoder",
        "anchor": "Decode a JWT",
        "text": "Read the header, payload and expiry of a JSON Web Token."
      },
      {
        "href": "/tools/url-encode-decode",
        "anchor": "Encode or decode a URL",
        "text": "Percent-encode text for links and query strings, or decode it."
      },
      {
        "href": "/tools/image-compressor",
        "anchor": "Compress an image",
        "text": "Make an image smaller before you embed it as a data URI."
      }
    ],
    featureList: [
      "Encode text or files to Base64",
      "Decode Base64 to text or a file",
      "URL-safe Base64 (base64url)",
      "Data URIs for HTML and CSS",
      "Image preview and file type detection",
      "Download decoded files",
      "76-character line breaks for email",
      "Runs in your browser"
    ],
  },
  {
    route: "/tools/url-encode-decode",
    title: "About this URL encoder and decoder",
    intro: [
      "A web address can only contain certain characters. Spaces, accented letters, emoji and symbols such as & and # have to be written as a % sign followed by two hexadecimal digits for each byte, so a space becomes %20 and é becomes %C3%A9. This is called URL encoding or percent-encoding.",
      "This tool encodes text for a link or a query string and decodes encoded text back into something you can read. Paste a whole address to see each query parameter decoded in a table, which is handy for checking tracking links and redirects."
    ],
    howToTitle: "How to URL encode or decode text",
    steps: [
      "Choose Encode or Decode.",
      "Type or paste your text. The result updates as you type.",
      "When encoding, choose A value for a query string if you're encoding one part of a link, or A whole URL if you're encoding a complete address.",
      "Tick Spaces as + if the system you're sending to expects HTML form encoding.",
      "When decoding, leave Read + as a space on for query strings, and turn it off if a + in your text means a real plus sign.",
      "Copy the result, or check the URL breakdown for each decoded query parameter."
    ],
    featuresTitle: "What it does",
    features: [
      {
        "title": "Values or whole addresses",
        "text": "Encode a single value, which also encodes / ? & = and #, or a whole address, which keeps them so the link still works."
      },
      {
        "title": "Any language",
        "text": "Text is encoded as UTF-8, the standard for web addresses, so Filipino, Chinese or emoji characters survive the round trip."
      },
      {
        "title": "Spots double encoding",
        "text": "If decoded text still contains codes such as %20, it was probably encoded twice. One click decodes it again."
      },
      {
        "title": "Query parameters decoded",
        "text": "Paste a link with UTM tags or other parameters to see each name and value decoded in a table."
      }
    ],
    sections: [
      {
        "title": "%20 or +?",
        "paragraphs": [
          "Both can mean a space, but not everywhere. In the query string of a link built by an HTML form, + means a space. In the path of an address, + is a plus sign and only %20 means a space. %20 is safe in both places, so it's the better default; use + only when the system you're sending to asks for it.",
          "When decoding, the same rule applies in reverse. If a + in your text is a real plus sign, such as in a phone number like +63, turn off Read + as a space."
        ]
      },
      {
        "title": "Which characters get encoded",
        "paragraphs": [
          "RFC 3986, the standard for web addresses, never needs letters, digits and the four symbols - _ . ~ to be encoded. Encoding a value also encodes the characters that give a URL its structure, such as / ? & = and #, so a value containing them can't break the link. Encoding a whole address leaves those alone.",
          "If you're building links with campaign tags, the [UTM builder](/tools/utm-builder) encodes each value for you."
        ]
      }
    ],
    faqs: [
      {
        "q": "What is URL encoding?",
        "a": "Writing characters that aren't allowed in a web address as a % sign and two hexadecimal digits for each byte of their UTF-8 form. A space becomes %20, & becomes %26 and é becomes %C3%A9. It's also called percent-encoding."
      },
      {
        "q": "What does %20 mean in a URL?",
        "a": "A space. 20 is the hexadecimal code for the space character, so %20 stands for one space. In query strings from forms you may also see + used for a space."
      },
      {
        "q": "What's the difference between encoding a value and a whole URL?",
        "a": "A value, such as a search term or a UTM tag, has / ? & = and # encoded so it can't be mistaken for part of the address. A whole URL keeps those characters, because they're what make the link work. JavaScript's encodeURIComponent and encodeURI do the same two jobs."
      },
      {
        "q": "Why does my decoded URL still have % codes in it?",
        "a": "It was probably encoded twice: the % of %20 became %25, giving %2520. Press Decode again to decode the result a second time."
      },
      {
        "q": "Why does decoding fail?",
        "a": "Either a % isn't followed by two hexadecimal digits, which happens when a literal % sign wasn't encoded as %25, or the bytes aren't UTF-8 text, which happens with addresses made by some older systems. The error gives the position."
      },
      {
        "q": "Is my text sent anywhere?",
        "a": "No. Encoding and decoding happen in your browser, and nothing you type is uploaded or stored. If you accept analytics, we only record which mode was used."
      }
    ],
    related: [
      {
        "href": "/tools/utm-builder",
        "anchor": "Build a UTM link",
        "text": "Add campaign tags to a link, with each value encoded for you."
      },
      {
        "href": "/tools/redirect-checker",
        "anchor": "Check a redirect",
        "text": "See every hop a link takes before it reaches the final page."
      },
      {
        "href": "/tools/base64-encode-decode",
        "anchor": "Encode or decode Base64",
        "text": "Convert text and files to Base64 and back."
      }
    ],
    featureList: [
      "Percent-encode text, values or whole URLs",
      "Decode %XX codes and + back to text",
      "UTF-8 for any language and emoji",
      "Spaces as %20 or +",
      "Double-encoding detection",
      "Query parameters decoded in a table",
      "Error position for broken codes",
      "Runs in your browser"
    ],
  },
  {
    route: "/tools/jwt-decoder",
    title: "About this JWT decoder",
    intro: [
      "A JSON Web Token, or JWT, is a compact way for one system to pass facts, called claims, to another: who a user is, what they may do and when that access ends. Sign-in systems and APIs use them as access tokens and ID tokens. A JWT is three parts separated by dots, a header, a payload and a signature, each written in URL-safe Base64.",
      "This decoder splits a token into its parts, shows the header and payload as formatted JSON, explains each standard claim and tells you whether the token has expired. It runs in your browser, so the token isn't sent anywhere."
    ],
    howToTitle: "How to decode a JWT",
    steps: [
      "Paste the token into the box. A leading Bearer and surrounding quotes are removed for you.",
      "See the token split into its colored parts: header, payload and signature.",
      "Read the status line to see whether the token has expired, isn't valid yet or has no expiry.",
      "Check the Header for the signing algorithm, and the Payload for every claim the token carries.",
      "Use Standard claims to see what iss, sub, aud, exp, nbf and iat mean, with dates in your local time.",
      "Copy the header or payload JSON if you need it elsewhere. Press Try an example to see a sample token."
    ],
    featuresTitle: "What it shows",
    features: [
      {
        "title": "Header and payload",
        "text": "Both decoded and formatted as JSON, with copy buttons. A payload that isn't JSON is shown as plain text."
      },
      {
        "title": "Claims explained",
        "text": "The registered claims from RFC 7519, such as issuer, subject, audience and token ID, plus common sign-in claims, each with a plain-English meaning."
      },
      {
        "title": "Expiry check",
        "text": "exp, nbf, iat and auth_time shown as dates in your time zone, with how long ago or from now, and a clear expired, not-yet-valid or valid status."
      },
      {
        "title": "Algorithm notes",
        "text": "What HS256, RS256, ES256, PS256 and EdDSA mean, a warning for unsigned tokens, and support for encrypted tokens, whose header can still be read."
      }
    ],
    sections: [
      {
        "title": "Decoding isn't verifying",
        "paragraphs": [
          "Anyone can decode a JWT; the payload is only Base64url-encoded, not encrypted. The signature proves the token came from whoever holds the key and hasn't been changed, but checking it needs the secret or public key and should happen on your server, with a maintained JWT library. This tool doesn't check signatures, so a decoded token shows what it claims, not that it's genuine.",
          "Because the payload is readable by anyone who has the token, don't put passwords or private data in it. If the contents must stay secret, the token needs to be encrypted (a JWE), which has five parts instead of three."
        ]
      },
      {
        "title": "How JWT times work",
        "paragraphs": [
          "exp, nbf and iat are written as the number of seconds since 1 January 1970 UTC, also called Unix time; the [Unix timestamp converter](/tools/unix-timestamp-converter) turns any of them into a date. exp is when the token stops being accepted, nbf is when it starts, and iat is when it was made. The expiry status uses your device's clock, so if it's wrong, the status will be too.",
          "Each part of a token is URL-safe Base64. The [Base64 decoder](/tools/base64-encode-decode) decodes any one of them on its own, and the [JSON formatter](/tools/json-formatter) can explore a large payload as a tree."
        ]
      }
    ],
    faqs: [
      {
        "q": "What is a JWT?",
        "a": "A JSON Web Token, defined in RFC 7519: a header, a payload of claims and a signature, each URL-safe Base64 and joined by dots. Sign-in systems and APIs use JWTs to say who a user is and what they're allowed to do."
      },
      {
        "q": "Is it safe to paste a token here?",
        "a": "The token is decoded in your browser and never sent to this site or anyone else. If you accept analytics, we only record the token's algorithm, such as HS256. A live token still works like a password until it expires, so use test or expired tokens where you can, on any site."
      },
      {
        "q": "Does this verify the signature?",
        "a": "No. Verifying needs the secret or public key and belongs on your server. The decoder shows what a token says; it can't tell you whether the token is genuine."
      },
      {
        "q": "Can anyone read what's inside a JWT?",
        "a": "Yes. A signed JWT is encoded, not encrypted, so anyone with the token can read its payload. The signature only stops people changing it. Keep passwords and private data out of tokens."
      },
      {
        "q": "What do exp, iat and nbf mean?",
        "a": "exp is the expiry time, iat is when the token was issued and nbf is the time before which it must not be accepted. All three are seconds since 1 January 1970 UTC, and the decoder shows them as dates in your time zone."
      },
      {
        "q": "What does alg none mean?",
        "a": "The token has no signature, so anyone could have made it or changed it. Servers should reject unsigned tokens unless they were deliberately set up to accept them."
      }
    ],
    related: [
      {
        "href": "/tools/base64-encode-decode",
        "anchor": "Decode Base64",
        "text": "Decode any Base64 or base64url text, or a file."
      },
      {
        "href": "/tools/json-formatter",
        "anchor": "Format JSON",
        "text": "Beautify, validate and explore JSON as a searchable tree."
      },
      {
        "href": "/tools/url-encode-decode",
        "anchor": "Decode a URL",
        "text": "Turn percent-encoded links and query strings back into text."
      }
    ],
    featureList: [
      "Decode JWT header and payload",
      "Token split into colored parts",
      "Standard claims explained",
      "Expiry and not-before status",
      "Dates in your local time zone",
      "Algorithm explained, unsigned tokens flagged",
      "Encrypted (JWE) header support",
      "Runs in your browser; the token is never sent"
    ],
  },
  {
    route: "/tools/regex-tester",
    title: "About this regex tester",
    intro: [
      "A regular expression, or regex, is a pattern that describes text: a four-digit year, an email address, any word that starts with a capital letter. Programmers use them to search, check and change text in code, form validation, log searches and find-and-replace.",
      "This regex tester runs your pattern on JavaScript's own regex engine, the one built into your browser. Every match is highlighted as you type, with what each group captured, and each part of the pattern is explained in plain English. Nothing you type leaves your browser.",
    ],
    howToTitle: "How to test a regex",
    steps: [
      "Type your pattern in the Regular expression box, without the slashes. If you paste /pattern/flags, press Remove the slashes.",
      "Turn on the flags you need: g finds every match instead of only the first, i ignores case and m makes ^ and $ work on each line.",
      "Type or paste the text to test in the Test text box. Matches are highlighted as you type.",
      "Read the Matches table for where each match is and what every group captured.",
      "To try a find-and-replace, tick Replace matches and type the replacement. $1 or $<name> puts a group back in.",
      "Read What this pattern means to see each part of the pattern explained, one line at a time.",
    ],
    featuresTitle: "What it does",
    features: [
      { title: "Live highlighting", text: "Matches are highlighted in your text as you type, in alternating colors so matches next to each other are easy to tell apart." },
      { title: "Groups and named groups", text: "Each match lists what every capturing group took, including named groups such as (?<year>…), and which groups took no part." },
      { title: "Plain-English explanation", text: "Character classes, quantifiers, anchors, groups, lookarounds and backreferences, each on its own line and indented inside groups." },
      { title: "Safe with slow patterns", text: "Patterns run in a background worker and stop after one second, so a pattern that backtracks badly can't freeze the page." },
    ],
    sections: [
      {
        title: "Regex syntax at a glance",
        paragraphs: [
          "These basics work the same way in JavaScript and most other languages. The extras differ: Python's re module, for example, writes named groups as (?P<name>…). Try any of them in the tester above.",
        ],
        table: {
          caption: "Common regex syntax, with examples you can paste into the tester.",
          head: ["Syntax", "Means", "Example"],
          rows: [
            [".", "Any character except a line break", "c.t matches cat, cot and c-t"],
            ["\\d  \\w  \\s", "A digit, a letter, digit or underscore, a whitespace character", "\\d\\d matches 42"],
            ["[abc]  [^abc]", "One of these characters, or any character except these", "gr[ae]y matches gray and grey"],
            ["*  +  ?", "Zero or more times, one or more times, optional", "colou?r matches color and colour"],
            ["{4}  {2,5}", "Exactly 4 times, from 2 to 5 times", "\\d{4} matches 2026"],
            ["^  $", "The start and end of the text, or of each line with the m flag", "^Hello matches Hello only at the start"],
            ["\\b", "A word boundary", "\\bcat\\b matches cat, but not the cat in concatenate"],
            ["(…)  (?<name>…)", "A capturing group, a named group", "(\\d+)-(\\d+) captures both numbers in 10-20"],
            ["a|b", "Either a or b", "cat|dog matches cat or dog"],
            ["(?=…)  (?!…)", "Followed by, not followed by", "\\d+(?=%) matches the 50 in 50%"],
          ],
        },
      },
      {
        title: "Why a regex can hang",
        paragraphs: [
          "JavaScript's regex engine tries the options in a pattern one at a time, and when a match fails it goes back to try the others. Nested repeats such as (a+)+ give it a huge number of ways to split the same text, and on text that almost matches it tries them all, so each extra character can double the work. This is called catastrophic backtracking. On a server, a pattern like that can be used to slow a whole site down, an attack known as ReDoS.",
          "To avoid it, don't repeat a group that can itself repeat, make sure the alternatives in a group can't match the same text, and anchor patterns with ^ and $ where you can. This tester stops any run after one second and tells you, instead of freezing your browser.",
        ],
      },
    ],
    faqs: [
      { q: "What is a regex tester?", a: "A tool for trying a regular expression on sample text before you put it in your code. You see what it matches, what its groups capture and what a replacement would produce." },
      { q: "Which regex flavor does this use?", a: "JavaScript's, run by your browser's own engine, so patterns that work here work the same way in JavaScript and TypeScript code. Other languages share most of the syntax but differ in the details, so test there as well." },
      { q: "What do the g, i and m flags do?", a: "g (global) finds every match instead of stopping at the first. i ignores the difference between upper and lower case. m (multiline) makes ^ and $ match at the start and end of each line. s lets the dot match line breaks, u turns on full Unicode support and y makes each match start where the last one ended." },
      { q: "How do I use a group in the replacement?", a: "$1, $2 and so on put back what the numbered groups captured, $<name> a named group, $& the whole match and $$ a dollar sign. For example, (\\d{4})-(\\d{2})-(\\d{2}) with $3/$2/$1 turns 2026-12-21 into 21/12/2026." },
      { q: "Why does my regex only find one match?", a: "Turn on the g flag. Without it, JavaScript stops at the first match, and a replacement only changes the first one." },
      { q: "Is my text sent anywhere?", a: "No. The pattern and the text stay in your browser, and the matching runs in a background worker on your device. If you accept analytics, we only record whether you matched, replaced or loaded an example, never the pattern or the text." },
    ],
    related: [
      { href: "/tools/word-counter", anchor: "Count words", text: "Count words, characters and reading time as you type." },
      { href: "/tools/json-formatter", anchor: "Format JSON", text: "Beautify, validate and explore JSON as a searchable tree." },
      { href: "/tools/url-encode-decode", anchor: "Decode a URL", text: "Turn percent-encoded links and query strings back into text." },
    ],
    featureList: [
      "Test JavaScript regular expressions live",
      "Matches highlighted in your text",
      "Capture groups and named groups listed",
      "Find and replace with $1 and $<name>",
      "Each part of the pattern explained in plain English",
      "Flags g, i, m, s, u and y",
      "Example patterns, including Philippine mobile numbers",
      "Runs in your browser; slow patterns stop after 1 second",
    ],
  },
  {
    route: "/tools/unix-timestamp-converter",
    title: "About this Unix timestamp converter",
    intro: [
      "A Unix timestamp, also called epoch time or POSIX time, is the number of seconds since 1 January 1970 at 00:00:00 UTC. Computers use it to store a moment as one number that means the same thing everywhere: 1767225600 is midnight UTC on 1 January 2026, which is 8:00 AM in Manila.",
      "This converter turns a timestamp into a readable date in UTC, your own time zone or any other, and turns a date and time back into a timestamp. It reads seconds, milliseconds, microseconds and nanoseconds, and works out which one you pasted from the number of digits.",
    ],
    howToTitle: "How to convert a Unix timestamp",
    steps: [
      "Paste the timestamp into the Unix timestamp box, or press Use now for the current time.",
      "Check the line under it: 10 digits are read as seconds and 13 as milliseconds. Pick the unit yourself if the guess is wrong.",
      "Read the date in UTC and in your time zone, and pick another zone, such as Philippine time, from the list.",
      "Copy the form you need: ISO 8601, seconds, milliseconds or the HTTP date.",
      "To go the other way, pick a date, a time and a time zone under Date to timestamp.",
      "Copy the Unix timestamp in seconds or milliseconds.",
    ],
    featuresTitle: "What it does",
    features: [
      { title: "Any unit", text: "Seconds, milliseconds, microseconds and nanoseconds, detected from the number of digits, plus decimals and negative timestamps for dates before 1970." },
      { title: "The time zones you need", text: "UTC, your own zone and a list of others, including the Philippines, Singapore, Australia, India, the UK, Europe and the US." },
      { title: "Both directions", text: "Turn a date and time in any zone into a timestamp, with a note for times skipped or repeated when daylight saving time starts or ends." },
      { title: "Ready to copy", text: "ISO 8601 with the zone's offset, the HTTP date used in headers, seconds, milliseconds and how long ago or from now it is." },
    ],
    sections: [
      {
        title: "Seconds or milliseconds?",
        paragraphs: [
          "Unix time is counted in seconds, and most systems store it that way, including PHP's time(), MySQL's UNIX_TIMESTAMP() and the exp and iat claims in a JWT. JavaScript is the main exception: Date.now() gives milliseconds, so its timestamps have 13 digits instead of 10.",
          "Mixing the two up is the most common timestamp bug. A timestamp in seconds read as milliseconds lands in January 1970, and one in milliseconds read as seconds lands tens of thousands of years in the future. Here's how to get the current timestamp in common languages:",
        ],
        table: {
          caption: "The current Unix timestamp in common languages.",
          head: ["Language", "Code", "Gives"],
          rows: [
            ["JavaScript", "Math.floor(Date.now() / 1000)", "Seconds; Date.now() alone gives milliseconds"],
            ["Python", "int(time.time())", "Seconds, after import time"],
            ["PHP", "time()", "Seconds"],
            ["Java", "Instant.now().getEpochSecond()", "Seconds"],
            ["Go", "time.Now().Unix()", "Seconds; UnixMilli() for milliseconds"],
            ["C#", "DateTimeOffset.UtcNow.ToUnixTimeSeconds()", "Seconds"],
            ["MySQL", "SELECT UNIX_TIMESTAMP();", "Seconds"],
            ["PostgreSQL", "SELECT floor(extract(epoch FROM now()));", "Seconds"],
            ["Linux or macOS shell", "date +%s", "Seconds"],
          ],
        },
      },
      {
        title: "The year 2038 problem",
        paragraphs: [
          "Systems that store Unix time in a signed 32-bit integer run out of room at 2147483647, which is 03:14:07 UTC on 19 January 2038. One second later the number wraps around to a negative value that reads as December 1901. Most modern systems use 64-bit time, which lasts for billions of years, but old embedded devices, 32-bit database columns and some file formats still need checking. MySQL's TIMESTAMP column, for example, ends at 2038-01-19 03:14:07 UTC.",
          "Unix time also leaves out leap seconds: every day counts as exactly 86,400 seconds. That keeps converting between timestamps and dates simple, and it's why timestamps in a [JWT](/tools/jwt-decoder) or an HTTP header can be compared with plain arithmetic.",
        ],
      },
    ],
    faqs: [
      { q: "What is a Unix timestamp?", a: "The number of seconds since 00:00:00 UTC on 1 January 1970, the Unix epoch, not counting leap seconds. It's the same number at the same moment everywhere in the world." },
      { q: "How do I convert a Unix timestamp to Philippine time?", a: "Paste it above and pick Philippines (Manila) in the time zone list. Philippine time is UTC+8 all year, as the Philippines doesn't use daylight saving time, so you can also add 8 hours (28,800 seconds) to the UTC time." },
      { q: "Is a Unix timestamp in seconds or milliseconds?", a: "Seconds by definition, but JavaScript and many APIs use milliseconds. A current timestamp has 10 digits in seconds and 13 in milliseconds, and this converter detects which one you pasted." },
      { q: "What is the 2038 problem?", a: "A signed 32-bit integer can't hold Unix times after 03:14:07 UTC on 19 January 2038, which is 2147483647. Software that still stores time that way will overflow then; 64-bit timestamps don't have the problem." },
      { q: "Can a Unix timestamp be negative?", a: "Yes. Negative timestamps are dates before 1970: -86400 is 00:00:00 UTC on 31 December 1969." },
      { q: "Does Unix time count leap seconds?", a: "No. Unix time treats every day as exactly 86,400 seconds, so it skips the leap seconds that have been added to UTC since 1972." },
    ],
    related: [
      { href: "/tools/jwt-decoder", anchor: "Decode a JWT", text: "Read a token's claims and see when it expires, in your time zone." },
      { href: "/tools/http-header-checker", anchor: "Check HTTP headers", text: "See a site's response headers, including Date and Expires." },
      { href: "/tools/uuid-generator", anchor: "Generate UUIDs", text: "Make version 4 or time-ordered version 7 UUIDs in bulk." },
    ],
    featureList: [
      "Unix timestamp to date and date to timestamp",
      "Seconds, milliseconds, microseconds and nanoseconds",
      "Unit detected from the number of digits",
      "UTC, your time zone and Philippine time",
      "ISO 8601, HTTP date and relative time",
      "Daylight saving time handled",
      "Live current Unix time",
      "Runs in your browser",
    ],
  },
  {
    route: "/tools/uuid-generator",
    title: "About this UUID generator",
    intro: [
      "A UUID (universally unique identifier), called a GUID in Microsoft's tools, is a 128-bit ID written as 32 hexadecimal digits in five groups, like 3f2b8c1e-5d4a-4e6f-9b7c-2a1d0e8f6c5b. Systems use UUIDs for database keys, file names, request IDs and anything else that needs an ID nobody else will make, without asking a central server for the next number.",
      "This generator makes random version 4 and time-ordered version 7 UUIDs, up to 1,000 at a time, and name-based version 5 UUIDs, all following RFC 9562. It can also check any UUID and tell you its version and, for time-based ones, when it was made. Everything runs in your browser.",
    ],
    howToTitle: "How to generate a UUID",
    steps: [
      "Pick a version: 4 for a random UUID, 7 for IDs that sort by when they were made, or 5 to get the same UUID from the same name every time.",
      "For versions 4 and 7, choose how many you need, up to 1,000, and press Generate for a new set.",
      "For version 5, pick a namespace, such as DNS for domain names, and type the name.",
      "Choose a format: uppercase, without hyphens, or in braces like a Microsoft GUID.",
      "Press Copy or Download .txt.",
      "To check a UUID, paste it under Check a UUID to see its version, its variant and, for versions 1, 6 and 7, when it was made.",
    ],
    featuresTitle: "What it does",
    features: [
      { title: "Versions 4 and 7 in bulk", text: "Up to 1,000 at a time from your browser's secure random number generator. Version 7 UUIDs made together stay in order." },
      { title: "Name-based version 5", text: "The standard DNS, URL, OID and X.500 namespaces or your own, hashed with SHA-1 as RFC 9562 describes." },
      { title: "GUID formats", text: "Uppercase, without hyphens or in {braces}, ready to paste into C# code, SQL Server or a config file." },
      { title: "UUID checker", text: "Paste any UUID or GUID to see whether it's valid, its version and variant, and the time inside version 1, 6 and 7 UUIDs." },
    ],
    sections: [
      {
        title: "Which UUID version should I use?",
        paragraphs: [
          "For most new work it's version 4 or version 7. RFC 9562 recommends version 7 over the older time-based versions 1 and 6, and because version 7 UUIDs start with the time, new IDs sort after older ones, which suits database keys and logs.",
        ],
        table: {
          caption: "The UUID versions in RFC 9562 you're most likely to meet.",
          head: ["Version", "Made from", "Use it for"],
          rows: [
            ["4", "122 random bits", "General-purpose IDs; the most widely supported"],
            ["7", "Unix time in milliseconds, then 74 random bits", "Database keys and anything you want to sort by creation time"],
            ["5", "A SHA-1 hash of a namespace and a name", "The same ID for the same thing every time, such as one per URL"],
            ["3", "An MD5 hash of a namespace and a name", "Older systems; RFC 9562 prefers version 5"],
            ["1", "The time and a node ID, often a MAC address", "Older systems; it can reveal which machine made it and when"],
          ],
        },
      },
      {
        title: "Are UUIDs really unique?",
        paragraphs: [
          "A version 4 UUID has 122 random bits, about 5.3 × 10³⁶ possible values. You'd need to make about 2.7 × 10¹⁸ of them before there's even a 50% chance that two are the same, so in practice they don't collide, as long as the random numbers are good. This generator uses your browser's crypto.getRandomValues, which is built for exactly this.",
          "UUIDs aren't secrets, though. Don't use one on its own as a password, a session token or a private link, and remember that a version 7 UUID shows when it was made. For secrets, use the [password generator](/tools/password-generator).",
        ],
      },
    ],
    faqs: [
      { q: "What is the difference between a UUID and a GUID?", a: "Nothing that matters: GUID (globally unique identifier) is Microsoft's name for the same 128-bit ID. Microsoft tools often show GUIDs in uppercase and in braces, such as {3F2B8C1E-5D4A-4E6F-9B7C-2A1D0E8F6C5B}, which the Format options here can produce." },
      { q: "Should I use UUID v4 or v7?", a: "Use version 7 for database keys and anything you'd like to sort by creation time, and version 4 when an ID shouldn't reveal when it was made. Both have enough random bits to be unique." },
      { q: "How many UUIDs can I generate at once?", a: "Up to 1,000 at a time. Press Generate again for a new set, or download them as a text file." },
      { q: "Are these UUIDs safe to use in production?", a: "Yes. They follow RFC 9562 and come from your browser's cryptographically secure random number generator. They're made on your device and never sent to this site." },
      { q: "What is a version 5 UUID?", a: "A UUID made by hashing a namespace UUID and a name with SHA-1. The same namespace and name always give the same UUID, so two systems can agree on an ID without talking to each other: the DNS namespace and python.org always give 886313e1-3b8a-5372-9b90-0c9aee199e5d." },
      { q: "What is the nil UUID?", a: "00000000-0000-0000-0000-000000000000, all zeros. It's a valid UUID that means “no value”. RFC 9562 also defines the max UUID, with every digit f." },
    ],
    related: [
      { href: "/tools/password-generator", anchor: "Generate a password", text: "Strong random passwords and passphrases, made in your browser." },
      { href: "/tools/unix-timestamp-converter", anchor: "Convert a timestamp", text: "Turn the time inside a version 7 UUID, or any Unix time, into a date." },
      { href: "/tools/json-formatter", anchor: "Format JSON", text: "Beautify, validate and explore JSON as a searchable tree." },
    ],
    featureList: [
      "UUID v4 and v7 generator",
      "Up to 1,000 UUIDs at once",
      "Name-based UUID v5 with the standard namespaces",
      "Uppercase, no-hyphen and {GUID} formats",
      "Copy all or download as .txt",
      "UUID and GUID checker with version and time",
      "Follows RFC 9562",
      "Runs in your browser",
    ],
  },
];

/** /tools/image-compressor/[size] pages: the compressor preset to one target size. */
export interface CompressorSize {
  /** URL segment: "100kb", "200kb", "1mb". */
  slug: string;
  bytes: number;
  guide: ToolGuide;
}

const KB = 1000;

const sizeRelated = (self: string): ToolGuide["related"] =>
  [
    { href: "/tools/image-compressor", anchor: "Compress images at any quality or size", text: "The full image compressor, with every preset and a quality slider." },
    { href: "/tools/image-compressor/100kb", anchor: "Compress an image to 100KB", text: "For application photos, signatures and scanned documents." },
    { href: "/tools/image-compressor/200kb", anchor: "Compress an image to 200KB", text: "For profile pictures and fast-loading website images." },
    { href: "/tools/image-compressor/1mb", anchor: "Compress an image to 1MB", text: "For email attachments and upload fields with a 1 MB limit." },
    { href: "/tools/image-resizer", anchor: "Resize an image to exact pixels", text: "Set the width and height first, with an optional size limit." },
  ]
    .filter((r) => r.href !== self)
    .slice(0, 3);

export const compressorSizes: CompressorSize[] = [
  {
    slug: "100kb",
    bytes: 100 * KB,
    guide: {
      route: "/tools/image-compressor/100kb",
      title: "Why compress an image to 100KB?",
      intro: [
        "Many online forms cap uploads at 100 KB. Job applications, school and exam portals, government services and membership sites often set this limit for photos, signatures and scanned documents. This page opens the free image compressor with the 100 KB target already selected.",
        "Drop in a JPG, PNG, WebP or AVIF and the tool finds the highest quality that fits under 100 KB. It all happens in your browser, so personal documents such as ID photos and signatures are never uploaded.",
      ],
      howToTitle: "How to compress an image to 100KB",
      steps: [
        "Check that ≤ 100 KB is selected above the drop zone.",
        "Leave Save as on JPG, the format upload forms accept most often.",
        "Drop your image on the box or click it to browse.",
        "When the card shows a green size under 100 KB, press the download button.",
      ],
      sections: [
        {
          title: "Tips for getting a photo under 100 KB",
          paragraphs: [
            "A 100 KB budget is plenty for a passport-style photo or a signature. A head-and-shoulders photo of around 600 to 1,000 pixels across usually fits at a good quality. A full-resolution phone photo is often several megabytes, so it has to lose more detail, and the tool may reduce its dimensions to make it fit.",
            "For scanned documents, crop away the empty margins first and, if the portal allows it, scan in grayscale. Text stays readable at lower quality than photos do, so documents compress well.",
            "If the form also asks for exact dimensions, set them first with the [image resizer](/tools/image-resizer), then bring the file back here.",
          ],
        },
        {
          title: "What fits in 100 KB: measured results",
          paragraphs: [
            "To show what a 100 KB limit does to real images, we ran three through this page with the 100 KB target, saving each one as JPG, WebP and AVIF. Every file came out under 100 KB."
          ],
          table: {
            "caption": "Results from this compressor at ≤ 100 KB, measured in Chrome on 21 December 2026. 1 KB = 1,000 bytes.",
            "head": [
              "Image",
              "Original",
              "JPG",
              "WebP",
              "AVIF"
            ],
            "rows": [
              [
                "Photo-style desk scene, 1,376 × 768 px",
                "576.6 KB JPG",
                "98.5 KB",
                "91.9 KB",
                "48.9 KB"
              ],
              [
                "Detailed digital illustration, 1,376 × 768 px",
                "1.08 MB JPG",
                "99.7 KB",
                "99.7 KB",
                "91 KB"
              ],
              [
                "Desktop screenshot, 2,940 × 1,602 px",
                "2.45 MB PNG",
                "95.9 KB, resized to 2,646 × 1,442",
                "99.6 KB",
                "84.5 KB"
              ]
            ]
          },
          after: [
            "The illustration was the hardest to fit: its fine lines and points of light used almost the whole 100 KB in every format. The screenshot was the only image that had to be made smaller in pixels, and only as a JPG, from 2,940 to 2,646 pixels wide. WebP and AVIF kept it at full size.",
            "AVIF fitted the desk scene into less than half the limit. Before you upload a WebP or AVIF file, check that the form accepts it; if it only lists JPG and PNG, stay with JPG."
          ],
        },
      ],
      faqs: [
        {
          q: "How do I compress an image to 100KB?",
          a: "Drop your image on this page with ≤ 100 KB selected. The tool saves it at the best quality that fits under 100 KB, and you can download it straight away.",
        },
        {
          q: "Will my photo still look good at 100 KB?",
          a: "For a photo shown on a form or profile, usually yes. The tool keeps as much quality as the limit allows and only reduces the dimensions if quality alone isn't enough.",
        },
        {
          q: "Does it work for signatures and scanned documents?",
          a: "Yes. Signatures and documents have large plain areas, which compress very well. Crop the empty space first for the sharpest result.",
        },
        {
          q: "Is 100 KB the same as 0.1 MB?",
          a: "Yes, counting 1 KB as 1,000 bytes. The tool counts this way, so its files are also under the limit on forms that count 1 KB as 1,024 bytes.",
        },
        {
          q: "Is my photo uploaded anywhere?",
          a: "No. Compression runs in your browser, and the file never leaves your device.",
        },
        {
          q: "Which format is best at 100 KB?",
          a: "In our test, AVIF needed the fewest bytes for all three images: a photo-style image fitted in 48.9 KB as AVIF, against 98.5 KB as JPG. Many forms only accept JPG or PNG, though, so check what the form allows before you upload anything else.",
        },
      ],
      related: sizeRelated("/tools/image-compressor/100kb"),
    },
  },
  {
    slug: "200kb",
    bytes: 200 * KB,
    guide: {
      route: "/tools/image-compressor/200kb",
      title: "Why compress an image to 200KB?",
      intro: [
        "200 KB is a common limit for profile pictures and application photos, and a sensible budget for a large image on a fast website. This page opens the free image compressor with the 200 KB target selected, so you can drop a file in and download a version that fits.",
        "The compressor searches for the best quality under 200 KB and only shrinks the dimensions if it has to. Your images are processed on your own device and never uploaded.",
      ],
      howToTitle: "How to reduce an image to 200KB",
      steps: [
        "Check that ≤ 200 KB is selected above the drop zone.",
        "Choose JPG for forms and email, or WebP or AVIF for your own website.",
        "Drop one or more images on the box, or click it to browse.",
        "Download each result once its size shows under 200 KB.",
      ],
      sections: [
        {
          title: "Using 200 KB images on a website",
          paragraphs: [
            "For web pages, 200 KB is a good ceiling for a large photo such as a blog header or a hero image. Resize it to the width it is actually displayed at, often 1,200 to 1,600 pixels, then compress it here. Save as WebP if your site supports it for a sharper result at the same size.",
            "Smaller images such as thumbnails, team photos and logos should be much lighter. Lighter pages load faster on mobile data, which visitors notice and Core Web Vitals measure.",
            "For portals and forms, keep JPG, which is accepted almost everywhere. If a form also sets a minimum size, check the dimensions shown on the result card.",
          ],
        },
        {
          title: "What fits in 200 KB: measured results",
          paragraphs: [
            "We ran the same three images through this page with the 200 KB target, as JPG, WebP and AVIF. None of them had to be made smaller in pixels."
          ],
          table: {
            "caption": "Results from this compressor at ≤ 200 KB, measured in Chrome on 21 December 2026. 1 KB = 1,000 bytes.",
            "head": [
              "Image",
              "Original",
              "JPG",
              "WebP",
              "AVIF"
            ],
            "rows": [
              [
                "Photo-style desk scene, 1,376 × 768 px",
                "576.6 KB JPG",
                "151.8 KB",
                "91.9 KB",
                "48.9 KB"
              ],
              [
                "Detailed digital illustration, 1,376 × 768 px",
                "1.08 MB JPG",
                "197.4 KB",
                "197.1 KB",
                "193.3 KB"
              ],
              [
                "Desktop screenshot, 2,940 × 1,602 px",
                "2.45 MB PNG",
                "198.5 KB",
                "199.8 KB",
                "188.3 KB"
              ]
            ]
          },
          after: [
            "The desk scene stopped well short of 200 KB in every format: it already fitted at the compressor's top quality setting, 92%, and the tool doesn't add bytes just to reach a limit. The illustration and the screenshot were still too big at that setting, so the tool lowered the quality just enough to fit, ending within a few kilobytes of 200 KB.",
            "The screenshot kept its full 2,940-pixel width in all three formats, which is why 200 KB works well as a budget for a large image on a website."
          ],
        },
      ],
      faqs: [
        {
          q: "How do I reduce an image to under 200KB?",
          a: "Open this page, keep ≤ 200 KB selected and drop your image in. The tool saves the highest quality that fits under 200 KB, ready to download.",
        },
        {
          q: "Is 200 KB a good size for website images?",
          a: "For large photos it is a reasonable upper limit. Thumbnails, icons and small photos should be much lighter.",
        },
        {
          q: "Should I use JPG, WebP or AVIF at 200 KB?",
          a: "WebP and AVIF usually look better at the same file size and work in all current browsers, so use them on your own site. Use JPG when uploading to forms or sending to people.",
        },
        {
          q: "Can I compress many images to 200 KB at once?",
          a: "Yes. Select or drop up to 50 images; each is compressed to fit under 200 KB, and you can download them one by one or all together in a ZIP.",
        },
        {
          q: "Why did the dimensions of my image change?",
          a: "If an image can't fit under 200 KB even at the lowest quality the tool uses, it reduces the width and height until it does. The new dimensions are shown on the card.",
        },
        {
          q: "How close to 200 KB will my file be?",
          a: "It depends on the image. Detailed images and screenshots usually end within a few kilobytes of the limit, because the tool picks the highest quality that fits. Simpler images can stop well below it: in our test a photo-style image already fitted at the top quality setting, at 151.8 KB as a JPG, and the tool doesn't add bytes just to reach 200 KB.",
        },
      ],
      related: sizeRelated("/tools/image-compressor/200kb"),
    },
  },
  {
    slug: "1mb",
    bytes: 1000 * KB,
    guide: {
      route: "/tools/image-compressor/1mb",
      title: "Why compress an image to 1MB?",
      intro: [
        "1 MB is enough for a sharp, full-screen photo, yet small enough for upload fields with a 1 MB limit, for email attachments and for chat apps that shrink larger files on their own. This page opens the free image compressor set to 1 MB.",
        "Phone cameras often produce photos of several megabytes. Many fit under 1 MB with only a small drop in quality and no resizing at all. The compression happens in your browser, so your photos stay on your device.",
      ],
      howToTitle: "How to compress a photo to 1MB",
      steps: [
        "Check that ≤ 1 MB is selected above the drop zone.",
        "Choose JPG, or WebP or AVIF to keep a PNG's transparency.",
        "Drop your photos on the box or click it to browse.",
        "Download each photo once its card shows a size under 1 MB.",
      ],
      sections: [
        {
          title: "Getting the most out of 1 MB",
          paragraphs: [
            "With a 1 MB budget the tool can usually keep the original dimensions, so the photo still looks good full screen and when zoomed in. Very large panoramas and high-megapixel images may still be resized to fit.",
            "Sending several photos by email? Providers limit the total size of a message, so compressing each photo to 1 MB lets you attach more of them.",
            "For a website, 1 MB is heavy for a single image. Aim lower with the [200 KB preset](/tools/image-compressor/200kb) instead.",
          ],
        },
        {
          title: "What fits in 1 MB: measured results",
          paragraphs: [
            "We ran the same three images through this page with the 1 MB target, as JPG, WebP and AVIF. Nothing came close to the limit."
          ],
          table: {
            "caption": "Results from this compressor at ≤ 1 MB, measured in Chrome on 21 December 2026. 1 KB = 1,000 bytes.",
            "head": [
              "Image",
              "Original",
              "JPG",
              "WebP",
              "AVIF"
            ],
            "rows": [
              [
                "Photo-style desk scene, 1,376 × 768 px",
                "576.6 KB JPG",
                "570.6 KB (original kept)",
                "91.9 KB",
                "48.9 KB"
              ],
              [
                "Detailed digital illustration, 1,376 × 768 px",
                "1.08 MB JPG",
                "414.3 KB",
                "341.4 KB",
                "237.5 KB"
              ],
              [
                "Desktop screenshot, 2,940 × 1,602 px",
                "2.45 MB PNG",
                "609.2 KB",
                "406 KB",
                "308.2 KB"
              ]
            ]
          },
          after: [
            "All three images fitted at the compressor's top quality setting, 92%, so these are the best results it produces at any size limit. The desk scene was already under 1 MB, so as a JPG the tool kept the original image and only removed its metadata, 6 KB of it.",
            "The AVIF files were 43% to 91% smaller than the JPGs. That matters when 1 MB is the limit for several files together: as AVIF, the illustration and the screenshot come to 545.7 KB, while as JPG they need 1,023.5 KB, just over the limit."
          ],
        },
      ],
      faqs: [
        {
          q: "How do I compress a photo to 1MB?",
          a: "Drop the photo on this page with ≤ 1 MB selected. The tool saves the best quality that fits under 1 MB, and you can download it right away.",
        },
        {
          q: "Will compressing to 1 MB reduce the resolution?",
          a: "Usually not. Most photos fit under 1 MB just by lowering the quality slightly. The dimensions are only reduced when that isn't enough.",
        },
        {
          q: "Can I compress a PNG to 1 MB?",
          a: "Yes. Save it as JPG, WebP or AVIF, or as a PNG with Reduce colors. JPG puts transparent areas on a background color (white unless you pick another), so choose WebP, AVIF or PNG to keep transparency.",
        },
        {
          q: "Is 1 MB 1,000 KB or 1,024 KB?",
          a: "The tool counts 1 MB as 1,000,000 bytes, slightly less than 1,024 × 1,024 bytes, so the result passes either definition.",
        },
        {
          q: "Is it safe for personal photos?",
          a: "Yes. Your photos are compressed in your browser and never uploaded or stored.",
        },
        {
          q: "What if my image is already under 1 MB?",
          a: "If it's already under 1 MB in the format you chose, the tool keeps the original image and only removes metadata such as camera details, unless you choose to keep it. In our test, a 576.6 KB JPG came back at 570.6 KB with the picture unchanged.",
        },
      ],
      related: sizeRelated("/tools/image-compressor/1mb"),
    },
  },
];

const BY_ROUTE = new Map(
  [...toolGuides, ...compressorSizes.map((s) => s.guide)].map((g) => [g.route, g])
);

export function guideFor(route: string): ToolGuide | undefined {
  return BY_ROUTE.get(route);
}
