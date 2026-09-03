import React from "react";
import Link from "next/link";
import { initialNewsPosts } from "@/data/news";
import { Badge } from "@/components/ui/Badge";
import { Calendar, Clock, ArrowRight, User, Sparkles } from "lucide-react";

export const metadata = {
  title: "News & Technical Articles",
  description:
    "Insights, case studies, and tutorials on full-stack web development, Next.js, and software architecture by Johnry Fibra.",
};

export default function NewsPage() {
  return (
    <div className="relative py-12 sm:py-20 bg-gradient-to-b from-slate-50/70 via-white to-slate-50/50 min-h-[90vh] overflow-hidden">
      {/* Ambient Backgrounds */}
      <div className="ambient-hero-orb-1" />
      <div className="ambient-hero-orb-2" />
      <div className="absolute inset-0 bg-grid-pattern opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-700 text-xs font-semibold mb-4 shadow-xs">
            <Sparkles className="w-3.5 h-3.5 text-purple-600" />
            <span>Technical Blog &amp; Insights</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 mb-4 leading-tight">
            News &amp; <span className="text-gradient-primary">Engineering Blog</span>
          </h1>

          <p className="text-lg text-slate-600 leading-relaxed">
            In-depth perspectives on modern web architecture, Next.js performance tuning, PostgreSQL optimization, and delivering production-ready web apps.
          </p>
        </div>

        {/* News Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {initialNewsPosts.map((post) => (
            <article
              key={post.id}
              className="flex flex-col justify-between p-8 rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:border-blue-300 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 group"
            >
              <div>
                {/* Meta Header */}
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mb-4 pb-3 border-b border-slate-100">
                  <Badge variant="blue" size="sm">
                    {post.category}
                  </Badge>
                  <span className="flex items-center gap-1 font-medium">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" /> {post.publishedAt}
                  </span>
                  <span>•</span>
                  <span className="flex items-center gap-1 font-medium">
                    <Clock className="w-3.5 h-3.5 text-slate-400" /> {post.readingTime}
                  </span>
                </div>

                {/* Title */}
                <h2 className="text-2xl font-bold text-slate-900 mb-3 group-hover:text-blue-600 transition-colors leading-snug">
                  <Link href={`/news/${post.slug}`}>{post.title}</Link>
                </h2>

                {/* Excerpt */}
                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                  {post.excerpt}
                </p>
              </div>

              <div>
                {/* Tags */}
                <div className="flex flex-wrap gap-1.5 mb-6">
                  {post.tags.map((tag) => (
                    <span
                      key={tag}
                      className="text-xs px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>

                {/* Footer */}
                <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs">
                  <div className="flex items-center gap-2 text-slate-600 font-medium">
                    <User className="w-3.5 h-3.5 text-blue-600" />
                    <span>{post.author}</span>
                  </div>

                  <Link
                    href={`/news/${post.slug}`}
                    className="font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 group-hover:translate-x-0.5 transition-transform"
                  >
                    <span>Read Full Article</span>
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
