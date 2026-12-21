export interface ToolItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: "Developer" | "Design" | "Images" | "Marketing" | "Productivity" | "SEO" | "Web";
  iconName: string;
  popular?: boolean;
  newTool?: boolean;
  badge?: string;
  tags: string[];
  /** Optional external URL (defaults to /tools/{slug}) */
  url?: string;
  /** When the Studio directory entry was last saved. */
  updatedAt?: string;
}

export const toolCategories = [
  "All",
  "Developer",
  "Design",
  "Images",
  "Marketing",
  "Productivity",
  "SEO",
  "Web",
] as const;

export type ToolCategory = typeof toolCategories[number];

export const toolsList: ToolItem[] = [
  {
    id: "website-audit",
    slug: "website-audit",
    name: "Free Website Audit",
    description:
      "Check any website's SEO, speed, mobile, security and lead-readiness in one free report: a 0–100 score, the top 3 fixes and plain-language steps for every issue. No sign-up.",
    category: "SEO",
    iconName: "CheckCircle2",
    popular: true,
    newTool: true,
    badge: "New",
    tags: ["SEO Audit", "Website Checker", "Core Web Vitals", "Security Headers"],
  },
  {
    id: "qr-code-generator",
    slug: "qr-code-generator",
    name: "QR Code Generator",
    description:
      "QR codes for links, Wi-Fi, contacts and 12 more types, with custom dot and corner styles, a logo or icon in the center, frames, tracked or static links, and PNG, SVG and PDF downloads.",
    category: "Productivity",
    iconName: "QrCode",
    popular: true,
    badge: "Flagship",
    tags: ["QR Code", "Custom Styles", "Center Logo", "Frames", "PNG / SVG / PDF"],
  },
  {
    id: "link-shortener",
    slug: "link-shortener",
    name: "Link Shortener",
    description:
      "Create clean, trackable short URLs with custom vanity slugs, automated QR code generation, and live click analytics.",
    category: "Marketing",
    iconName: "Link2",
    popular: true,
    badge: "Database Backed",
    tags: ["URL Shortener", "Vanity Slugs", "Click Tracking", "QR Preview"],
  },
  {
    id: "json-formatter",
    slug: "json-formatter",
    name: "JSON Formatter & Validator",
    description:
      "Beautify, validate and minify JSON in your browser. Search it as a tree, check a JSON Schema, convert to YAML or CSV, and open files up to 10 MB. Long numbers stay exact.",
    category: "Developer",
    iconName: "FileJson",
    popular: true,
    tags: ["JSON", "Tree View", "JSON Schema", "YAML", "CSV"],
  },
  {
    id: "image-compressor",
    slug: "image-compressor",
    name: "Image Compressor",
    description:
      "Compress up to 50 images at once to a quality or a size like 100 KB, as JPG, WebP, AVIF or a smaller PNG. Download a ZIP; GPS data is removed and nothing is uploaded.",
    category: "Images",
    iconName: "Minimize2",
    popular: true,
    badge: "Client-Side",
    tags: ["Image Compression", "AVIF", "WebP", "Batch ZIP", "Zero Upload"],
  },
  {
    id: "image-resizer",
    slug: "image-resizer",
    name: "Image Resizer",
    description:
      "Resize up to 50 images to exact pixels, a percentage or presets for Instagram, Facebook, LinkedIn, YouTube and X. Crop or fit instead of stretching, cap the size in KB, get a ZIP.",
    category: "Images",
    iconName: "Maximize2",
    tags: ["Resize", "Crop", "Social Presets", "Batch ZIP"],
  },
  {
    id: "color-palette-generator",
    slug: "color-palette-generator",
    name: "Color Palette Generator",
    description:
      "Build palettes from a hex code or image with color harmonies, 50–950 shade scales, a color-blindness preview and WCAG checks. Export CSS, Tailwind v4/v3, SCSS, JSON or PNG.",
    category: "Design",
    iconName: "Palette",
    popular: true,
    tags: ["Color Harmony", "Shade Scales", "Tailwind v4", "WCAG Contrast"],
  },
  {
    id: "password-generator",
    slug: "password-generator",
    name: "Secure Password Generator",
    description:
      "Generate strong random passwords, EFF passphrases and PINs with your browser's secure random numbers, see the entropy and crack time, and check a password privately.",
    category: "Productivity",
    iconName: "ShieldAlert",
    tags: ["Security", "Random Password", "Passphrase", "Crypto API"],
  },
  {
    id: "favicon-generator",
    slug: "favicon-generator",
    name: "Favicon Generator",
    description:
      "Turn an emoji, letters or your logo into one ZIP: favicon.ico (16, 32, 48), an SVG favicon with dark mode, the apple touch icon, 192 and 512 app icons and a web manifest.",
    category: "Web",
    iconName: "Globe",
    tags: ["Favicon", "ICO", "Apple Touch Icon", "Web Manifest"],
  },
  {
    id: "og-image-generator",
    slug: "og-image-generator",
    name: "OG Social Image Generator",
    description:
      "Design share images with 10 templates, Google Fonts, your photo and logo, sized for Facebook, X, LinkedIn and Pinterest. Preview the shared link and copy the meta tags.",
    category: "Marketing",
    iconName: "Sparkles",
    newTool: true,
    tags: ["OpenGraph", "Social Card", "Pinterest Pin", "Meta Tags"],
  },
  {
    id: "utm-builder",
    slug: "utm-builder",
    name: "UTM Campaign Builder",
    description:
      "Build GA4 campaign URLs one at a time or 500 at once, see the GA4 channel each lands in, save presets, and send the link to the shortener or a QR code.",
    category: "Marketing",
    iconName: "Target",
    tags: ["GA4", "UTM Parameters", "Campaign URL", "Bulk CSV"],
  },
  {
    id: "seo-checker",
    slug: "seo-checker",
    name: "SEO Checker",
    description:
      "Check a page's title, meta description, headings, canonical, robots.txt, sitemap, structured data and broken links, with a plain-language fix for each problem.",
    category: "SEO",
    iconName: "Search",
    newTool: true,
    tags: ["SEO", "Meta Tags", "Sitemap", "Schema"],
  },
  {
    id: "seo-audit-philippines",
    slug: "seo-audit-philippines",
    name: "SEO Audit Philippines",
    description:
      "A free SEO audit for Philippine businesses: see how your site does on Google, on phones and on Messenger or Viber leads, with fixes you can do yourself.",
    category: "SEO",
    iconName: "Compass",
    newTool: true,
    tags: ["SEO Philippines", "Local SEO", "Website Audit"],
  },
  {
    id: "website-speed-test",
    slug: "website-speed-test",
    name: "Website Speed Test",
    description:
      "Test a page's speed with Google PageSpeed data: Core Web Vitals (LCP, INP, CLS), server response time, page weight, images and caching, with fixes.",
    category: "SEO",
    iconName: "Gauge",
    newTool: true,
    tags: ["Page Speed", "Core Web Vitals", "PageSpeed Insights"],
  },
  {
    id: "meta-tag-checker",
    slug: "meta-tag-checker",
    name: "Meta Tag Checker",
    description:
      "Check a page's title, meta description and Open Graph and X (Twitter) tags, and preview how the link looks on Google, Facebook, LinkedIn and X.",
    category: "SEO",
    iconName: "FileCode",
    newTool: true,
    tags: ["Meta Tags", "Open Graph", "Twitter Card", "SERP Preview"],
  },
  {
    id: "robots-txt-generator",
    slug: "robots-txt-generator",
    name: "Robots.txt Generator",
    description:
      "Build a robots.txt file from presets (allow all, block AI training crawlers, WordPress, Shopify) and test whether Googlebot, GPTBot or any crawler may open a URL.",
    category: "SEO",
    iconName: "Bot",
    newTool: true,
    tags: ["robots.txt", "AI Crawlers", "Tester"],
  },
  {
    id: "xml-sitemap-generator",
    slug: "xml-sitemap-generator",
    name: "XML Sitemap Generator",
    description:
      "Crawl up to 500 pages of your site and download a sitemap.xml with only the pages Google should index: no redirects, errors or noindex pages.",
    category: "SEO",
    iconName: "Network",
    newTool: true,
    tags: ["Sitemap", "sitemap.xml", "Crawler"],
  },
  {
    id: "redirect-checker",
    slug: "redirect-checker",
    name: "Redirect Checker",
    description:
      "Follow a link through every 301, 302, 307 and 308 redirect and see each hop's status code and response headers, with loops and long chains flagged.",
    category: "SEO",
    iconName: "Workflow",
    newTool: true,
    tags: ["301 Redirect", "Redirect Chain", "HTTP Headers"],
  },
  {
    id: "broken-link-checker",
    slug: "broken-link-checker",
    name: "Broken Link Checker",
    description:
      "Crawl up to 100 pages of your site and list every link that returns 404, 410 or a server error, with the page it's on and its link text.",
    category: "SEO",
    iconName: "Unlink",
    newTool: true,
    tags: ["Broken Links", "404 Checker", "Crawler"],
  },
  {
    id: "schema-markup-generator",
    slug: "schema-markup-generator",
    name: "Schema Markup Generator",
    description:
      "Build JSON-LD for local businesses, organizations, articles, products, events, people and breadcrumbs, with Google's required fields checked.",
    category: "SEO",
    iconName: "Braces",
    newTool: true,
    tags: ["Schema", "JSON-LD", "Structured Data"],
  },
  {
    id: "serp-snippet-preview",
    slug: "serp-snippet-preview",
    name: "SERP Snippet Preview",
    description:
      "See your title and meta description as a Google result on desktop and phones, with pixel-width limits and where long text gets cut off.",
    category: "SEO",
    iconName: "ScanSearch",
    newTool: true,
    tags: ["SERP", "Meta Description", "Title Tag"],
  },
  {
    id: "word-counter",
    slug: "word-counter",
    name: "Word Counter",
    description:
      "Count words, characters and sentences as you type, with reading time, keyword density and limits for Google, X, Instagram and LinkedIn.",
    category: "Marketing",
    iconName: "WholeWord",
    newTool: true,
    tags: ["Word Count", "Character Count", "Keyword Density"],
  },
  {
    id: "http-header-checker",
    slug: "http-header-checker",
    name: "HTTP Header and SSL Checker",
    description:
      "See every response header for a URL, grade its security headers and check its SSL certificate: issuer, covered names, expiry date and chain.",
    category: "Web",
    iconName: "ShieldCheck",
    newTool: true,
    tags: ["HTTP Headers", "SSL Certificate", "Security Headers"],
  },
  {
    id: "base64-encode-decode",
    slug: "base64-encode-decode",
    name: "Base64 Encode and Decode",
    description:
      "Encode text or files to Base64 and decode Base64 back, with URL-safe Base64, data URIs for images and a preview of decoded images and files.",
    category: "Developer",
    iconName: "Binary",
    newTool: true,
    tags: ["Base64", "Data URI", "Encoding"],
  },
  {
    id: "url-encode-decode",
    slug: "url-encode-decode",
    name: "URL Encode and Decode",
    description:
      "Percent-encode text, query values or whole links, decode %20 and + back to text, and see every query parameter of a URL decoded.",
    category: "Developer",
    iconName: "Percent",
    newTool: true,
    tags: ["URL Encoding", "Percent-Encoding", "Query String"],
  },
  {
    id: "jwt-decoder",
    slug: "jwt-decoder",
    name: "JWT Decoder",
    description:
      "Read a JSON Web Token's header, payload and claims, see when it expires and what its algorithm means. The token never leaves your browser.",
    category: "Developer",
    iconName: "KeyRound",
    newTool: true,
    tags: ["JWT", "JSON Web Token", "Claims"],
  },
  {
    id: "regex-tester",
    slug: "regex-tester",
    name: "Regex Tester",
    description:
      "Test a regular expression on your text with every match and group highlighted, try a replacement, and read each part of the pattern explained.",
    category: "Developer",
    iconName: "Regex",
    newTool: true,
    tags: ["Regex", "Regular Expressions", "JavaScript"],
  },
  {
    id: "unix-timestamp-converter",
    slug: "unix-timestamp-converter",
    name: "Unix Timestamp Converter",
    description:
      "Turn Unix timestamps in seconds or milliseconds into dates in UTC, your time zone or Philippine time, and turn any date back into a timestamp.",
    category: "Developer",
    iconName: "CalendarClock",
    newTool: true,
    tags: ["Unix Time", "Epoch", "Time Zones"],
  },
  {
    id: "uuid-generator",
    slug: "uuid-generator",
    name: "UUID Generator",
    description:
      "Generate random v4 or time-ordered v7 UUIDs in bulk, make name-based v5 UUIDs, and check any UUID or GUID's version and time.",
    category: "Developer",
    iconName: "FingerprintPattern",
    newTool: true,
    tags: ["UUID", "GUID", "RFC 9562"],
  },
];
