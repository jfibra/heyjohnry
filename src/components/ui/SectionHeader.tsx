import React from "react";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";

export interface SectionHeaderProps {
  badgeText?: string;
  badgeVariant?: "default" | "blue" | "purple" | "emerald" | "amber";
  title: string;
  titleGradient?: string;
  description?: string;
  align?: "left" | "center";
  className?: string;
}

export function SectionHeader({
  badgeText,
  badgeVariant = "blue",
  title,
  titleGradient,
  description,
  align = "center",
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col mb-12 sm:mb-16",
        align === "center" ? "items-center text-center max-w-3xl mx-auto" : "items-start text-left max-w-2xl",
        className
      )}
    >
      {badgeText && (
        <div className="mb-3">
          <Badge variant={badgeVariant} dot size="md">
            {badgeText}
          </Badge>
        </div>
      )}
      <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 mb-4">
        {title}{" "}
        {titleGradient && (
          <span className="text-blue-600">{titleGradient}</span>
        )}
      </h2>
      {description && (
        <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
          {description}
        </p>
      )}
    </div>
  );
}
