import React from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedPosts } from "@/lib/content/public";
import { Markdown } from "@/components/content/Markdown";
import { PageBanner } from "@/components/ui/PageBanner";
import { JsonLd } from "@/components/seo/JsonLd";
import { breadcrumbJsonLd } from "@/lib/seo/jsonld";
import { ArrowLeft, Calendar, Clock, User, ArrowUpRight, RefreshCw } from "lucide-react";
import { AuthorBox } from "@/components/blog/AuthorBox";
import { ShareButtons } from "@/components/blog/ShareButtons";
import { siteConfig } from "@/data/siteConfig";
import { ServiceLinks } from "@/components/services/ServiceLinks";
import { PostCta } from "@/components/blog/PostCta";
import { formatPostDate, isoDate, wasUpdated } from "@/lib/content/dates";
import type { PublicPost } from "@/lib/content/public";
import { isOptimizableImage } from "../../projects/image-src";
import { withContentSeo } from "../../projects/seo";

/** Two related posts: same category or shared tags first, then newest. */
function relatedTo(post: PublicPost, posts: PublicPost[]): PublicPost[] {
  const tags = new Set(post.tags.map((t) => t.toLowerCase()));
  return posts
    .filter((p) => p.slug !== post.slug)
    .map((p, index) => ({
      p,
      index,
      score: (p.category === post.category ? 2 : 0) + p.tags.filter((t) => tags.has(t.toLowerCase())).length,
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, 2)
    .map(({ p }) => p);
}

/**
 * Blog article. Posts come from HeyJohnry Studio → Blog (published and due);
 * src/data/news.ts is the fallback when the database is unavailable. Posts
 * published or scheduled later render on demand.
 */
export async function generateStaticParams() {
  const posts = await getPublishedPosts();
  return posts.map((post) => ({
    slug: post.slug,
  }));
}

import {
  buildNextMetadata,
  getPageStructuredData,
  resolveSeo,
} from "@/lib/mydailykit";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const posts = await getPublishedPosts();
  const post = posts.find((p) => p.slug === slug);
  if (!post) return { title: "Article Not Found" };
  const metadata = await buildNextMetadata(`/news/${slug}`, {
    context: {
      title: post.title,
      category: post.category,
      excerpt: post.excerpt,
      author: post.author,
    },
    fallback: {
      title: `${post.title} | HeyJohnry`,
      description: post.excerpt,
    },
  });
  const ogImage = post.ogImage ?? post.coverImage;
  return withContentSeo(metadata, {
    title: post.seoTitle,
    description: post.seoDescription || post.excerpt,
    image: ogImage,
    imageAlt: post.coverAlt ?? post.title,
    ...(ogImage?.startsWith("/blog/og/") ? { imageWidth: 1200, imageHeight: 630 } : {}),
  });
}

export default async function NewsDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const posts = await getPublishedPosts();
  const post = posts.find((p) => p.slug === slug);
  if (!post) notFound();

  const seo = await resolveSeo(`/news/${slug}`, {
    context: {
      title: post.title,
      category: post.category,
      excerpt: post.excerpt,
      author: post.author,
    },
  });

  const relatedPosts = relatedTo(post, posts);
  const updated = wasUpdated(post.publishedAt, post.updatedAt);

  const schemas = getPageStructuredData(`/news/${slug}`, seo, {
    title: post.title,
    description: post.seoDescription || post.excerpt,
    image: post.ogImage ?? post.coverImage,
    publishedAt: isoDate(post.publishedAtIso ?? post.publishedAt),
    updatedAt: isoDate(post.updatedAt) ?? isoDate(post.publishedAtIso ?? post.publishedAt),
    wordCount: post.wordCount,
    category: post.category,
    keywords: post.tags,
  });

  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      {schemas.map((schema, idx) => (
        <script
          key={idx}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
        />
      ))}
      {/* The banner shows the category as its last crumb; the structured
          trail ends with the post itself, which is this page. */}
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Home", href: "/" },
            { label: "Blog", href: "/news" },
            { label: post.title, href: `/news/${post.slug}` },
          ]),
        ]}
      />
      <PageBanner
        title={post.category?.trim() || "Insights"}
        titleAs="div"
        backgroundImage={null}
        subtitle={post.title}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "Blog", href: "/news" },
          { label: post.category },
        ]}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
        <Link
          href="/news"
          className="inline-flex items-center gap-2 font-display text-xs uppercase tracking-[0.16em] text-[#b4b8bb] hover:text-[#e40a2d] transition-colors group"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform text-[#e40a2d]" />
          <span>Back to All Articles</span>
        </Link>

        {/* Meta Header */}
          <div className="space-y-4">
            <span className="inline-block font-display text-xs uppercase tracking-widest px-3 py-1 rounded-full bg-[#e40a2d] text-white">
              {post.category}
            </span>

            <h1 className="font-display text-3xl sm:text-5xl font-bold uppercase text-white leading-tight">
              {post.title}
            </h1>

            <div className="flex flex-wrap items-center gap-5 text-xs text-[#b4b8bb] border-y border-white/10 py-3.5">
              <span className="flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#e40a2d]" />
                {post.author}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
                <span className="sr-only">Published </span>
                <time dateTime={isoDate(post.publishedAtIso ?? post.publishedAt)}>{formatPostDate(post.publishedAt)}</time>
              </span>
              {updated && (
                <span className="flex items-center gap-1.5">
                  <RefreshCw className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
                  Updated <time dateTime={isoDate(post.updatedAt)}>{formatPostDate(post.updatedAt)}</time>
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#e40a2d]" />
                {post.readingTime}
              </span>
            </div>
          </div>

        {/* Cover Image (when the post has one) */}
        {post.coverImage && (
            <div className="rounded-[24px] overflow-hidden border border-white/12 bg-[#141414] shadow-2xl">
              <div className="relative aspect-[16/9] w-full">
                <Image
                  src={post.coverImage}
                  unoptimized={!isOptimizableImage(post.coverImage)}
                  alt={post.coverAlt ?? `Cover image for “${post.title}”`}
                  fill
                  preload
                  quality={85}
                  className="object-cover"
                  sizes="(max-width: 896px) 100vw, 828px"
                />
              </div>
            </div>
        )}

        {/* Article Content */}
          <article className="rounded-[20px] bg-[#141414] border border-white/10 p-6 sm:p-10 space-y-5 text-sm sm:text-base text-[#b4b8bb] leading-relaxed">
            <Markdown content={post.content} variant="site" skipFirstH1 />

            <div className="pt-6 border-t border-white/10 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="font-display text-xs uppercase tracking-wider px-3 py-1 rounded-full bg-[#191919] border border-white/10 text-white"
                >
                  #{tag}
                </span>
              ))}
            </div>

            <ShareButtons url={`${siteConfig.url}/news/${post.slug}`} title={post.title} />
          </article>

        <AuthorBox />
        <PostCta />
        <ServiceLinks
          heading="How I can help"
          routes={["/web-developer-cebu", "/hire-filipino-web-developer", "/services/nextjs-development", "/services/saas-mvp-development"]}
        />

        {/* Related Articles */}
        {relatedPosts.length > 0 && (
          <div className="pt-8 border-t border-white/10 space-y-6">
            <h2 className="font-display text-2xl font-bold uppercase text-white">
              Related Articles
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {relatedPosts.map((rel) => (
                <Link
                  key={rel.id}
                  href={`/news/${rel.slug}`}
                  className="mystory-card p-6 space-y-2 group block"
                >
                  <div className="font-display text-[11px] uppercase tracking-widest text-[#f52b47]">
                    {rel.category}
                  </div>
                  <h3 className="font-display text-xl font-bold uppercase text-white group-hover:text-[#e40a2d] transition-colors flex items-start justify-between gap-2">
                    <span>{rel.title}</span>
                    <ArrowUpRight className="w-4 h-4 text-[#e40a2d] shrink-0 mt-1" />
                  </h3>
                  <p className="text-xs text-[#878c8f] line-clamp-2">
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
