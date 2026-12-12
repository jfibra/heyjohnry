import "server-only";
import { after } from "next/server";
import { submitToIndexNow } from "@/lib/indexnow";

/**
 * Pages each kind of Studio content appears on. Studio actions call these
 * right after updateTag() expires the cache, so a search engine that crawls
 * straight away gets the fresh page.
 */
export const indexNowPaths = {
  /** A blog post: its page (and its old URL after a slug change), the blog index and the homepage's latest posts. */
  post: (slug: string, previousSlug?: string | null) => [
    `/news/${slug}`,
    previousSlug && previousSlug !== slug ? `/news/${previousSlug}` : null,
    "/news",
    "/",
  ],
  /** A portfolio project: its case study, the portfolio and the homepage carousel. */
  project: (slug: string, previousSlug?: string | null) => [
    `/projects/${slug}`,
    previousSlug && previousSlug !== slug ? `/projects/${previousSlug}` : null,
    "/projects",
    "/",
  ],
  /** The tools directory (the tool pages themselves are code, not Studio content). */
  tools: () => ["/tools", "/"],
  services: () => ["/services"],
  faqs: () => ["/"],
  testimonials: () => ["/", "/contact", "/projects"],
  experiences: () => ["/", "/about"],
  homepage: () => ["/"],
  about: () => ["/about"],
  /** Name, role, socials and business details appear in the hero, about and contact pages. */
  profile: () => ["/", "/about", "/contact"],
};

/**
 * Submits the given site paths to IndexNow after the response is sent, so a
 * Studio save never waits on (or fails because of) the search engines. Only
 * the production deployment actually submits; elsewhere it just logs.
 */
export function notifyIndexNow(paths: readonly (string | null | undefined | false)[]): void {
  const list = paths.filter((p): p is string => typeof p === "string" && p.length > 0);
  if (list.length === 0) return;
  try {
    after(() => submitToIndexNow(list).then(() => undefined));
  } catch {
    // Outside a request (scripts, tests): submit directly, still never throwing.
    void submitToIndexNow(list);
  }
}
