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
      "Beautify, validate and minify JSON in your browser. Errors show the exact line and column, Auto-fix repairs common mistakes, and long numbers keep every digit.",
    category: "Developer",
    iconName: "FileJson",
    popular: true,
    tags: ["JSON", "Formatter", "Validator", "Minifier", "Auto-fix"],
  },
  {
    id: "image-compressor",
    slug: "image-compressor",
    name: "Image Compressor",
    description:
      "Compress JPG, PNG and WebP images in your browser to a quality or a target size such as 100 KB. Nothing is uploaded, and you never get a file bigger than your original.",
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
      "Resize images to exact pixels or social presets. When the shape changes, crop with a draggable box or fit with padding instead of stretching, and cap the file size in KB or MB.",
    category: "Images",
    iconName: "Maximize2",
    tags: ["Resize", "Crop", "Social Presets", "Canvas API"],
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
      "Generate strong random passwords from 8 to 64 characters with your browser's secure random numbers. Every character type you pick is included, and look-alikes can be left out.",
    category: "Productivity",
    iconName: "ShieldAlert",
    tags: ["Security", "Random Password", "Crypto API", "No Upload"],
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
      "Build GA4 campaign URLs with source, medium, campaign, term and content. Required fields are checked, UTM tags already on the link are replaced, and nothing leaves your browser.",
    category: "Marketing",
    iconName: "Target",
    tags: ["Google Analytics", "UTM Parameters", "Campaign URL", "Marketing"],
  },
];
