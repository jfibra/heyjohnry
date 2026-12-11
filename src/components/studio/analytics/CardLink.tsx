import Link from "next/link";
import { StudioIcon } from "@/components/studio/icons";

/** Compact "see more" link for card headers. */
export function CardLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900">
      {children}
      <StudioIcon name="ArrowRight" className="h-3 w-3" />
    </Link>
  );
}
