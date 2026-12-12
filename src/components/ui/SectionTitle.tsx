import React from "react";

interface SectionTitleProps {
  eyebrow: string;
  title: string;
  align?: "left" | "center";
  description?: string;
  className?: string;
}

export function SectionTitle({
  eyebrow,
  title,
  align = "left",
  description,
  className = "",
}: SectionTitleProps) {
  if (align === "center") {
    return (
      <div className={`text-center max-w-3xl mx-auto ${className}`}>
        <div className="inline-flex items-center justify-center gap-2.5 mb-3">
          <span className="flex items-center gap-1">
            <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
            <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
            <span className="w-8 h-[2px] bg-[#e40a2d]" />
          </span>
          <span className="font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-[#f52b47]">
            {eyebrow}
          </span>
          <span className="flex items-center gap-1">
            <span className="w-8 h-[2px] bg-[#e40a2d]" />
            <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
            <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
          </span>
        </div>

        <h2 className="font-display text-3xl sm:text-4xl lg:text-[48px] font-bold uppercase tracking-tight text-white leading-[1.12]">
          {title}
        </h2>

        {description && (
          <p className="mt-4 text-sm sm:text-base text-[#878c8f] max-w-2xl mx-auto leading-relaxed">
            {description}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="inline-flex items-center gap-2.5 mb-3">
        <span className="font-display text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-[#f52b47]">
          {eyebrow}
        </span>
        <span className="flex items-center gap-1">
          <span className="w-10 h-[2px] bg-[#e40a2d]" />
          <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
          <span className="w-1 h-1 rounded-full bg-[#e40a2d]" />
        </span>
      </div>

      <h2 className="font-display text-3xl sm:text-4xl lg:text-[48px] font-bold uppercase tracking-tight text-white leading-[1.12]">
        {title}
      </h2>

      {description && (
        <p className="mt-4 text-sm sm:text-base text-[#878c8f] max-w-xl leading-relaxed border-l-2 border-[#e40a2d] pl-4">
          {description}
        </p>
      )}
    </div>
  );
}
