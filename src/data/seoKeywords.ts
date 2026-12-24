/**
 * Keyword map: one entry per public route. It is the final word on each
 * page's <title>, meta description (also used for Open Graph and X cards) and
 * H1. Studio → SEO Management overrides still win when one is set for a path.
 *
 * Rules (checked by tests/seo-keywords.test.ts):
 * - one primary keyword per page, never the same primary on two pages;
 * - title at most 60 characters, primary keyword near the start;
 * - description 140–160 characters, unique, with the primary keyword and a
 *   reason to click;
 * - the H1 contains the primary keyword (the homepage keeps its
 *   "Johnry Fibra — Full-Stack Web Developer" H1).
 *
 * Plain TypeScript with no "@/" imports, so Node scripts and tests can load it.
 */
export interface SeoKeywordEntry {
  route: string;
  /** Short page name for breadcrumbs and BreadcrumbList JSON-LD. */
  label: string;
  primary: string;
  secondary: string[];
  title: string;
  description: string;
  h1: string;
  /**
   * Part of the H1 drawn in the accent style (tool pages: the red gradient),
   * matching how each heading looked before the keyword copy.
   */
  h1Accent?: string;
  /** Lead paragraph under the H1 when the page doesn't take it from Studio. */
  intro: string;
  /** 1200×630 Open Graph image; the site default when not set. */
  ogImage?: string;
  /** Tool pages: the one-line description on the /tools hub card, using the primary keyword. */
  hubLine?: string;
}

/**
 * Titles the site owner specified word for word. They are kept whole even
 * past the usual 60-character limit (search results may cut the end).
 */
export const OWNER_TITLES: ReadonlySet<string> = new Set<string>([]);

