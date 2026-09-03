import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { initialNewsPosts } from "@/data/news";
import {
  ArrowLeft,
  Calendar,
  Clock,
  User,
} from "lucide-react";

export async function generateStaticParams() {
  return initialNewsPosts.map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = initialNewsPosts.find((p) => p.slug === slug);
  if (!post) {
    return { title: "Article Not Found" };
  }
  return {
    title: post.title,
    description: post.excerpt,
  };
}

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = initialNewsPosts.find((p) => p.slug === slug);

  if (!post) {
    notFound();
  }

  const relatedPosts = initialNewsPosts
    .filter((p) => p.slug !== slug)
    .slice(0, 2);

  return (
    <div className="relative py-12 sm:py-20 bg-[#080c14] min-h-screen overflow-hidden">
      {/* Ambient glows */}
      <div className="ambient-glow-mesh" />
      <div className="ambient-orb-blue" />
      <div className="ambient-orb-purple" />
      <div className="absolute inset-0 bg-grid-dark opacity-40 pointer-events-none" />

      <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Link */}
        <Link
          href="/news"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-blue-400 mb-8 transition-colors group"
        >
          <ArrowLeft className="w-3.5 h-3.5 group-hover:-translate-x-1 transition-transform" />
          <span>Back to Articles</span>
        </Link>

        {/* Article Header */}
        <header className="mb-10 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-950 text-blue-300 border border-blue-800 font-mono">
              {post.category}
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
            {post.title}
          </h1>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 font-mono border-y border-slate-800 py-3">
            <div className="flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-blue-400" />
              <span>{post.author}</span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span>{post.publishedAt}</span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>{post.readingTime}</span>
            </div>
          </div>
        </header>

        {/* Article Body */}
        <div className="workshop-panel p-6 sm:p-10 rounded-2xl border border-slate-800 space-y-6 text-sm sm:text-base text-slate-300 leading-relaxed shadow-2xl mb-12">
          {post.content.split("\n\n").map((paragraph, idx) => {
            if (paragraph.startsWith("## ")) {
              return (
                <h2
                  key={idx}
                  className="text-xl sm:text-2xl font-bold text-white pt-6 pb-2 border-b border-slate-800"
                >
                  {paragraph.replace("## ", "")}
                </h2>
              );
            }
            if (paragraph.startsWith("### ")) {
              return (
                <h3
                  key={idx}
                  className="text-lg font-bold text-blue-400 pt-4"
                >
                  {paragraph.replace("### ", "")}
                </h3>
              );
            }
            return <p key={idx}>{paragraph}</p>;
          })}

          {/* Tags */}
          <div className="pt-6 border-t border-slate-800 flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="text-xs px-3 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 font-mono"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* Related Articles */}
        {relatedPosts.length > 0 && (
          <div className="space-y-6 pt-6 border-t border-slate-800">
            <h2 className="text-xl font-bold text-white">More Engineering Notes</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {relatedPosts.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/news/${rel.slug}`}
                  className="workshop-card p-6 space-y-2 group"
                >
                  <div className="text-[10px] font-bold text-blue-400 uppercase font-mono">
                    {rel.category}
                  </div>
                  <h3 className="text-base font-bold text-white group-hover:text-blue-400 transition-colors">
                    {rel.title}
                  </h3>
                  <p className="text-xs text-slate-400 line-clamp-2">
                    {rel.excerpt}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
