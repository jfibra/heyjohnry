import React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "blue" | "purple" | "emerald" | "amber" | "outline";
  size?: "sm" | "md";
  dot?: boolean;
  children: React.ReactNode;
}

export function Badge({
  variant = "default",
  size = "sm",
  dot = false,
  children,
  className,
  ...props
}: BadgeProps) {
  const baseStyles =
    "inline-flex items-center font-medium rounded-full transition-colors";

  const variants = {
    default:
      "bg-slate-100 text-slate-700 border border-slate-200",
    blue:
      "bg-blue-50 text-blue-700 border border-blue-200",
    purple:
      "bg-purple-50 text-purple-700 border border-purple-200",
    emerald:
      "bg-emerald-50 text-emerald-700 border border-emerald-200",
    amber:
      "bg-amber-50 text-amber-800 border border-amber-200",
    outline:
      "bg-white text-slate-700 border border-slate-200",
  };

  const dotColors = {
    default: "bg-slate-400",
    blue: "bg-blue-500",
    purple: "bg-purple-500",
    emerald: "bg-emerald-500",
    amber: "bg-amber-500",
    outline: "bg-slate-400",
  };

  const sizes = {
    sm: "text-xs px-2.5 py-0.5 gap-1.5",
    md: "text-sm px-3.5 py-1 gap-2",
  };

  return (
    <span
      className={cn(baseStyles, variants[variant], sizes[size], className)}
      {...props}
    >
      {dot && (
        <span
          className={cn("w-1.5 h-1.5 rounded-full shrink-0", dotColors[variant])}
        />
      )}
      {children}
    </span>
  );
}
