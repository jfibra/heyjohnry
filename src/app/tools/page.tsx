"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toolsList, toolCategories } from "@/data/tools";
import {
  PageBanner,
  SplitPillButton,
} from "@/components/mystory/MyStoryUI";
import {
  Reveal,
  StaggerGroup,
  StaggerItem,
} from "@/components/mystory/MotionPrimitives";
import {
  Wrench,
  Search,
  ArrowUpRight,
  Sparkles,
  QrCode,
  Link2,
  FileJson,
  Minimize2,
  Maximize2,
  Palette,
  ShieldAlert,
  Globe,
  Target,
} from "lucide-react";

export default function ToolsPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const filteredTools = toolsList.filter((tool) => {
    const matchesCategory =
      selectedCategory === "All" || tool.category === selectedCategory;
    const matchesSearch =
      tool.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      tool.tags.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const renderIcon = (iconName: string) => {
    const cls = "w-5 h-5";
    switch (iconName) {
      case "QrCode":
        return <QrCode className={cls} />;
      case "Link2":
        return <Link2 className={cls} />;
      case "FileJson":
        return <FileJson className={cls} />;
      case "Minimize2":
        return <Minimize2 className={cls} />;
      case "Maximize2":
        return <Maximize2 className={cls} />;
      case "Palette":
        return <Palette className={cls} />;
      case "ShieldAlert":
        return <ShieldAlert className={cls} />;
      case "Globe":
        return <Globe className={cls} />;
      case "Sparkles":
        return <Sparkles className={cls} />;
      case "Target":
        return <Target className={cls} />;
      default:
        return <Wrench className={cls} />;
    }
  };

  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <PageBanner
        title="FREE WEB TOOLS"
        subtitle="A curated suite of 10 fast, client-side developer & creator utilities. Zero paywalls, zero telemetry, no account required."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Free Tools" }]}
        backgroundImage="/images/digital-workshop-hero.jpg"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
        {/* Search & Category Filter */}
        <Reveal>
          <div className="p-4 sm:p-5 rounded-[20px] bg-[#141414] border border-white/10 flex flex-col lg:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 overflow-x-auto w-full lg:w-auto pb-1 lg:pb-0 scrollbar-none">
              {toolCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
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
                placeholder="Search 10 tools..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="mystory-input pl-10 pr-4 py-2.5 text-xs"
              />
            </div>
          </div>
        </Reveal>

        {/* Tools Grid */}
        <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTools.map((tool) => (
            <StaggerItem key={tool.id}>
              <Link
                href={`/tools/${tool.slug}`}
                className="mystory-card p-6 sm:p-7 flex flex-col justify-between h-full group"
              >
                <div>
                  <div className="flex items-center justify-between mb-5">
                    <div className="w-12 h-12 rounded-full bg-[#191919] border border-white/10 group-hover:bg-[#e40a2d] group-hover:border-[#e40a2d] text-[#e40a2d] group-hover:text-white flex items-center justify-center transition-all">
                      {renderIcon(tool.iconName)}
                    </div>
                    {tool.badge && (
                      <span className="font-display text-[10px] uppercase tracking-widest px-2.5 py-1 rounded-full bg-[#e40a2d]/15 text-[#e40a2d] border border-[#e40a2d]/30">
                        {tool.badge}
                      </span>
                    )}
                  </div>

                  <div className="font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-[#e40a2d] mb-1">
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
            </StaggerItem>
          ))}
        </StaggerGroup>

        {/* Custom Tools CTA */}
        <Reveal>
          <div className="mystory-bracket-left p-8 sm:p-12 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="max-w-xl space-y-2">
              <div className="font-display text-xs uppercase tracking-[0.2em] text-[#e40a2d]">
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
