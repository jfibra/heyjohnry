"use client";

import { useLinkStatus } from "next/link";
import { cn } from "@/lib/studio/cn";

/**
 * Small dot that pulses while the parent <Link> is navigating. Always
 * rendered at a fixed size and only its opacity changes, so it never shifts
 * the layout. Must be rendered inside a next/link <Link>.
 */
export function LinkPending({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      data-pending={pending ? "true" : "false"}
      className={cn("studio-link-pending inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-studio", className)}
    />
  );
}
