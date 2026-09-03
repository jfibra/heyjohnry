"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toolsList, toolCategories } from "@/data/tools";
import {
  Wrench,
  Search,
  ArrowRight,
  Sparkles,
  QrCode,
  Link2,
  FileJson,
  Minimize2,
  Maximize2,
  Palette,
  KeyRound,
  LayoutTemplate,
  Target,
} from "lucide-react";

export default function ToolsPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const categories = toolCategories;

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
    switch (iconName) {
      case "QrCode":
        return <QrCode className="w-5 h-5 text-blue-400" />;
      case "Link2":
        return <Link2 className="w-5 h-5 text-indigo-400" />;
      case "FileJson":
        return <FileJson className="w-5 h-5 text-amber-400" />;
      case "Minimize2":
        return <Minimize2 className="w-5 h-5 text-emerald-400" />;
      case "Maximize2":
        return <Maximize2 className="w-5 h-5 text-cyan-400" />;
      case "Palette":
        return <Palette className="w-5 h-5 text-pink-400" />;
      case "KeyRound":
        return <KeyRound className="w-5 h-5 text-violet-400" />;
      case "Sparkles":
        return <Sparkles className="w-5 h-5 text-yellow-400" />;
      case "LayoutTemplate":
        return <LayoutTemplate className="w-5 h-5 text-purple-400" />;
      case "Target":
        return <Target className="w-5 h-5 text-lime-400" />;
      default:
        return <Wrench className="w-5 h-5 text-blue-400" />;
    }
  };

  return (
    <div className="relative py-12 sm:py-20 bg-[#080c14] min-h-screen overflow-hidden">
      {/* Ambient backgrounds */}
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-950/70 border border-blue-800/80 text-blue-400 text-xs font-semibold mb-4 shadow-sm">
            <Wrench className="w-3.5 h-3.5" />
            <span>100% Free Developer Tools</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-4 leading-tight">
            Free Web &amp; <span className="text-gradient-neon">Developer Utilities</span>
          </h1>

          <p className="text-lg text-slate-300 leading-relaxed">
            A curated suite of fast, client-side tools built to save you time. Zero paywalls, zero telemetry, and no account required.
          </p>
        </div>

        {/* Search & Category Filter */}
        <div className="workshop-panel p-4 rounded-2xl border border-slate-800 mb-12 flex flex-col md:flex-row items-center justify-between gap-4">
          {/* Categories */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 scrollbar-none">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-blue-600 text-white shadow-sm shadow-blue-500/30"
                    : "bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-800"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Search 10 tools..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        {/* Tools Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-20">
          {filteredTools.map((tool) => (
            <Link
              key={tool.id}
              href={`/tools/${tool.slug}`}
              className="workshop-card p-6 flex flex-col justify-between group hover:border-blue-500/60"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center group-hover:scale-105 group-hover:border-blue-500 transition-all">
                    {renderIcon(tool.iconName)}
                  </div>
                  {tool.badge && (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-blue-950 text-blue-300 border border-blue-800 font-mono">
                      {tool.badge}
                    </span>
                  )}
                </div>

                <div className="text-[10px] font-bold text-blue-400 uppercase tracking-wider mb-1 font-mono">
                  {tool.category}
                </div>

                <h2 className="text-xl font-bold text-white mb-2 group-hover:text-blue-400 transition-colors">
                  {tool.name}
                </h2>

                <p className="text-xs text-slate-300 line-clamp-2 mb-4 leading-relaxed">
                  {tool.description}
                </p>

                {/* Tags */}
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {tool.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400 font-mono"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-blue-400 font-semibold">
                <span>Launch Tool</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </Link>
          ))}
        </div>

        {/* Custom Tools CTA */}
        <div className="p-8 sm:p-12 rounded-2xl bg-gradient-to-r from-blue-950/80 via-slate-900 to-indigo-950/80 border border-blue-800/60 flex flex-col md:flex-row items-center justify-between gap-8 shadow-2xl">
          <div className="max-w-xl space-y-2">
            <h3 className="text-2xl font-extrabold text-white">
              Need a bespoke calculator or internal tool?
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              I build custom calculation engines, conversion pipelines, and workflow software for businesses and SaaS products.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-blue-600/30 transition-all shrink-0 cursor-pointer"
          >
            <span>Inquire About Custom Tools</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
