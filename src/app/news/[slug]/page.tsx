import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { initialNewsPosts, NewsPost } from "@/data/news";
import { supabase } from "@/lib/supabase";
import { siteConfig } from "@/data/siteConfig";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ArrowLeft, Calendar, Clock } from "lucide-react";

interface PageProps {
  params: Promise<{ slug: string }>;
}

async function getPostBySlug(slug: string): Promise<NewsPost | null> {
  // First check initial posts
  const localPost = initialNewsPosts.find((p) => p.slug === slug);
  if (localPost) return localPost;

  try {
    const { data, error } = await supabase
      .from("news_posts")
      .select("*")
      .eq("slug", slug)
      .eq("is_published", true)
      .single();

    if (error || !data) return null;

    return {
      id: data.id,
      slug: data.slug,
      title: data.title,
      excerpt: data.excerpt,
      content: data.content,
      category: data.category || "Engineering",
      tags: data.tags || [],
      author: data.author || "Johnry Fibra",
      readingTime: data.reading_time || "4 min read",
      publishedAt: data.published_at ? data.published_at.slice(0, 10) : "2026-09-01",
      coverImage: data.cover_image,
    };
  } catch (err) {
    console.error("Error fetching article by slug:", err);
    return null;
  }
}

export async function generateMetadata({ params }: PageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    return {
      title: "Article Not Found",
    };
  }

  return {
    title: `${post.title} | ${siteConfig.name}`,
    description: post.excerpt,
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: "article",
      publishedTime: post.publishedAt,
      authors: [post.author],
      tags: post.tags,
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
    },
  };
}

export default async function NewsArticlePage({ params }: PageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post) {
    notFound();
  }

  // Structured JSON-LD Schema for SEO
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt,
    dateModified: post.publishedAt,
    author: {
      "@type": "Person",
      name: post.author,
      url: siteConfig.url,
    },
    publisher: {
      "@type": "Organization",
      name: siteConfig.name,
      logo: {
        "@type": "ImageObject",
        url: `${siteConfig.url}/logo.png`,
      },
    },
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${siteConfig.url}/news/${post.slug}`,
    },
  };

  return (
    <article className="py-12 sm:py-20 bg-white">
      {/* Inject SEO JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Back Link */}
        <div className="mb-8">
          <Link
            href="/news"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to all news &amp; insights</span>
          </Link>
        </div>

        {/* Article Header */}
        <header className="mb-12 pb-8 border-b border-slate-200">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <Badge variant="blue" size="md">
              {post.category}
            </Badge>
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" /> {post.publishedAt}
            </span>
            <span className="text-slate-300">•</span>
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {post.readingTime}
            </span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight mb-6">
            {post.title}
          </h1>

          <p className="text-lg text-slate-600 leading-relaxed font-normal mb-6">
            {post.excerpt}
          </p>

          <div className="flex items-center justify-between pt-4 border-t border-slate-100 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-700 font-bold">
                JF
              </div>
              <div>
                <div className="font-semibold text-slate-900">{post.author}</div>
                <div>Full-Stack Web Developer • {siteConfig.location}</div>
              </div>
            </div>
          </div>
        </header>

        {/* Article Body */}
        <div className="prose prose-slate max-w-none text-slate-800 leading-relaxed text-base sm:text-lg space-y-6">
          {post.content.split("\n\n").map((paragraph, index) => {
            const trimmed = paragraph.trim();
            if (!trimmed) return null;

            if (trimmed.startsWith("# ")) {
              return null; // Top title already rendered
            }
            if (trimmed.startsWith("## ")) {
              return (
                <h2
                  key={index}
                  className="text-2xl font-bold text-slate-900 mt-10 mb-4 tracking-tight"
                >
                  {trimmed.replace("## ", "")}
                </h2>
              );
            }
            if (trimmed.startsWith("- ")) {
              const items = trimmed.split("\n- ").map((item) => item.replace("- ", ""));
              return (
                <ul key={index} className="list-disc pl-6 space-y-2 my-4">
                  {items.map((it, i) => (
                    <li key={i} className="text-slate-700">
                      {it}
                    </li>
                  ))}
                </ul>
              );
            }

            return (
              <p key={index} className="text-slate-700 leading-relaxed">
                {trimmed}
              </p>
            );
          })}
        </div>

        {/* Tags */}
        <div className="pt-10 mt-12 border-t border-slate-200">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Article Tags
          </div>
          <div className="flex flex-wrap gap-2">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className="text-xs px-3 py-1 rounded-lg bg-slate-100 text-slate-700 font-medium"
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>

        {/* Next Step CTA */}
        <div className="mt-16 p-8 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">
              Have a web project or question?
            </h3>
            <p className="text-sm text-slate-600">
              Let&apos;s discuss modern architecture and full-stack execution for your digital platform.
            </p>
          </div>
          <Link href="/contact" className="shrink-0">
            <Button variant="primary">Get in Touch</Button>
          </Link>
        </div>
      </div>
    </article>
  );
}
