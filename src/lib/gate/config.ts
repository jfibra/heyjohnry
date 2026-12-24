export type GateMode = "required" | "optional" | "off";
export type ToolGroup = "A" | "B" | "C" | "never";

export interface ToolGateSpec {
  slug: string;
  name: string;
  group: ToolGroup;
  defaultMode: GateMode;
  /** True for URL checkers where checkedUrl/domain/score/grade may be stored on the lead. */
  isUrlTool: boolean;
  /** True when user files must never leave the browser (compressor/resizer). */
  clientOnlyMedia?: boolean;
}

export const NEVER_GATED_SLUGS = new Set([
  "password-generator",
  "jwt-decoder",
  "hash-generator",
]);

export const TOOL_GATE_SPECS: Record<string, ToolGateSpec> = {
  // Group A — URL checkers (default: required)
  "website-audit": { slug: "website-audit", name: "Free Website Audit", group: "A", defaultMode: "required", isUrlTool: true },
  "seo-checker": { slug: "seo-checker", name: "SEO Checker", group: "A", defaultMode: "required", isUrlTool: true },
  "seo-audit-philippines": { slug: "seo-audit-philippines", name: "SEO Audit Philippines", group: "A", defaultMode: "required", isUrlTool: true },
  "website-speed-test": { slug: "website-speed-test", name: "Website Speed Test", group: "A", defaultMode: "required", isUrlTool: true },
  "meta-tag-checker": { slug: "meta-tag-checker", name: "Meta Tag Checker", group: "A", defaultMode: "required", isUrlTool: true },
  "broken-link-checker": { slug: "broken-link-checker", name: "Broken Link Checker", group: "A", defaultMode: "required", isUrlTool: true },
  "http-header-checker": { slug: "http-header-checker", name: "HTTP Header Checker", group: "A", defaultMode: "required", isUrlTool: true },
  "redirect-checker": { slug: "redirect-checker", name: "Redirect Checker", group: "A", defaultMode: "required", isUrlTool: true },
  "xml-sitemap-generator": { slug: "xml-sitemap-generator", name: "XML Sitemap Generator", group: "A", defaultMode: "required", isUrlTool: true },
  "robots-txt-generator": { slug: "robots-txt-generator", name: "Robots.txt Generator & Tester", group: "A", defaultMode: "required", isUrlTool: true },

  // Group B — Generators (default: required)
  "qr-code-generator": { slug: "qr-code-generator", name: "QR Code Generator", group: "B", defaultMode: "required", isUrlTool: false },
  "link-shortener": { slug: "link-shortener", name: "Link Shortener", group: "B", defaultMode: "required", isUrlTool: true },
  "og-image-generator": { slug: "og-image-generator", name: "OG Image Generator", group: "B", defaultMode: "required", isUrlTool: false },
  "favicon-generator": { slug: "favicon-generator", name: "Favicon Generator", group: "B", defaultMode: "required", isUrlTool: false },
  "color-palette-generator": { slug: "color-palette-generator", name: "Color Palette Generator", group: "B", defaultMode: "required", isUrlTool: false },
  "utm-builder": { slug: "utm-builder", name: "UTM Campaign Builder", group: "B", defaultMode: "required", isUrlTool: false },
  "schema-markup-generator": { slug: "schema-markup-generator", name: "Schema Markup Generator", group: "B", defaultMode: "required", isUrlTool: false },
  "image-compressor": { slug: "image-compressor", name: "Image Compressor", group: "B", defaultMode: "required", isUrlTool: false, clientOnlyMedia: true },
  "image-resizer": { slug: "image-resizer", name: "Image Resizer", group: "B", defaultMode: "required", isUrlTool: false, clientOnlyMedia: true },

  // Group C — Text utilities (default: optional)
  "json-formatter": { slug: "json-formatter", name: "JSON Formatter & Validator", group: "C", defaultMode: "optional", isUrlTool: false },
  "base64-encode-decode": { slug: "base64-encode-decode", name: "Base64 Encode & Decode", group: "C", defaultMode: "optional", isUrlTool: false },
  "url-encode-decode": { slug: "url-encode-decode", name: "URL Encode & Decode", group: "C", defaultMode: "optional", isUrlTool: false },
  "regex-tester": { slug: "regex-tester", name: "Regex Tester", group: "C", defaultMode: "optional", isUrlTool: false },
  "unix-timestamp-converter": { slug: "unix-timestamp-converter", name: "Unix Timestamp Converter", group: "C", defaultMode: "optional", isUrlTool: false },
  "uuid-generator": { slug: "uuid-generator", name: "UUID Generator", group: "C", defaultMode: "optional", isUrlTool: false },
  "word-counter": { slug: "word-counter", name: "Word Counter", group: "C", defaultMode: "optional", isUrlTool: false },
  "serp-snippet-preview": { slug: "serp-snippet-preview", name: "SERP Snippet Preview", group: "C", defaultMode: "optional", isUrlTool: false },

  // Never gated, never emailed (security)
  "password-generator": { slug: "password-generator", name: "Password Generator", group: "never", defaultMode: "off", isUrlTool: false },
  "jwt-decoder": { slug: "jwt-decoder", name: "JWT Decoder", group: "never", defaultMode: "off", isUrlTool: false },
  "hash-generator": { slug: "hash-generator", name: "Hash Generator", group: "never", defaultMode: "off", isUrlTool: false },
};

export function getToolGateSpec(slug: string): ToolGateSpec {
  const clean = slug.trim().toLowerCase();
  return (
    TOOL_GATE_SPECS[clean] ?? {
      slug: clean,
      name: clean,
      group: "C",
      defaultMode: "optional",
      isUrlTool: false,
    }
  );
}

/** Resolves effective mode; security tools are always forced to "off". */
export function resolveEffectiveGateMode(
  slug: string,
  configuredMode?: GateMode | null
): GateMode {
  if (NEVER_GATED_SLUGS.has(slug)) return "off";
  if (configuredMode === "off" || configuredMode === "optional" || configuredMode === "required") {
    return configuredMode;
  }
  return getToolGateSpec(slug).defaultMode;
}

export interface ToolGateClientConfig {
  slug: string;
  name: string;
  group: ToolGroup;
  mode: GateMode;
  heading: string;
  buttonText: string;
}

export const GATE_DEFAULTS = {
  heading: "Get your full result – we'll email you a copy",
  buttonRequired: "Unlock full result",
  buttonOptional: "Email me this result",
  noteRequired: "Free. Enter your email to see the full result.",
  noteOptional: "Free. We'll send a clean copy to your inbox.",
  cookieName: "hj_gate_v1",
  cookieMaxAgeSeconds: 30 * 24 * 60 * 60, // 30 days
  maxAttachmentBytes: 2 * 1024 * 1024, // 2 MB
  dedupeWindowMs: 10 * 60 * 1000, // 10 minutes
  rateLimits: {
    unlocksPerIpPerHour: 5,
    emailsPerAddressPerHour: 3,
    emailsPerAddressPerDay: 10,
  },
} as const;
