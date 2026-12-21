import ToolLinksNav from "@/components/tools/ToolLinksNav";

/** The audit pages and SEO tools, linked from each other (server component). */
export const AUDIT_PAGES = [
  { href: "/tools/website-audit", label: "Free website audit" },
  { href: "/tools/seo-checker", label: "SEO checker" },
  { href: "/tools/website-speed-test", label: "Website speed test" },
  { href: "/tools/meta-tag-checker", label: "Meta tag checker" },
  { href: "/tools/seo-audit-philippines", label: "SEO audit Philippines" },
  { href: "/tools/robots-txt-generator", label: "Robots.txt generator" },
  { href: "/tools/xml-sitemap-generator", label: "XML sitemap generator" },
  { href: "/tools/redirect-checker", label: "Redirect checker" },
  { href: "/tools/broken-link-checker", label: "Broken link checker" },
  { href: "/tools/schema-markup-generator", label: "Schema markup generator" },
  { href: "/tools/serp-snippet-preview", label: "SERP preview" },
  { href: "/tools/word-counter", label: "Word counter" },
  { href: "/tools/http-header-checker", label: "Header and SSL checker" },
] as const;

export default function AuditToolsNav({ current }: { current: string }) {
  return <ToolLinksNav label="SEO tools" heading="More free SEO tools" pages={AUDIT_PAGES} current={current} />;
}
