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
];
