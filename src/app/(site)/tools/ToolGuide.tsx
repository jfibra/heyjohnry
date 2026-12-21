import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { guideFor } from "@/data/toolGuides";
import { requireSeo } from "@/data/seoKeywords";
import { toolsList } from "@/data/tools";
import { InlineLinks } from "@/components/content/InlineLinks";
import { JsonLd } from "@/components/seo/JsonLd";
import { PERSON_ID } from "@/lib/mydailykit";
import { breadcrumbJsonLd, faqJsonLd, webApplicationJsonLd } from "@/lib/seo/jsonld";
import { toolTrail } from "./ToolChrome";

const h2 = "font-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-white";
const body = "text-[15px] text-[#b4b8bb] leading-relaxed";

/**
 * Help content under a tool: intro, how-to, features, extra sections, a
 * visible FAQ, related tools and a soft call to action. Server-rendered from
 * src/data/toolGuides.ts; adds no client JavaScript.
 */
export function ToolGuide({ route }: { route: string }) {
  const guide = guideFor(route);
  if (!guide) return null;

  return (
    <section
      aria-labelledby="tool-guide-title"
      className="relative bg-[#0d0d0d] border-t border-white/10"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-14">
        <div className="space-y-4">
          <h2 id="tool-guide-title" className={h2}>
            {guide.title}
          </h2>
          {guide.intro.map((p, i) => (
            <p key={i} className={body}>
              <InlineLinks text={p} />
            </p>
          ))}
        </div>

        <div className="space-y-5">
          <h2 className={h2}>{guide.howToTitle}</h2>
          <ol className="space-y-3">
            {guide.steps.map((step, i) => (
              <li key={i} className="flex gap-4 items-start">
                <span
                  aria-hidden="true"
                  className="shrink-0 w-8 h-8 rounded-full bg-[#e40a2d]/15 border border-[#e40a2d]/50 text-[#ff4d6a] font-display font-bold text-sm flex items-center justify-center"
                >
                  {i + 1}
                </span>
                <span className={`${body} pt-1`}>{step}</span>
              </li>
            ))}
          </ol>
        </div>

        {guide.features && guide.features.length > 0 && (
          <div className="space-y-5">
            <h2 className={h2}>{guide.featuresTitle ?? "Features"}</h2>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {guide.features.map((f) => (
                <li key={f.title} className="mystory-bracket-left p-5 space-y-2">
                  <h3 className="font-display text-lg font-bold uppercase text-white">{f.title}</h3>
                  <p className="text-sm text-[#b4b8bb] leading-relaxed">
                    <InlineLinks text={f.text} />
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {guide.sections?.map((section, si) => (
          <div key={section.title} className="space-y-4">
            <h2 className={h2}>{section.title}</h2>
            {section.paragraphs.map((p, i) => (
              <p key={i} className={body}>
                <InlineLinks text={p} />
              </p>
            ))}
            {section.table && (
              // The caption sits outside the scrolling area so it stays readable on phones.
              <figure className="rounded-xl border border-white/10">
                <figcaption id={`guide-table-${si}`} className="px-4 pt-3 pb-2 text-xs text-[#878c8f]">
                  {section.table.caption}
                </figcaption>
                <div
                  role="region"
                  aria-labelledby={`guide-table-${si}`}
                  tabIndex={0}
                  className="overflow-x-auto rounded-b-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f52b47]"
                >
                  <table aria-labelledby={`guide-table-${si}`} className="w-full min-w-[560px] text-sm text-left">
                    <thead>
                      <tr className="border-b border-white/10 text-white">
                        {section.table.head.map((h, i) => (
                          <th key={i} scope="col" className="px-4 py-2 font-semibold">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row, r) => (
                        <tr key={r} className="border-b border-white/5 last:border-0 align-top">
                          {row.map((cell, c) =>
                            c === 0 ? (
                              <th key={c} scope="row" className="px-4 py-2 font-semibold text-white">
                                {cell}
                              </th>
                            ) : (
                              <td key={c} className="px-4 py-2 text-[#b4b8bb] tabular-nums">
                                {cell}
                              </td>
                            )
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </figure>
            )}
            {section.after?.map((p, i) => (
              <p key={`after-${i}`} className={body}>
                <InlineLinks text={p} />
              </p>
            ))}
          </div>
        ))}

        <div className="space-y-5">
          <h2 className={h2}>Frequently asked questions</h2>
          <div className="divide-y divide-white/10 border-y border-white/10">
            {guide.faqs.map((faq) => (
              <div key={faq.q} className="py-5 space-y-2">
                <h3 className="text-base font-bold text-white">{faq.q}</h3>
                <p className={body}>{faq.a}</p>
              </div>
            ))}
          </div>
        </div>

        <nav aria-labelledby="related-tools" className="space-y-5">
          <h2 id="related-tools" className={h2}>
            Related free tools
          </h2>
          <ul className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {guide.related.map((r) => (
              <li key={r.href}>
                <Link
                  href={r.href}
                  className="workshop-card h-full p-5 rounded-2xl border border-white/10 hover:border-[#e40a2d]/60 flex flex-col gap-2 group transition-colors"
                >
                  <span className="flex items-start justify-between gap-2 text-sm font-bold text-white group-hover:text-[#ff4d6a]">
                    <span>{r.anchor}</span>
                    <ArrowUpRight aria-hidden="true" className="w-4 h-4 shrink-0 text-[#e40a2d]" />
                  </span>
                  <span className="text-xs text-[#878c8f] leading-relaxed">{r.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mystory-bracket-left p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="font-display text-xl font-bold uppercase text-white">
            Need a custom tool for your business?
          </p>
          <Link
            href="/services"
            className="inline-flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-[0.14em] text-[#ff4d6a] hover:text-white transition-colors"
          >
            Hire me <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}

/** schema.org applicationCategory for each tool category (Google's list of values). */
const APP_CATEGORY: Record<string, string> = {
  Developer: "DeveloperApplication",
  Design: "DesignApplication",
  Images: "MultimediaApplication",
  Marketing: "BusinessApplication",
  Productivity: "UtilitiesApplication",
  SEO: "BusinessApplication",
  Web: "DeveloperApplication",
};

/**
 * WebApplication, BreadcrumbList and FAQPage JSON-LD for a tool route. The
 * FAQ uses the same strings ToolGuide shows.
 */
export function ToolJsonLd({ route }: { route: string }) {
  const seo = requireSeo(route);
  const guide = guideFor(route);
  const slug = route.split("/")[2];
  const tool = toolsList.find((t) => t.slug === slug);
  return (
    <JsonLd
      data={[
        webApplicationJsonLd({
          name: route === `/tools/${slug}` ? seo.label : seo.h1,
          url: route,
          description: seo.description,
          category: (tool && APP_CATEGORY[tool.category]) || "UtilitiesApplication",
          personId: PERSON_ID,
          featureList: guide?.featureList,
        }),
        breadcrumbJsonLd(toolTrail(route)),
        faqJsonLd(guide?.faqs ?? [], route),
      ]}
    />
  );
}
