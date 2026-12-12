/**
 * Word count and reading time for Markdown content. Hidden comments
 * (TODO-JOHNRY notes) are ignored; code is counted, since readers scan it.
 * Keep wordCount in sync with scripts/blog/build-posts.mjs.
 */
export function wordCount(content: string): number {
  return (content || "")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/[#>*_`|[\]()-]+/g, " ")
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Reading time from word count at ~220 words per minute (minimum 1). */
export function readingMinutes(content: string): number {
  return Math.max(1, Math.round(wordCount(content) / 220));
}
