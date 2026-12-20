import Link from "next/link";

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
  return (
    <nav aria-label="SEO tools" className="bg-[#0d0d0d] border-t border-white/5">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <p className="text-xs font-bold uppercase tracking-wide text-[#878c8f] mb-3">More free SEO tools</p>
        <ul className="flex flex-wrap gap-2">
          {AUDIT_PAGES.filter((p) => p.href !== current).map((p) => (
            <li key={p.href}>
              <Link href={p.href} className="inline-flex items-center min-h-11 px-4 rounded-full border border-white/10 text-sm text-[#d2d5d7] hover:text-white hover:border-white/30">
                {p.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}
