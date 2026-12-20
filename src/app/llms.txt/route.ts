import { CONTACT } from "@/config/social";
import { requireSeo, seoFor } from "@/data/seoKeywords";
import { siteConfig } from "@/data/siteConfig";
import { specializedServices } from "@/data/specializedServices";
import { compressorSizes } from "@/data/toolGuides";
import { bookingUrl } from "@/lib/booking";
import { getPublishedPosts, getPublishedTools } from "@/lib/content/public";

/**
 * /llms.txt (https://llmstxt.org): a plain Markdown summary of the site for
 * AI assistants and search tools, built from the same keyword map, tool list
 * and published posts as the pages, so it never drifts from them. Drafts and
 * Studio pages are never listed.
 */
export const dynamic = "force-static";
export const revalidate = 3600;

const BASE = siteConfig.url.replace(/\/$/, "");
const url = (path: string) => (path === "/" ? BASE : `${BASE}${path}`);
const line = (name: string, path: string, note?: string) => `- [${name}](${url(path)})${note ? `: ${note}` : ""}`;
const page = (path: string) => {
  const seo = requireSeo(path);
  return line(seo.label, path, seo.description);
};

export async function GET() {
  const [tools, posts] = await Promise.all([getPublishedTools(), getPublishedPosts()]);
  const toolPages = tools.filter((t) => !t.url);
  const booking = bookingUrl();

  const body = [
    `# ${siteConfig.name}`,
    "",
    `> ${siteConfig.name} is the website of ${siteConfig.author}, a full-stack web developer based in Cebu, Philippines. He builds websites, web apps and SaaS MVPs with Next.js, React, TypeScript and PostgreSQL for clients in the Philippines and abroad, and publishes free, privacy-first browser tools.`,
    "",
    `- Contact: ${CONTACT.email}, phone ${CONTACT.phoneDisplay} (calls and SMS), WhatsApp ${CONTACT.whatsappNumber} (${url("/whatsapp")}), or the form at ${url("/contact")}`,
    ...(booking ? [`- Book a free 30-minute call: ${booking}`] : []),
    "- Time zone: Philippine Time (UTC+8). Replies within 2–4 hours on business days.",
    "- Every project gets a written scope and a quote before any work starts.",
    "",
    "## Main pages",
    "",
    ...["/", "/about", "/services", "/projects", "/news", "/contact"].map(page),
    "",
    "## Services",
    "",
    ...specializedServices.map((s) => page(s.route)),
    "",
    "## Free tools",
    "",
    page("/tools"),
    ...toolPages.map((t) => {
      const route = `/tools/${t.slug}`;
      const seo = seoFor(route);
      return line(seo?.label ?? t.name, route, seo?.hubLine ?? t.description);
    }),
    "",
    "## Blog",
    "",
    ...posts.map((p) => line(p.title, `/news/${p.slug}`, p.excerpt)),
    "",
    "## Optional",
    "",
    ...(toolPages.some((t) => t.slug === "image-compressor") ? compressorSizes.map((s) => page(s.guide.route)) : []),
    line("Privacy policy", "/privacy"),
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
