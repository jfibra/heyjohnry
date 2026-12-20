import type { Metadata } from "next";
import Link from "next/link";
import { getShortLinkForStats } from "@/lib/shortLinks";
import { siteConfig } from "@/data/siteConfig";

/**
 * Private stats for one short link: /s/<name>/stats?key=<stats key>. The key
 * is shown once, when the link is created. Never indexed.
 */
export const metadata: Metadata = {
  title: "Short link stats | HeyJohnry",
  robots: { index: false, follow: false },
};

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

export default async function ShortLinkStatsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ key?: string | string[] }>;
}) {
  const { slug } = await params;
  const { key } = await searchParams;
  const link = typeof key === "string" && key ? await getShortLinkForStats(slug, key) : null;
  const site = siteConfig.url.replace(/^https?:\/\//, "");

  return (
    <main className="min-h-screen bg-[#0d0d0d] text-white flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#141414] p-6 sm:p-8 space-y-6">
        {link ? (
          <>
            <div className="space-y-1">
              <p className="text-xs uppercase tracking-[0.18em] text-[#f52b47] font-semibold">Short link stats</p>
              <h1 className="font-display text-2xl font-bold break-all">
                {site}/s/{link.slug}
              </h1>
            </div>
            <dl className="grid grid-cols-2 gap-4">
              <div className="rounded-xl bg-[#0d0d0d] border border-white/10 p-4">
                <dt className="text-xs text-[#b4b8bb]">Total clicks</dt>
                <dd className="font-display text-3xl font-bold">{link.click_count ?? 0}</dd>
              </div>
              <div className="rounded-xl bg-[#0d0d0d] border border-white/10 p-4">
                <dt className="text-xs text-[#b4b8bb]">Created</dt>
                <dd className="text-sm font-semibold pt-2">{formatDate(link.created_at)}</dd>
              </div>
            </dl>
            <div>
              <p className="text-xs text-[#b4b8bb] mb-1">Goes to</p>
              <p className="text-sm font-mono break-all text-[#d5d8da]">{link.destination_url}</p>
            </div>
            {link.active === false && (
              <p className="text-sm text-amber-300">This link has been turned off and no longer redirects.</p>
            )}
            <p className="text-xs text-[#b4b8bb]">Keep this page&apos;s address private: anyone with it can see these stats.</p>
          </>
        ) : (
          <>
            <h1 className="font-display text-2xl font-bold">Stats not found</h1>
            <p className="text-sm text-[#b4b8bb]">
              This stats link is incomplete or doesn&apos;t match a short link. Use the full stats address you were given
              when the link was created.
            </p>
          </>
        )}
        <Link href="/tools/link-shortener" className="inline-block text-sm font-semibold text-[#f52b47] hover:text-white">
          Make another short link
        </Link>
      </div>
    </main>
  );
}
