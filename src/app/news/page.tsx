import React from "react";
import Link from "next/link";
import { initialNewsPosts } from "@/data/news";
import {
  Calendar,
  Clock,
  ArrowRight,
  User,
  BookOpen,
} from "lucide-react";

export const metadata = {
  title: "Insights & Technical Articles",
  description:
    "In-depth articles, case studies, and tutorials on full-stack web engineering, Next.js performance, and software architecture by Johnry Fibra.",
};

export default function NewsPage() {
  return (
    <div className="relative py-12 sm:py-20 bg-[#080c14] min-h-screen overflow-hidden">
      {/* Ambient background glows */}
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-950/70 border border-purple-800/80 text-purple-400 text-xs font-semibold mb-4 shadow-sm">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Technical Insights &amp; Engineering Blog</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white mb-4 leading-tight">
            Articles &amp; <span className="text-gradient-neon">Engineering Notes</span>
          </h1>

          <p className="text-lg text-slate-300 leading-relaxed">
            Perspectives on modern web architecture, PostgreSQL performance tuning, Next.js caching patterns, and building production-grade digital products.
          </p>
        </div>

        {/* Articles Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {initialNewsPosts.map((post) => (
            <article
              key={post.id}
              className="workshop-card p-6 sm:p-8 flex flex-col justify-between group hover:border-blue-500/60"
            >
              <div>
                {/* Meta Header */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mb-4 pb-3 border-b border-slate-800">
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-md bg-blue-950 text-blue-300 border border-blue-800 font-mono">
                    {post.category}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-[11px]">
                    <Calendar className="w-3.5 h-3.5 text-slate-500" /> {post.publishedAt}
                  </span>
                  <span className="text-slate-700">•</span>
                  <span className="flex items-center gap-1 font-mono text-[11px]">
                    <Clock className="w-3.5 h-3.5 text-slate-500" /> {post.readingTime}
                  </span>
                </div>

                {/* Title */}
                <h2 className="text-2xl font-bold text-white mb-3 group-hover:text-blue-400 transition-colors leading-snug">
                  <Link href={`/news/${post.slug}`}>{post.title}</Link>
                </h2>

                {/* Excerpt */}
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-6">
                  {post.excerpt}
                </p>
              </div>

              <div>
                {/* Tags */}
                <div className="flex flex-wrap gap-1.5 mb-6">
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-400 font-mono"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-4 border-t border-slate-800 text-xs">
                  <div className="flex items-center gap-2 text-slate-400 font-medium">
                    <User className="w-3.5 h-3.5 text-blue-400" />
                    <span>{post.author}</span>
                  </div>

                  <Link
                    href={`/news/${post.slug}`}
                    className="font-bold text-blue-400 hover:text-blue-300 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                  >
                    <span>Read Article</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
