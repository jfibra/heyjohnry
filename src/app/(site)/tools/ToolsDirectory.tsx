"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toolCategories } from "@/data/tools";
import {
  PageBanner,
  SplitPillButton,
} from "@/components/mystory/MyStoryUI";
import { Reveal } from "@/components/mystory/MotionPrimitives";
import { useFilterGrid } from "@/components/ui/useFilterGrid";
import { Search, ArrowUpRight } from "lucide-react";

export interface DirectoryTool {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  badge?: string;
  tags: string[];
  /** /tools/<slug> or the tool's external URL */
  href: string;
  /** Icon rendered on the server (keeps the icon set out of the client bundle) */
  icon: React.ReactNode;
}

/** Interactive part of /tools (category filter + search). Data comes from page.tsx. */
export default function ToolsDirectory({
  tools,
  heading,
  intro,
}: {
  tools: DirectoryTool[];
  /** H1 and lead paragraph from src/data/seoKeywords.ts. */
  heading: string;
  intro: string;
}) {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const { barRef, onCategoryClick, onSearchChange, cardProps } = useFilterGrid();
  // Only categories that have a published tool, so no chip leads to an empty grid.
  const categories = toolCategories.filter((cat) => cat === "All" || tools.some((tool) => tool.category === cat));

  const filteredTools = tools.filter((tool) => {
    const matchesCategory =
      selectedCategory === "All" || tool.category === selectedCategory;
    const matchesSearch =
      tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <PageBanner
        title={heading}
        subtitle={intro}
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Free Tools" }]}
        backgroundImage="/images/digital-workshop-hero.jpg"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
        {/* Search & Category Filter */}
        <Reveal>
          <div ref={barRef} data-filter-bar className="p-4 sm:p-5 rounded-[20px] bg-[#141414] border border-white/10 flex flex-col lg:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0 scrollbar-none" role="group" aria-label="Filter tools by category">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={selectedCategory === cat}
                  onClick={() => {
                    onCategoryClick();
                    setSelectedCategory(cat);
                  }}
                  className={`px-4 py-2 rounded-full font-display text-xs font-semibold uppercase tracking-wider whitespace-nowrap transition-all cursor-pointer ${
                    selectedCategory === cat
                      ? "bg-[#e40a2d] text-white"
                      : "bg-[#191919] text-[#b4b8bb] hover:text-white border border-white/10 hover:border-[#e40a2d]/50"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72 shrink-0">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#e40a2d]" />
              <input
                type="text"
                placeholder={`Search ${tools.length} tools...`}
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange();
                  setSearchQuery(e.target.value);
                }}
                aria-label="Search tools"
                className="mystory-input pl-10 pr-4 py-2.5 text-xs"
              />
            </div>
          </div>
        </Reveal>

        {/* Tools Grid */}
        {/* No scroll reveal here: cards change with the filter (see useFilterGrid). */}
        <div key={selectedCategory} data-filter-grid className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTools.map((tool, index) => (
            <div key={tool.id} data-card {...cardProps(index)}>
              <Link
                href={tool.href}
                className="mystory-card p-6 sm:p-7 flex flex-col justify-between h-full group"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-full bg-[#191919] border border-white/10 group-hover:bg-[#e40a2d] group-hover:border-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center transition-all">
                      {tool.icon}
                    </div>
                    {tool.badge && (
                      <span className="font-display text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#e40a2d]/15 text-[#ff4d6a] border border-[#e40a2d]/30">
                        {tool.badge}
                      </span>
                    )}
                  </div>

                  <div className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f52b47] mb-1">
                    {tool.category}
                  </div>

                  <h2 className="font-display text-2xl font-bold uppercase text-white mb-2 group-hover:text-[#e40a2d] transition-colors">
                    {tool.name}
                  </h2>

                  <p className="text-sm text-[#878c8f] line-clamp-2 mb-5 leading-relaxed">
                    {tool.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5 mb-5">
                    {tool.tags.map((tag) => (
                      <span
                        key={tag}
                        className="font-display text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#191919] border border-white/10 text-[#b4b8bb]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-white/8 flex items-center justify-between font-display text-xs uppercase tracking-[0.14em] text-white group-hover:text-[#e40a2d] transition-colors">
                  <span>Launch Tool</span>
                  <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" />
                </div>
              </Link>
            </div>
          ))}
        </div>

        {/* Custom Tools CTA */}
        <Reveal>
          <div className="mystory-bracket-left p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-xl space-y-2">
              <div className="font-display text-xs uppercase tracking-[0.2em] text-[#f52b47]">
                CUSTOM UTILITIES
              </div>
              <h3 className="font-display text-2xl sm:text-3xl font-bold uppercase text-white">
                NEED A BESPOKE CALCULATOR OR INTERNAL TOOL?
              </h3>
              <p className="text-sm text-[#878c8f]">
                I build custom calculation engines, conversion pipelines, and
                workflow software for businesses and SaaS products.
              </p>
            </div>
            <SplitPillButton
              label="Inquire Custom Tool"
              href="/contact"
              size="lg"
            />
          </div>
        </Reveal>
      </div>
    </div>
  );
}
