/**
 * next/image only optimizes site paths and Supabase Storage public objects
 * (see next.config.ts). CMS editors can also paste any https image URL, so
 * other hosts are rendered with `unoptimized` instead of breaking the page.
 * Uses only NEXT_PUBLIC_* config so server and client agree (no hydration
 * mismatch).
 */
const STORAGE_HOST = (() => {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    return url ? new URL(url).hostname : null;
  } catch {
    return null;
  }
})();

export function isOptimizableImage(src: string): boolean {
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try {
    const url = new URL(src);
    return url.protocol === "https:" && !!STORAGE_HOST && url.hostname === STORAGE_HOST && url.pathname.startsWith("/storage/v1/object/public/");
  } catch {
    return false;
  }
}
