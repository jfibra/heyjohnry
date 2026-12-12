"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageBannerProps {
  title: string;
  subtitle?: string;
  breadcrumbs: BreadcrumbItem[];
  /** Backdrop photo; pass null for the plain brand background (noise + red glow). */
  backgroundImage?: string | null;
  /** Use "div" when the page renders its own <h1> (e.g. a blog article title). */
  titleAs?: "h1" | "div";
}

export function PageBanner({
  title,
  subtitle,
  breadcrumbs,
  backgroundImage = "/864869683_1105405352340465_1137373300181445207_n.jpg",
  titleAs = "h1",
}: PageBannerProps) {
  const Title = titleAs === "div" ? motion.div : motion.h1;
  return (
    <section className="relative overflow-hidden bg-[#0d0d0d] border-b border-white/10 pt-16 pb-16 sm:pt-24 sm:pb-24">
      {/* Subtle Editorial Photo Backdrop */}
      {backgroundImage && (
        <div className="absolute inset-0 pointer-events-none select-none">
          <Image
            src={backgroundImage}
            alt=""
            aria-hidden="true"
            fill
            preload
            // Decorative backdrop at 22% opacity under a dark gradient (about
            // 4% visible): a half-width, lighter file looks identical and keeps
            // it from delaying the first paint.
            quality={50}
            className="object-cover object-center opacity-22 grayscale-[30%]"
            sizes="50vw"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#0d0d0d]/85 via-[#0d0d0d]/75 to-[#0d0d0d]" />
        </div>
      )}

      {/* Noise & Crimson top-right radial glow */}
      <div className="absolute inset-0 mystory-noise pointer-events-none" />
      <div className="absolute inset-0 crimson-glow-tr pointer-events-none" />
      <div
        className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full pointer-events-none"
        style={{
          background:
            "radial-gradient(circle, rgba(228,10,45,0.16) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <Title
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold uppercase tracking-tight text-white leading-tight drop-shadow-[0_4px_20px_rgba(0,0,0,0.6)]"
        >
          {title}
        </Title>

        {subtitle && (
          <motion.p
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="mt-4 text-sm sm:text-base text-[#b4b8bb] max-w-2xl mx-auto"
          >
            {subtitle}
          </motion.p>
        )}

        <motion.nav
          aria-label="Breadcrumb"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.14, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 px-5 py-2 rounded-full bg-[#0d0d0d]/75 border border-white/10 backdrop-blur-md text-sm font-medium"
        >
          {breadcrumbs.map((crumb, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <React.Fragment key={crumb.label}>
                {idx > 0 && (
                  <span className="text-[#e40a2d] font-bold select-none">|</span>
                )}
                {crumb.href && !isLast ? (
                  <Link
                    href={crumb.href}
                    className="text-white hover:text-[#e40a2d] transition-colors"
                  >
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="text-[#e40a2d] font-semibold">
                    {crumb.label}
                  </span>
                )}
              </React.Fragment>
            );
          })}
        </motion.nav>
      </div>
    </section>
  );
}
