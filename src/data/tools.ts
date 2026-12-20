export interface ToolItem {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: "Developer" | "Design" | "Images" | "Marketing" | "Productivity" | "Web";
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
  "Web",
] as const;

export type ToolCategory = typeof toolCategories[number];

export const toolsList: ToolItem[] = [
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
      "Beautify, inspect, validate, and minify JSON with real-time syntax checking, tree view parsing, and 1-click clipboard copy.",
    category: "Developer",
    iconName: "FileJson",
    popular: true,
    tags: ["JSON", "Formatter", "Validator", "Minifier", "Tree View"],
  },
  {
    id: "image-compressor",
    slug: "image-compressor",
    name: "Image Compressor",
    description:
      "Compress JPEG, PNG, and WebP images directly in your browser without uploading to external servers. Save up to 85% in file size.",
    category: "Images",
    iconName: "Minimize2",
    popular: true,
    badge: "Client-Side",
    tags: ["Image Compression", "WebP", "Privacy Safe", "Zero Upload"],
  },
  {
    id: "image-resizer",
    slug: "image-resizer",
    name: "Image Resizer",
    description:
      "Resize pictures to exact pixel dimensions or presets for social media (Twitter headers, avatars, OpenGraph) with aspect ratio lock.",
    category: "Images",
    iconName: "Maximize2",
    tags: ["Resize", "Dimensions", "Social Presets", "Canvas API"],
  },
  {
    id: "color-palette-generator",
    slug: "color-palette-generator",
    name: "Color Palette Generator",
    description:
      "Generate aesthetic, accessible color palettes. Lock favorite shades, analyze WCAG contrast ratios, and export as CSS variables or Tailwind tokens.",
    category: "Design",
    iconName: "Palette",
    popular: true,
    tags: ["Color Palette", "Tailwind CSS", "WCAG Contrast", "HEX / RGB"],
  },
  {
    id: "password-generator",
    slug: "password-generator",
    name: "Secure Password Generator",
    description:
      "Generate cryptographically secure passwords and passphrases using hardware-level entropy with custom complexity rules and entropy analysis.",
    category: "Productivity",
    iconName: "ShieldAlert",
    tags: ["Security", "Entropy", "Random Password", "Crypto API"],
  },
  {
    id: "favicon-generator",
    slug: "favicon-generator",
    name: "Favicon Generator",
    description:
      "Convert any image, emoji, or logo into a complete favicon package (16x16, 32x32, 48x48, 180x180 Apple Touch) with ready-to-paste HTML code.",
    category: "Web",
    iconName: "Globe",
    tags: ["Favicon", "Apple Touch Icon", "ICO", "HTML Snippet"],
  },
  {
    id: "og-image-generator",
    slug: "og-image-generator",
    name: "OG Social Image Generator",
    description:
      "Design custom 1200x630 OpenGraph social share cards for blog posts and websites with live gradient themes and instant PNG download.",
    category: "Marketing",
    iconName: "Sparkles",
    newTool: true,
    tags: ["OpenGraph", "Social Card", "Twitter Card", "Canvas Render"],
  },
  {
    id: "utm-builder",
    slug: "utm-builder",
    name: "UTM Campaign Builder",
    description:
      "Build sanitized Google Analytics campaign tracking URLs with standard UTM parameters (source, medium, campaign, content) and instant shortener link.",
    category: "Marketing",
    iconName: "Target",
    tags: ["Google Analytics", "UTM Parameters", "Campaign URL", "Marketing"],
  },
];
