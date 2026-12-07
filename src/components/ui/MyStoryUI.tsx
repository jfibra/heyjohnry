"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "./MotionPrimitives";

interface SplitPillButtonProps {
  label: string;
  href?: string;
  external?: boolean;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "outline";
  className?: string;
}

export function SplitPillButton({
  label,
  href,
  external = false,
  onClick,
  type = "button",
  disabled = false,
  size = "md",
  variant = "primary",
  className = "",
}: SplitPillButtonProps) {
  const pillSize =
    size === "sm"
      ? "px-5 py-2.5 text-xs tracking-[0.12em]"
      : size === "lg"
        ? "px-8 py-3.5 text-sm tracking-[0.14em]"
        : "px-6 py-3 text-[13px] tracking-[0.12em]";

  const circleSize =
    size === "sm"
      ? "w-9 h-9"
      : size === "lg"
        ? "w-12 h-12"
        : "w-11 h-11";

  const pillColors =
    variant === "primary"
      ? "bg-[#e40a2d] text-white group-hover:bg-white group-hover:text-[#0d0d0d]"
      : "bg-transparent border border-white/25 text-white group-hover:bg-[#e40a2d] group-hover:border-[#e40a2d]";

  const circleColors =
    variant === "primary"
      ? "bg-[#e40a2d] text-white group-hover:bg-white group-hover:text-[#0d0d0d]"
      : "bg-[#191919] border border-white/25 text-white group-hover:bg-[#e40a2d] group-hover:border-[#e40a2d]";

  const inner = (
    <>
      <span
        className={`inline-flex items-center justify-center rounded-full font-display font-bold uppercase transition-all duration-300 ${pillSize} ${pillColors}`}
      >
        {label}
      </span>
      <span
        className={`inline-flex items-center justify-center rounded-full shrink-0 transition-all duration-300 overflow-hidden relative ${circleSize} ${circleColors}`}
      >
        <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </>
  );

  const wrapperClass = `group inline-flex items-center gap-1 cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed ${className}`;

  if (href) {
    if (external) {
      return (
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className={wrapperClass}
        >
          {inner}
        </a>
      );
    }
    return (
      <Link href={href} className={wrapperClass}>
        {inner}
      </Link>
    );
  }

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={wrapperClass}
    >
      {inner}
    </button>
  );
}

interface SectionHeadingProps {
  eyebrow: string;
  title: string;
  align?: "left" | "center";
  description?: string;
  rightSlot?: React.ReactNode;
  className?: string;
}

export function SectionHeading({
  eyebrow,
  title,
  align = "left",
  description,
  rightSlot,
  className = "",
}: SectionHeadingProps) {
  if (align === "center") {
    return (
      <Reveal className={`text-center max-w-3xl mx-auto mb-14 ${className}`}>
        <div className="inline-flex items-center justify-center gap-3 mb-3">
          <span className="flex items-center gap-1">
            <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
            <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
            <span className="w-10 h-[2px] bg-[#e40a2d]" />
          </span>
          <span className="font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-[#e40a2d]">
            {eyebrow}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-10 h-[2px] bg-[#e40a2d]" />
            <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
            <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
          </span>
        </div>
        <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase text-white tracking-tight leading-[1.12]">
          {title}
        </h2>
        {description && (
          <p className="mt-4 text-sm sm:text-base text-[#878c8f] max-w-2xl mx-auto leading-relaxed">
            {description}
          </p>
        )}
      </Reveal>
    );
  }

  return (
    <Reveal
      className={`flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14 ${className}`}
    >
      <div className="max-w-2xl">
        <div className="inline-flex items-center gap-3 mb-3">
          <span className="font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.22em] text-[#e40a2d]">
            {eyebrow}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-10 h-[2px] bg-[#e40a2d]" />
            <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
            <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
          </span>
        </div>
        <h2 className="font-display text-3xl sm:text-5xl font-bold uppercase text-white tracking-tight leading-[1.12]">
          {title}
        </h2>
      </div>

      {rightSlot ? (
        <div className="shrink-0">{rightSlot}</div>
      ) : description ? (
        <p className="max-w-md text-sm text-[#878c8f] leading-relaxed pl-4 border-l-2 border-[#e40a2d]">
          {description}
        </p>
      ) : null}
    </Reveal>
  );
}

interface PageBannerProps {
  title: string;
  breadcrumb: { label: string; href?: string }[];
  subtitle?: string;
}

export function PageBanner({ title, breadcrumb, subtitle }: PageBannerProps) {
  return (
    <section className="relative overflow-hidden bg-[#0d0d0d] mystory-noise border-b border-white/[0.08] py-16 sm:py-24">
      <div className="mystory-glow-tr" />
      <div className="mystory-glow-tl opacity-60" />

      {/* Decorative subtle concentric rings */}
      <div className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 w-[540px] h-[540px] rounded-full border border-white/[0.03]" />
      <div className="pointer-events-none absolute -bottom-36 left-1/2 -translate-x-1/2 w-[760px] h-[760px] rounded-full border border-white/[0.02]" />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
        <Reveal direction="up">
          <h1 className="font-display text-4xl sm:text-6xl font-bold uppercase tracking-tight text-white leading-none">
            {title}
          </h1>

          {subtitle && (
            <p className="mt-4 max-w-2xl mx-auto text-sm sm:text-base text-[#878c8f] leading-relaxed">
              {subtitle}
            </p>
          )}

          <nav
            aria-label="Breadcrumb"
            className="mt-6 inline-flex flex-wrap items-center justify-center gap-3 text-sm font-medium"
          >
            <Link
              href="/"
              className="text-white hover:text-[#e40a2d] transition-colors"
            >
              Home
            </Link>
            {breadcrumb.map((item, idx) => (
              <React.Fragment key={item.label}>
                <span className="w-[2px] h-3.5 bg-[#e40a2d]" />
                {item.href && idx < breadcrumb.length - 1 ? (
                  <Link
                    href={item.href}
                    className="text-white hover:text-[#e40a2d] transition-colors"
                  >
                    {item.label}
                  </Link>
                ) : (
                  <span className="text-[#e40a2d] font-semibold">
                    {item.label}
                  </span>
                )}
              </React.Fragment>
            ))}
          </nav>
        </Reveal>
      </div>
    </section>
  );
}

const DEFAULT_MARQUEE_ITEMS = [
  "FULL-STACK ENGINEERING",
  "NEXT.JS PLATFORMS",
  "SAAS ARCHITECTURE",
  "UI / UX DESIGN",
  "FREE WEB TOOLS",
  "API SYSTEMS",
  "CLOUD & PERFORMANCE",
];

export function MarqueeTicker({
  items = DEFAULT_MARQUEE_ITEMS,
}: {
  items?: string[];
}) {
  const repeated = [...items, ...items, ...items, ...items];

  return (
    <div className="relative w-full overflow-hidden bg-[#e40a2d] py-4 sm:py-5 border-y border-white/10 select-none">
      <div className="animate-marquee flex items-center gap-8 sm:gap-12">
        {repeated.map((text, idx) => (
          <div key={idx} className="flex items-center gap-8 sm:gap-12 shrink-0">
            <span className="font-display text-lg sm:text-2xl font-bold uppercase tracking-[0.08em] text-white">
              {text}
            </span>
            <svg
              className="w-5 h-5 sm:w-6 sm:h-6 text-white/90 animate-rotateme shrink-0"
              viewBox="0 0 24 24"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 0L14.5 9.5L24 12L14.5 14.5L12 24L9.5 14.5L0 12L9.5 9.5L12 0Z" />
            </svg>
          </div>
        ))}
      </div>
    </div>
  );
}
