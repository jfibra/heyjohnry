import React from "react";
import Link from "next/link";
import Image from "next/image";
import { DEFAULT_POST_COVER, getPublishedPosts } from "@/lib/content/public";
import { formatPostDate, isoDate, wasUpdated } from "@/lib/content/dates";
import { isGeneratedCover } from "@/lib/content/covers";
import { SectionTitle } from "@/components/mystory/MyStoryUI";
import { PageBanner } from "@/components/ui/PageBanner";
import {
  Reveal,
  StaggerGroup,
  StaggerItem,
} from "@/components/mystory/MotionPrimitives";
import { Calendar, Clock, ArrowUpRight, User } from "lucide-react";

import { buildNextMetadata } from "@/lib/mydailykit";
import { PageJsonLd } from "@/components/seo/PageJsonLd";
import { isOptimizableImage } from "../projects/image-src";

export async function generateMetadata() {
  return buildNextMetadata("/news", {
    fallback: {
      title: "Insights & Technical Articles | HeyJohnry",
      description:
        "In-depth articles, case studies, and tutorials on full-stack web engineering, Next.js performance, and software architecture by Johnry Fibra.",
    },
  });
}

/**
 * Blog index. Posts come from HeyJohnry Studio → Blog (published and due,
 * cached with the `content:posts` tag, revalidated every 5 minutes so
 * scheduled posts appear on time); src/data/news.ts is the fallback when
 * the database is unavailable.
 */
export default async function NewsPage() {
  const posts = await getPublishedPosts();
  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <PageJsonLd path="/news" />
      <PageBanner
        title="BLOG & INSIGHTS"
        subtitle="Perspectives on modern web architecture, Next.js performance, AI workflows, and production software engineering."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Blog" }]}
        backgroundImage="/43538253_2209919549292572_6957302018234908672_n.jpg"
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-12">
        <Reveal>
          <SectionTitle
            eyebrow="ARTICLES"
            title="CHECK OUT MY ARTICLES"
            align="center"
          />
        </Reveal>

        <StaggerGroup className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
          {posts.map((post) => {
            const cover = post.coverImage || DEFAULT_POST_COVER;
            return (
              <StaggerItem key={post.id}>
                <article className="mystory-card overflow-hidden h-full flex flex-col justify-between group">
                  <div>
                    <Link
                      href={`/news/${post.slug}`}
                      className="block relative aspect-[16/9] w-full overflow-hidden bg-[#191919] border-b border-white/8"
                      aria-label={`Read “${post.title}”`}
                    >
                      <Image
                        src={cover}
                        unoptimized={!isOptimizableImage(cover)}
                        alt={post.coverAlt ?? `Cover image for “${post.title}”`}
                        fill
                        className="object-cover group-hover:scale-105 transition-transform duration-500"
                        sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, (max-width: 1279px) 33vw, 390px"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0d]/85 via-transparent to-transparent" />
                      {/* Generated covers already show the category. */}
                      {!isGeneratedCover(cover) && (
                        <span className="absolute top-3 left-3 font-display text-[11px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#e40a2d] text-white">
                          {post.category}
                        </span>
                      )}
                    </Link>

                    <div className="p-6 sm:p-7">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#878c8f] mb-3 pb-3 border-b border-white/8">
                        <span className="font-display uppercase tracking-wider text-[#f52b47]">{post.category}</span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
                          <time dateTime={isoDate(post.publishedAtIso ?? post.publishedAt)}>{formatPostDate(post.publishedAt)}</time>
                        </span>
                        {wasUpdated(post.publishedAt, post.updatedAt) && (
                          <span>
                            Updated <time dateTime={isoDate(post.updatedAt)}>{formatPostDate(post.updatedAt)}</time>
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#e40a2d]" />
                          {post.readingTime}
                        </span>
                      </div>

                      <h2 className="font-display text-2xl font-bold uppercase text-white mb-3 group-hover:text-[#e40a2d] transition-colors leading-snug">
                        <Link href={`/news/${post.slug}`}>{post.title}</Link>
                      </h2>

                      <p className="text-sm text-[#878c8f] leading-relaxed mb-5">
                        {post.excerpt}
                      </p>

                      <div className="flex flex-wrap gap-1.5">
                        {post.tags.map((tag) => (
                          <span
                            key={tag}
                            className="font-display text-[10px] uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#191919] border border-white/10 text-[#b4b8bb]"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-6 sm:px-7 py-4 border-t border-white/8 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-[#b4b8bb]">
                      <User className="w-3.5 h-3.5 text-[#e40a2d]" />
                      <span>{post.author}</span>
                    </div>

                    <Link
                      href={`/news/${post.slug}`}
                      className="font-display uppercase tracking-wider text-white group-hover:text-[#e40a2d] flex items-center gap-1 transition-colors"
                    >
                      <span>
                        Read More<span className="sr-only">: {post.title}</span>
                      </span>
                      <ArrowUpRight className="w-4 h-4 text-[#e40a2d]" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              </StaggerItem>
            );
          })}
        </StaggerGroup>
      </div>
    </div>
  );
}
