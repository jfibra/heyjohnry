"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

interface SplitPillButtonProps {
  label: string;
  href?: string;
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  external?: boolean;
  size?: "sm" | "md" | "lg";
  variant?: "crimson" | "outline";
  className?: string;
  /** Click event for the analytics tracker (data-track attributes). */
  track?: { event: string; category?: string; label?: string };
}

export function SplitPillButton({
  label,
  href,
  onClick,
  type = "button",
  disabled = false,
  external = false,
  size = "md",
  variant = "crimson",
  className = "",
  track,
}: SplitPillButtonProps) {
  const trackAttrs = track
    ? { "data-track": track.event, "data-track-category": track.category, "data-track-label": track.label }
    : {};
  const pillSize =
    size === "sm"
      ? "px-5 py-2.5 text-xs"
      : size === "lg"
        ? "px-8 py-4 text-sm"
        : "px-6 py-3 text-xs sm:text-sm";

  const circleSize =
    size === "sm"
      ? "w-9 h-9"
      : size === "lg"
        ? "w-13 h-13"
        : "w-11 h-11";

  const pillColors =
    variant === "crimson"
      ? "bg-[#e40a2d] text-white group-hover:bg-white group-hover:text-[#0d0d0d]"
      : "bg-transparent border border-white/20 text-white group-hover:border-[#e40a2d] group-hover:bg-[#e40a2d]";

  const circleColors =
    variant === "crimson"
      ? "bg-[#e40a2d] text-white group-hover:bg-white group-hover:text-[#e40a2d]"
      : "bg-[#191919] border border-white/20 text-white group-hover:border-[#e40a2d] group-hover:bg-[#e40a2d]";

  const content = (
    <span className={`inline-flex items-center gap-1 group cursor-pointer ${disabled ? "opacity-50 pointer-events-none" : ""} ${className}`}>
      <span
        className={`font-display font-semibold uppercase tracking-[0.08em] rounded-full transition-colors duration-300 ${pillSize} ${pillColors}`}
      >
        {label}
      </span>
      <span
        className={`relative overflow-hidden rounded-full flex items-center justify-center transition-colors duration-300 shrink-0 ${circleSize} ${circleColors}`}
      >
        <ArrowUpRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-5 group-hover:-translate-y-5" />
        <ArrowUpRight className="w-4 h-4 absolute -translate-x-5 translate-y-5 transition-transform duration-300 group-hover:translate-x-0 group-hover:translate-y-0" />
      </span>
    </span>
  );

  if (href) {
    if (external) {
      return (
        <a href={href} target="_blank" rel="noopener noreferrer" className="inline-block" {...trackAttrs}>
          {content}
        </a>
      );
    }
    return (
      <Link href={href} className="inline-block" {...trackAttrs}>
        {content}
      </Link>
    );
  }

  return (
    <button type={type} onClick={onClick} disabled={disabled} className="inline-block bg-transparent border-0 p-0" {...trackAttrs}>
      {content}
    </button>
  );
}