export const seoKeywords: SeoKeywordEntry[] = [
  {
    route: "/",
    label: "Home",
    primary: "full-stack web developer Cebu, Philippines",
    secondary: ["Johnry Fibra", "HeyJohnry"],
    title: "Johnry Fibra | Full-Stack Web Developer in Cebu, Philippines",
    description:
      "Johnry Fibra is a full-stack web developer in Cebu, Philippines. See live client websites and web apps, watch the intro, and book a free 30-minute call.",
    h1: "Johnry Fibra — Full-Stack Web Developer",
    intro:
      "I'm Johnry Fibra (HeyJohnry), a full-stack web developer in Cebu, Philippines. I design and build fast websites, web apps and SaaS products for businesses worldwide.",
  },
  {
    route: "/about",
    label: "About",
    primary: "freelance full-stack developer Philippines",
    secondary: ["Johnry Fibra developer"],
    title: "Johnry Fibra, Freelance Full-Stack Developer, Philippines",
    description:
      "Johnry Fibra is a freelance full-stack developer in the Philippines. Watch a short intro, see the skills and tools behind each build, and get in touch.",
    h1: "Johnry Fibra, Freelance Full-Stack Developer in the Philippines",
    intro:
      "The developer behind HeyJohnry: a freelance full-stack developer in the Philippines who builds and looks after websites and web apps for clients abroad and at home.",
  },
  {
    route: "/services",
    label: "Services",
    primary: "web development services",
    secondary: ["custom web apps", "website development"],
    title: "Web Development Services | HeyJohnry",
    description:
      "Web development services from Johnry Fibra: custom web apps, Next.js websites, SaaS MVPs and integrations, scoped up front and built to load fast.",
    h1: "Web Development Services",
    intro:
      "Custom web apps and website development, from the first scoping call to launch: fast, maintainable builds on Next.js, React and PostgreSQL.",
  },
  {
    route: "/services/nextjs-development",
    label: "Next.js Development",
    primary: "hire Next.js developer",
    secondary: ["hire dedicated Next.js developer", "remote Next.js developer"],
    title: "Hire a Next.js Developer | Johnry Fibra, Philippines",
    description:
      "Hire a Next.js developer for your website or web app: new App Router builds, speed fixes and migrations, by a remote developer in Cebu, Philippines.",
    h1: "Hire a Next.js Developer",
    intro:
      "Need a dedicated Next.js developer? I build, speed up and migrate Next.js websites and web apps, working remotely from Cebu, Philippines with clients worldwide.",
    ogImage: "/og/nextjs-development.png",
  },
  {
    route: "/services/saas-mvp-development",
    label: "SaaS MVP Development",
    primary: "hire MVP developer",
    secondary: ["SaaS developer Philippines", "MVP software developer"],
    title: "Hire an MVP & SaaS Developer | HeyJohnry",
    description:
      "Hire an MVP developer to turn your SaaS idea into a working product: scoping, sign-in, billing, dashboard and admin, then a clear plan after launch.",
    h1: "Hire an MVP Developer for Your SaaS",
    intro:
      "Your first version should prove the idea, not drain the budget. I scope the smallest useful product with you, build it properly, and set it up to grow.",
    ogImage: "/og/saas-mvp-development.png",
  },
  {
    route: "/web-developer-cebu",
    label: "Web Developer in Cebu",
    primary: "website developer Cebu",
    secondary: ["web design Cebu", "web development company in Cebu"],
    title: "Website Developer in Cebu: Web Design & Development",
    description:
      "Website developer in Cebu for web design and development. Work directly with Johnry Fibra on a fast, search-ready site, with a written quote up front.",
    h1: "Website Developer in Cebu",
    intro:
      "I'm a website developer based in Cebu. I handle both web design and development: fast, search-ready websites and web apps for local businesses and for clients overseas.",
    ogImage: "/og/web-developer-cebu.png",
  },
  {
    route: "/hire-filipino-web-developer",
    label: "Hire a Filipino Web Developer",
    primary: "hire Filipino web developer",
    secondary: ["hire web developer Philippines", "hire software developer Philippines"],
    title: "Hire a Filipino Web Developer | HeyJohnry",
    description:
      "Hire a Filipino web developer and work directly with Johnry Fibra: full-stack Next.js builds, clear written English and a simple, step-by-step process.",
    h1: "Hire a Filipino Web Developer",
    intro:
      "Hire a web developer in the Philippines without an agency in the middle: you work directly with the person who designs, builds and launches your project.",
    ogImage: "/og/hire-filipino-web-developer.png",
  },
  {
    route: "/projects",
    label: "Projects",
    primary: "web development portfolio",
    secondary: ["Next.js case studies"],
    title: "Web Development Portfolio & Case Studies | HeyJohnry",
    description:
      "Web development portfolio of Johnry Fibra: Next.js case studies and live client sites in healthcare, e-commerce, local services, staffing and catering.",
    h1: "Web Development Portfolio",
    intro:
      "Live websites and web apps built for real clients, with case studies on what each project needed and how it was built.",
  },
  {
    route: "/contact",
    label: "Contact",
    // Kept to a plain contact page so it doesn't compete with /web-developer-cebu
    // and the hiring pages for their searches.
    primary: "contact Johnry Fibra",
    secondary: ["start a web project"],
    title: "Contact Johnry Fibra | HeyJohnry",
    description:
      "Contact Johnry Fibra about a website, web app or SaaS project. Send the form, email, call or message on WhatsApp, or pick a time for a free 30-minute call.",
    h1: "Contact Johnry Fibra",
    intro:
      "Ready to start a web project? Tell me what you're building and I'll help plan the solution, roadmap the build and ship it.",
  },
  {
    route: "/news",
    label: "Blog",
    primary: "web development blog",
    secondary: ["Next.js performance", "SEO for developers"],
    title: "Web Development Blog: Next.js, SEO & Performance | HeyJohnry",
    description:
      "A web development blog with practical guides on Next.js performance, SEO for developers and AI features, written from real client builds by Johnry Fibra.",
    h1: "Web Development Blog",
    intro:
      "Practical notes on Next.js performance, SEO for developers, AI features and production web engineering, written from real client builds.",
  },
  {
    route: "/tools",
    label: "Free Tools",
    primary: "free online developer tools",
    secondary: ["privacy-first browser tools"],
    title: "Free Online Developer Tools, Privacy-First | HeyJohnry",
    description:
      "Free online developer tools: image compressor, QR code generator, JSON formatter, password generator and more. Privacy-first, most run in your browser.",
    h1: "Free Online Developer Tools",
    intro:
      "Free browser tools for developers, designers and marketers. No paywalls and no account to create; image tools and security utilities run entirely on your device.",
  },
  {
    route: "/tools/image-compressor",
    label: "Image Compressor",
    primary: "free image compressor online",
    secondary: ["compress image to 100kb", "compress image to 200kb", "compress image to 1mb", "compress image without upload"],
    title: "Free Image Compressor Online – Set a Size, No Upload",
    description:
      "Free image compressor online: shrink JPG, PNG, WebP and AVIF to a quality or size like 100 KB, up to 50 at once as a ZIP. No upload, no watermark.",
    h1: "Free Image Compressor Online",
    h1Accent: "Image Compressor",
    intro:
      "Compress up to 50 JPG, PNG, WebP or AVIF images to a quality you choose or to a target file size, and save them as JPG, WebP, AVIF or a smaller PNG. Everything runs in your browser, so your photos are never uploaded.",
    hubLine: "A free image compressor online: shrink JPG, PNG, WebP and AVIF files to a size you choose, 50 at once, no upload.",
  },
  {
    route: "/tools/image-compressor/100kb",
    label: "Compress to 100KB",
    primary: "compress image to 100KB",
    secondary: ["reduce image size to 100KB", "photo under 100KB"],
    title: "Compress Image to 100KB – Free, No Upload | HeyJohnry",
    description:
      "Compress an image to 100KB for job, school and government upload forms. Best quality that fits, made right in your browser: free and never uploaded.",
    h1: "Compress Image to 100KB",
    h1Accent: "100KB",
    intro:
      "Drop a JPG, PNG, WebP or AVIF below and download a copy under 100 KB at the best quality that fits. Your photo is processed in your browser and never uploaded.",
  },
  {
    route: "/tools/image-compressor/200kb",
    label: "Compress to 200KB",
    primary: "compress image to 200KB",
    secondary: ["reduce image size to 200KB", "image under 200KB"],
    title: "Compress Image to 200KB Online – Free, No Upload",
    description:
      "Compress an image to 200KB for profile photos, forms and fast web pages. Batch JPG, WebP or AVIF output at the best quality that fits, all in your browser.",
    h1: "Compress Image to 200KB",
    h1Accent: "200KB",
    intro:
      "Drop up to 50 images below to get copies under 200 KB, saved as JPG, WebP or AVIF at the best quality that fits. Nothing is uploaded.",
  },
  {
    route: "/tools/image-compressor/1mb",
    label: "Compress to 1MB",
    primary: "compress image to 1MB",
    secondary: ["reduce photo size to 1MB", "image under 1MB"],
    title: "Compress Image to 1MB – Keep Quality, No Upload",
    description:
      "Compress an image to 1MB for email, upload fields and chat apps while keeping it sharp. Free, private and fast: photos never leave your browser.",
    h1: "Compress Image to 1MB",
    h1Accent: "1MB",
    intro:
      "Drop large phone or camera photos below and download copies under 1 MB, usually at full size. Everything runs in your browser; nothing is uploaded.",
  },
  {
    route: "/tools/image-resizer",
    label: "Image Resizer",
    primary: "free image resizer online",
    secondary: ["resize image in kb", "resize image in mb"],
    title: "Free Image Resizer Online – Resize in Pixels, KB or MB",
    description:
      "Free image resizer online: resize up to 50 images by pixels, percentage or social presets, cap the size in KB or MB and download a ZIP. Nothing is uploaded.",
    h1: "Free Image Resizer Online",
    h1Accent: "Image Resizer",
    intro:
      "Resize one image or up to 50 at once to exact pixels, a percentage or a social media preset, and optionally cap the file size in KB or MB. Your images never leave your device.",
    hubLine: "A free image resizer online: pixels, percentages or social presets, a size limit in KB or MB, 50 images at once.",
  },
  {
    route: "/tools/qr-code-generator",
    label: "QR Code Generator",
    primary: "free QR code generator",
    secondary: ["QR code generator no expiration", "QR code generator with logo", "QR code for Google Forms"],
    title: "Free QR Code Generator With Logo – Static Codes Never Expire",
    description:
      "Free QR code generator for links, Wi-Fi, vCards and Google Forms. Add your logo, pick colors, preview free and download PNG or SVG. Never expires.",
    h1: "Free QR Code Generator",
    h1Accent: "QR Code Generator",
    intro:
      "Make QR codes for links, Wi-Fi, contacts, events, payments and more. Choose the dot and corner shapes, colors, your logo and a frame with a live preview, then enter your email to download PNG, SVG or PDF (we'll email you a copy too). No watermark.",
    hubLine: "A free QR code generator with custom styles, your logo, frames and scan tracking, in PNG, SVG or PDF.",
  },
  {
    route: "/tools/link-shortener",
    label: "Link Shortener",
    primary: "custom name URL shortener",
    secondary: ["custom link maker", "free link shortener", "link shortener with click tracking"],
    title: "Custom Name URL Shortener – Free Custom Link Maker",
    description:
      "Custom name URL shortener: turn a long link into a short one with a name you choose, track clicks and receive your private stats link by email.",
    h1: "Custom Name URL Shortener",
    h1Accent: "URL Shortener",
    intro:
      "A free custom link maker: turn a long URL into a short heyjohnry.com/s/ link with a name you choose, then check how many times it has been clicked. Enter your email to receive your short link and private stats link.",
    hubLine: "A free custom name URL shortener: choose the name, share the link and get your private stats link by email.",
  },
  {
    route: "/tools/json-formatter",
    label: "JSON Formatter",
    primary: "JSON formatter and validator",
    secondary: ["JSON formatter online free", "JSON formatter no upload"],
    title: "JSON Formatter & Validator Online – Free, No Upload",
    description:
      "Free JSON formatter and validator: beautify or minify, browse a searchable tree, check a JSON Schema and convert to YAML or CSV. Files up to 10 MB, no upload.",
    h1: "JSON Formatter and Validator",
    h1Accent: "JSON Formatter",
    intro:
      "Paste or drop JSON, YAML or CSV to validate and beautify it, browse it as a tree, check it against a JSON Schema or convert it. Errors point to the exact line and column, and your data stays on your device.",
    hubLine: "A JSON formatter and validator with a searchable tree, JSON Schema checks, YAML/CSV conversion and clear errors.",
  },
  {
    route: "/tools/color-palette-generator",
    label: "Color Palette Generator",
    primary: "color palette generator",
    secondary: ["color palette from image", "color palette from hex", "WCAG contrast checker"],
    title: "Color Palette Generator – From Image or Hex, WCAG Check",
    description:
      "Color palette generator: build from a hex code or image with color harmonies, 50–950 shades and a color-blindness preview, then export CSS or Tailwind.",
    h1: "Color Palette Generator",
    h1Accent: "Color Palette Generator",
    intro:
      "Build a five-color palette from a hex code, an image or at random with a color harmony, get 50–950 shade scales, preview it as people with color blindness see it, check WCAG contrast and export the code.",
    hubLine: "A color palette generator with color harmonies, 50–950 shades, a color-blindness preview and Tailwind v4 export.",
  },
  {
    route: "/tools/password-generator",
    label: "Password Generator",
    primary: "strong password generator",
    secondary: ["secure random password generator"],
    title: "Strong Password Generator – Secure & Random | HeyJohnry",
    description:
      "Strong password generator using your browser's secure random numbers: passwords, passphrases and PINs, with entropy and crack-time estimates. Nothing is sent.",
    h1: "Strong Password Generator",
    h1Accent: "Password Generator",
    intro:
      "Create strong random passwords, EFF passphrases and PINs with your browser's cryptographic random number generator, and see how long each would take to crack.",
    hubLine: "A strong password generator for random passwords, passphrases and PINs, built on your browser's secure randomness.",
  },
  {
    route: "/tools/og-image-generator",
    label: "OG Image Generator",
    primary: "OG image generator",
    secondary: ["free OG image generator", "1200×630 social card"],
    title: "OG Image Generator – 1200×630 Social Cards & Meta Tags",
    description:
      "OG image generator: design share images for Facebook, X, LinkedIn and Pinterest with 10 templates, your logo and Google Fonts, then copy the meta tags.",
    h1: "OG Image Generator",
    h1Accent: "OG Image Generator",
    intro:
      "Design the image people see when your page is shared on social media or in chat apps, in sizes for Facebook, X, LinkedIn and Pinterest. Preview the shared link and copy the meta tags. Runs in your browser.",
    hubLine: "An OG image generator with 10 templates, your photo and logo, four social sizes, link previews and meta tags.",
  },
  {
    route: "/tools/favicon-generator",
    label: "Favicon Generator",
    primary: "favicon generator",
    secondary: ["apple touch icon generator"],
    title: "Favicon Generator & Apple Touch Icon Generator | HeyJohnry",
    description:
      "Favicon generator: turn an emoji, letters or your logo into favicon.ico, an SVG favicon, the apple touch icon and app icons in one ZIP. Free, in your browser.",
    h1: "Favicon Generator",
    h1Accent: "Favicon Generator",
    intro:
      "Make a favicon from an emoji, 1 to 3 letters or your logo, download favicon.ico, SVG, apple touch and app icons in one ZIP, and copy the HTML tags.",
    hubLine: "A favicon generator that turns an emoji, letters or your logo into favicon.ico, SVG and app icons.",
  },
  {
    route: "/tools/utm-builder",
    label: "UTM Builder",
    primary: "UTM builder for GA4",
    secondary: ["campaign URL builder"],
    title: "UTM Builder for GA4: Free Campaign URL Builder",
    description:
      "UTM builder for GA4: tag links with source, medium and campaign, see which GA4 channel they count under, save presets and tag up to 500 links at once.",
    h1: "UTM Builder for GA4",
    h1Accent: "UTM Builder",
    intro:
      "Add UTM parameters to any link so Google Analytics 4 shows exactly which campaign, channel and ad sent each visitor. Free, and nothing leaves your browser.",
    hubLine: "A UTM builder for GA4 that tags campaign links, so you see which channel sent each visitor.",
  },  {
    route: "/tools/website-audit",
    label: "Website Audit",
    primary: "free website audit",
    secondary: ["website checker",  "SEO audit tool"],
    title: "Free Website Audit: SEO, Speed & Security Checker",
    description:
      "Free website audit: check SEO, speed, mobile, security and lead basics in one report, with a 0–100 score, top fixes and a PDF copy emailed to you.",
    h1: "Free Website Audit",
    h1Accent: "Website Audit",
    intro:
      "Check any website's SEO, speed, mobile, security and lead basics in one go. See your instant score, category breakdown and top issues free, then enter your email to unlock the full interactive report and receive a PDF copy.",
    hubLine: "A free website audit that scores SEO, speed, mobile, security and leads, with a fix for every issue.",
  },
  {
    route: "/tools/seo-checker",
    label: "SEO Checker",
    primary: "SEO checker",
    secondary: ["on-page SEO check",  "SEO analyzer"],
    title: "SEO Checker: Free On-Page SEO Check for Any URL",
    description:
      "Free SEO checker: test a page's title, meta description, headings, canonical, robots.txt, sitemap, schema and broken links, with a plain fix for each issue.",
    h1: "Free SEO Checker",
    h1Accent: "SEO Checker",
    intro:
      "Test any page against the on-page SEO basics Google looks for: title, description, headings, indexing, sitemap, structured data and links. Every problem comes with what we found and how to fix it.",
    hubLine: "An SEO checker that tests titles, headings, sitemaps, schema and links, with a plain-language fix for each.",
  },
  {
    route: "/tools/seo-audit-philippines",
    label: "SEO Audit Philippines",
    primary: "SEO audit Philippines",
    secondary: ["website audit Philippines",  "local SEO Philippines"],
    title: "SEO Audit Philippines: Free Check for PH Business Sites",
    description:
      "Free SEO audit for the Philippines: see how your business site does on Google, on phones and with Messenger, Viber or WhatsApp leads, plus fixes you can do.",
    h1: "Free SEO Audit for Businesses in the Philippines",
    h1Accent: "SEO Audit",
    intro:
      "Most of your customers find you on a phone, on mobile data, and would rather message than call. This audit checks your site for exactly that: Google basics, phone speed, chat links and trust signals, with fixes in plain English.",
    hubLine: "SEO audit Philippines edition: Google basics, phone speed and Messenger or Viber leads, checked free.",
  },
  {
    route: "/tools/website-speed-test",
    label: "Website Speed Test",
    primary: "website speed test",
    secondary: ["page speed test",  "Core Web Vitals checker"],
    title: "Website Speed Test: Free Core Web Vitals Checker",
    description:
      "Free website speed test with Google PageSpeed data: Core Web Vitals (LCP, INP, CLS), server response, page weight, images and caching, plus how to fix each.",
    h1: "Free Website Speed Test",
    h1Accent: "Speed Test",
    intro:
      "See how fast a page loads on phones and desktops, using Google's own PageSpeed data, then find out exactly what slows it down: the server, heavy images, blocking scripts or missing caching.",
    hubLine: "A website speed test with Google PageSpeed data, Core Web Vitals and a fix for every slow spot.",
  },
  {
    route: "/tools/meta-tag-checker",
    label: "Meta Tag Checker",
    primary: "meta tag checker",
    secondary: ["Open Graph checker",  "Twitter card validator"],
    title: "Meta Tag Checker: Preview Google, Facebook & X Cards",
    description:
      "Free meta tag checker: see a page's title, meta description, Open Graph and X (Twitter) tags, and preview it on Google, Facebook, LinkedIn and X before sharing.",
    h1: "Meta Tag Checker",
    h1Accent: "Meta Tag",
    intro:
      "Paste a link to see the title, description and social tags the page really sends, and how it will look on Google, Facebook, LinkedIn and X, before you share it or pay to promote it.",
    hubLine: "A meta tag checker that previews your page on Google, Facebook, LinkedIn and X, and flags missing tags.",
  },  {
    route: "/tools/robots-txt-generator",
    label: "Robots.txt Generator",
    primary: "robots.txt generator",
    secondary: ["robots.txt tester", "robots.txt checker", "block AI crawlers robots.txt"],
    title: "Robots.txt Generator & Tester: Block AI Crawlers",
    description:
      "Free robots.txt generator and tester. Start from a preset (allow all, block AI crawlers, WordPress, Shopify), then check if Googlebot or GPTBot may crawl a URL.",
    h1: "Robots.txt Generator and Tester",
    h1Accent: "Robots.txt",
    intro:
      "Build a robots.txt file from a preset, pick which AI crawlers to block, then test any address against your draft or a site's live file to see whether Googlebot, Bingbot or GPTBot may crawl it.",
    hubLine: "A robots.txt generator with presets for WordPress, Shopify and blocking AI crawlers, plus a URL tester.",
  },
  {
    route: "/tools/xml-sitemap-generator",
    label: "XML Sitemap Generator",
    primary: "xml sitemap generator",
    secondary: ["sitemap generator", "sitemap.xml generator", "create a sitemap"],
    title: "Free XML Sitemap Generator: Crawl Up to 500 Pages",
    description:
      "Free XML sitemap generator: crawl up to 500 pages of your site, leave out noindex, redirected and blocked pages, and download a clean sitemap.xml for Google.",
    h1: "XML Sitemap Generator",
    h1Accent: "XML Sitemap",
    intro:
      "Enter your website and the generator follows its links page by page, keeping only the pages Google should index: no redirects, errors, noindex pages or duplicates. Then download sitemap.xml and submit it in Search Console.",
    hubLine: "An XML sitemap generator that crawls up to 500 pages and leaves out redirects, errors and noindex pages.",
  },
  {
    route: "/tools/redirect-checker",
    label: "Redirect Checker",
    primary: "redirect checker",
    secondary: ["301 redirect checker", "redirect chain checker", "http status checker"],
    title: "Redirect Checker: See Every 301 and 302 Hop",
    description:
      "Free redirect checker: follow a link through every 301, 302, 307 and 308 redirect, see each hop's status code and headers, and catch long chains and loops.",
    h1: "Redirect Checker",
    h1Accent: "Redirect",
    intro:
      "Paste a link to follow it hop by hop. You'll see each status code, where it points, what changed (http to https, www, trailing slash) and the full response headers, plus any loops or long chains to fix.",
    hubLine: "A redirect checker that follows every 301, 302, 307 and 308 hop and shows each status code and its headers.",
  },
  {
    route: "/tools/broken-link-checker",
    label: "Broken Link Checker",
    primary: "broken link checker",
    secondary: ["dead link checker", "404 checker", "check broken links on website"],
    title: "Broken Link Checker: Find 404s Across Your Site",
    description:
      "Free broken link checker: crawl up to 100 pages of your site, find links that return 404 or server errors, and see the page and link text for each.",
    h1: "Broken Link Checker",
    h1Accent: "Broken Link",
    intro:
      "Enter your website and the checker reads up to 100 pages, then tests every link on them: your own pages, files and links to other sites. Each broken link comes with the page it's on and its link text, ready to fix.",
    hubLine: "A broken link checker that crawls up to 100 pages and lists every 404 and server error with the page it's on.",
  },
  {
    route: "/tools/schema-markup-generator",
    label: "Schema Markup Generator",
    primary: "schema markup generator",
    secondary: ["json-ld generator", "structured data generator", "local business schema generator"],
    title: "Schema Markup Generator: Free JSON-LD for Google",
    description:
      "Free schema markup generator: build JSON-LD for a local business, organization, article, product, event, person or breadcrumbs, checked against Google's rules.",
    h1: "Schema Markup Generator",
    h1Accent: "Schema Markup",
    intro:
      "Pick what your page is about, fill in the form and copy ready-to-paste JSON-LD. Each field shows whether Google requires or recommends it, and the checks flag missing or malformed values before you test the code in Google's Rich Results Test.",
    hubLine: "A schema markup generator for JSON-LD: local business, organization, article, product, event, person and more.",
  },
  {
    route: "/tools/serp-snippet-preview",
    label: "SERP Snippet Preview",
    primary: "serp preview",
    secondary: ["serp snippet preview", "google serp simulator", "meta description length checker", "title tag length checker"],
    title: "SERP Preview Tool: Check Title and Description Length",
    description:
      "Free SERP preview tool: see how your title and meta description look in Google on desktop and phones, with pixel widths and where Google cuts them off.",
    h1: "SERP Snippet Preview",
    h1Accent: "SERP",
    intro:
      "Type a title and meta description to see an approximate Google result on desktop and phones. Pixel-width meters show when Google is likely to cut them off, search words appear in bold, and you can copy the finished tags.",
    hubLine: "A SERP preview of your Google result on desktop and phones, with pixel widths for the title and meta description.",
  },
  {
    route: "/tools/word-counter",
    label: "Word Counter",
    primary: "word counter",
    secondary: ["character counter", "word count", "keyword density checker", "reading time calculator"],
    title: "Word Counter: Characters, Reading Time, Keyword Density",
    description:
      "Free word counter: count words and characters as you type, see reading time and keyword density, and check limits for Google, X, Instagram and LinkedIn.",
    h1: "Word and Character Counter",
    h1Accent: "Word",
    intro:
      "Type or paste your text to count words, characters, sentences and paragraphs as you write. You also get reading time, the words and phrases you repeat most, and whether the text fits a Google title, a meta description, an X post, an Instagram caption or a LinkedIn post.",
    hubLine: "A word counter with characters, reading time, keyword density and limits for Google, X, Instagram and LinkedIn.",
  },
  {
    route: "/tools/http-header-checker",
    label: "HTTP Header Checker",
    primary: "http header checker",
    secondary: ["ssl checker", "ssl certificate checker", "security headers checker", "check http headers"],
    title: "HTTP Header Checker and SSL Certificate Checker",
    description:
      "Free HTTP header checker: see every response header for a URL, grade security headers such as HSTS and CSP, and check the SSL certificate, expiry and chain.",
    h1: "HTTP Header and SSL Checker",
    h1Accent: "SSL Checker",
    intro:
      "Enter an address to see every response header the server sends, how well its security headers are set, and the SSL certificate behind it: who issued it, which names it covers, when it expires and whether the chain is complete.",
    hubLine: "An HTTP header checker with security header grades and SSL certificate details: issuer, names, expiry and chain.",
  },
  {
    route: "/tools/base64-encode-decode",
    label: "Base64 Encode and Decode",
    primary: "base64 decode",
    secondary: ["base64 encode", "base64 to image", "image to base64", "base64 converter"],
    title: "Base64 Decode and Encode: Text, Files and Images",
    description:
      "Free Base64 decode and encode tool: convert text or files, make data URIs for images, use URL-safe Base64 and preview decoded files. Runs in your browser.",
    h1: "Base64 Encode and Decode",
    h1Accent: "Base64",
    intro:
      "Paste text or Base64 to convert it as you type, or pick a file to encode it. Decoded images show a preview, other files can be downloaded, and URL-safe Base64 and data URIs work both ways. Nothing is uploaded.",
    hubLine: "A Base64 decode and encode tool for text and files, with URL-safe Base64, data URIs and image previews.",
  },
  {
    route: "/tools/url-encode-decode",
    label: "URL Encode and Decode",
    primary: "url encode",
    secondary: ["url decode", "url encoder", "percent encoding", "decode url online"],
    title: "URL Encode and Decode: Percent-Encoding Converter",
    description:
      "Free URL encode and decode tool: percent-encode text, query values or whole links, turn %20 and + back into text, and see every query parameter decoded.",
    h1: "URL Encode and Decode",
    h1Accent: "URL",
    intro:
      "Paste text to percent-encode it for a link or a query string, or paste an encoded URL to read it. Choose whether you're encoding one value or a whole address, and see every query parameter decoded in a table.",
    hubLine: "A URL encode and decode tool for query strings and links, with a breakdown of every query parameter.",
  },
  {
    route: "/tools/jwt-decoder",
    label: "JWT Decoder",
    primary: "jwt decoder",
    secondary: ["decode jwt", "jwt parser", "jwt token decoder", "jwt expiry checker"],
    title: "JWT Decoder: Read Token Header, Payload and Expiry",
    description:
      "Free JWT decoder: paste a JSON Web Token to read its header, payload and claims, see when it expires and what its algorithm means. Nothing leaves your browser.",
    h1: "JWT Decoder",
    h1Accent: "JWT",
    intro:
      "Paste a JSON Web Token to see its header and payload as formatted JSON, what each standard claim means, and whether it has expired. The token is decoded in your browser and never sent anywhere.",
    hubLine: "A JWT decoder that shows a token's header, payload, claims and expiry, without sending the token anywhere.",
  },
  {
    route: "/tools/regex-tester",
    label: "Regex Tester",
    primary: "regex tester",
    secondary: ["regex checker", "regular expression tester", "javascript regex tester", "regex explainer"],
    title: "Regex Tester: Test and Explain Regular Expressions",
    description:
      "Free regex tester: try a regular expression on your text, see every match and group highlighted, test a replacement and read each part of the pattern explained.",
    h1: "Regex Tester and Explainer",
    h1Accent: "Regex",
    intro:
      "Type a regular expression and some text to see every match highlighted as you type, with what each group captured. Each part of the pattern is explained in plain English, and you can try a find-and-replace. It runs on JavaScript's regex engine, in your browser.",
    hubLine: "A regex tester that highlights matches and groups, tries replacements and explains each part of the pattern.",
  },
  {
    route: "/tools/unix-timestamp-converter",
    label: "Unix Timestamp Converter",
    primary: "unix timestamp converter",
    secondary: ["epoch converter", "timestamp to date", "date to timestamp", "current unix time"],
    title: "Unix Timestamp Converter: Epoch to Date and Back",
    description:
      "Free Unix timestamp converter: turn epoch seconds or milliseconds into a date in UTC, your time zone or Philippine time, and turn a date back into a timestamp.",
    h1: "Unix Timestamp Converter",
    h1Accent: "Unix Timestamp",
    intro:
      "Paste a Unix timestamp in seconds or milliseconds to see the date in UTC, in your time zone and in any other, or pick a date and time to get its timestamp. The current Unix time ticks along at the top.",
    hubLine: "A Unix timestamp converter for seconds and milliseconds, both ways, in UTC, your time zone or Philippine time.",
  },
  {
    route: "/tools/uuid-generator",
    label: "UUID Generator",
    primary: "uuid generator",
    secondary: ["guid generator", "uuid v4 generator", "uuid v7 generator", "uuid validator"],
    title: "UUID Generator: Version 4, 7 and 5 UUIDs in Bulk",
    description:
      "Free UUID generator: make random version 4 or time-ordered version 7 UUIDs, up to 1,000 at once, create name-based v5 UUIDs and check any UUID or GUID.",
    h1: "UUID Generator",
    h1Accent: "UUID",
    intro:
      "Generate random version 4 or time-ordered version 7 UUIDs, one or up to 1,000 at a time, or a name-based version 5 UUID. Copy them as standard UUIDs or Microsoft-style GUIDs, and check any UUID's version and time.",
    hubLine: "A UUID generator for v4, v7 and v5 UUIDs, up to 1,000 at once, with GUID formats and a UUID checker.",
  },
];

const BY_ROUTE = new Map(seoKeywords.map((entry) => [entry.route, entry]));

/** The keyword entry for a route ("/", "/services", …), if it has one. */
export function seoFor(route: string): SeoKeywordEntry | undefined {
  return BY_ROUTE.get(route);
}

/** Like seoFor, for routes that must have an entry (throws during the build otherwise). */
export function requireSeo(route: string): SeoKeywordEntry {
  const entry = BY_ROUTE.get(route);
  if (!entry) throw new Error(`src/data/seoKeywords.ts has no entry for ${route}`);
  return entry;
}

/** Splits an H1 around its accent words: [before, accent, after]. */
export function splitH1(entry: SeoKeywordEntry): [string, string, string] {
  const accent = entry.h1Accent;
  const at = accent ? entry.h1.indexOf(accent) : -1;
  if (!accent || at < 0) return [entry.h1, "", ""];
  return [entry.h1.slice(0, at), accent, entry.h1.slice(at + accent.length)];
}
