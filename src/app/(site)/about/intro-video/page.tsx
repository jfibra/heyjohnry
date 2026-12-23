import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Clock, Captions, MapPin } from "lucide-react";
import { PageBanner } from "@/components/ui/PageBanner";
import { IntroVideo } from "@/components/video/IntroVideo";
import { BookCallButton } from "@/components/conversion/BookCallButton";
import { introVideo, videoDurationLabel } from "@/data/introVideo";
import { siteConfig } from "@/data/siteConfig";
import { buildNextMetadata, PERSON_ID } from "@/lib/mydailykit";

const ROUTE = "/about/intro-video";

export async function generateMetadata(): Promise<Metadata> {
  return buildNextMetadata(ROUTE, {
    fallback: {
      title: "Intro Video: Meet Johnry Fibra | HeyJohnry",
      description:
        "Watch a 97-second captioned introduction from Johnry Fibra, a full-stack web developer in Cebu building Next.js, React, Laravel, PHP and Supabase apps.",
    },
  });
}

function watchPageVideoJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": `${siteConfig.url}${ROUTE}#video`,
    name: introVideo.title,
    description: introVideo.description,
    thumbnailUrl: [`${siteConfig.url}${introVideo.poster}`],
    contentUrl: `${siteConfig.url}${introVideo.src}`,
    url: `${siteConfig.url}${ROUTE}`,
    uploadDate: introVideo.uploadDate,
    duration: introVideo.isoDuration,
    inLanguage: "en",
    creator: { "@id": PERSON_ID },
  };
}

export default function IntroVideoWatchPage() {
  const duration = videoDurationLabel();
  const schema = watchPageVideoJsonLd();

  return (
    <div className="bg-[#0d0d0d] min-h-screen overflow-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replace(/</g, "\\u003c"),
        }}
      />

      <PageBanner
        title={introVideo.title}
        subtitle={introVideo.description}
        backgroundImage={null}
        breadcrumbs={[
          { label: "Home", href: "/" },
          { label: "About", href: "/about" },
          { label: "Intro Video" },
        ]}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 space-y-10">
        <IntroVideo placement="watch-page" />

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-display uppercase tracking-wider text-[#b4b8bb]">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141414] border border-white/10 px-3.5 py-1.5">
            <Clock className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
            {duration}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141414] border border-white/10 px-3.5 py-1.5">
            <Captions className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
            English captions included
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141414] border border-white/10 px-3.5 py-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
            {siteConfig.location}
          </span>
        </div>

        <section className="rounded-[20px] bg-[#141414] border border-white/10 p-6 sm:p-8 space-y-4">
          <h2 className="font-display text-2xl font-bold uppercase text-white">
            What this introduction covers
          </h2>
          <p className="text-sm sm:text-base text-[#b4b8bb] leading-relaxed">
            In this {duration} introduction, Johnry Fibra walks through the
            internal tools, SaaS products and custom business applications he
            builds from Cebu, Philippines, and the production stack behind them:
            React, Next.js, TypeScript, Laravel, PHP and Supabase.
          </p>
          <div className="pt-4 flex flex-wrap items-center gap-4 border-t border-white/10">
            <BookCallButton placement="watch-page" />
            <Link
              href="/about"
              className="inline-flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-white hover:text-[#e40a2d] transition-colors"
            >
              <span>Read full background</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
            </Link>
            <Link
              href="/projects"
              className="inline-flex items-center gap-1.5 font-display text-xs uppercase tracking-wider text-white hover:text-[#e40a2d] transition-colors"
            >
              <span>Browse case studies</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
