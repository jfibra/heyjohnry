import React from "react";
import Link from "next/link";

const LINK = /\[([^\]]+)\]\((\/[^)\s]*)\)/g;

/**
 * Plain text with [anchor](/path) links to pages on this site. Only
 * root-relative paths become links; everything else stays text.
 */
export function InlineLinks({ text, linkClassName }: { text: string; linkClassName?: string }) {
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    out.push(
      <Link
        key={at}
        href={match[2]}
        className={linkClassName ?? "text-white underline decoration-[#e40a2d]/60 underline-offset-4 hover:text-[#ff4d6a]"}
      >
        {match[1]}
      </Link>
    );
    last = at + match[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}

/** The text with [anchor](/path) markup removed, e.g. for word counts and llms.txt. */
export function stripInlineLinks(text: string): string {
  return text.replace(LINK, "$1");
}
