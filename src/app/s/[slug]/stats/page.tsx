import type { Metadata } from "next";
import Link from "next/link";
import { CLICK_RETENTION_DAYS, STATS_DAYS } from "@/config/link-shortener";
import { getShortLinkForStats, getShortLinkStats, type ShortLink } from "@/lib/shortLinks";
import type { LinkStats, Ranked } from "@/lib/shortlinks/clicks";
import { siteConfig } from "@/data/siteConfig";

/**
 * Private stats for one short link: /s/<name>/stats?key=<stats key>. The key
 * is shown once, when the link is created. Never indexed. Server-rendered,
 * no client script: hover tooltips are CSS, and the table under the chart
 * carries every number for keyboards and screen readers.
 */
export const metadata: Metadata = {
  title: "Short link stats | HeyJohnry",
  robots: { index: false, follow: false },
};

// One hue for magnitude (validated against the card, #141414: contrast and
// lightness pass), text in the site's text colors.
const BAR = "bg-[#338ced]";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;

/** A clean axis maximum whose half is a whole number too: 2, 4, 6, 8, 10, 20, 40, 60, 80, 100, 200… */
function niceMax(max: number): number {
  if (max <= 10) return Math.max(2, Math.ceil(max / 2) * 2);
  const power = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 4, 6, 8, 10].map((m) => m * power).find((v) => v >= max)!;
}

function turnedOffReason(link: ShortLink): string {
  if (link.risk_status === "unsafe") return "Google Web Risk flagged where it leads as unsafe, so visitors see a warning instead.";
  if (link.deactivated_reason?.startsWith("reported")) return "Visitors reported it, so it's off until it has been reviewed.";
  return "It no longer redirects.";
}

function StatTile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl bg-[#0d0d0d] border border-white/10 p-4">
      <dt className="text-xs text-[#b4b8bb]">{label}</dt>
      <dd className="font-display text-2xl font-bold mt-1">{value}</dd>
      {note && <dd className="text-xs text-[#b4b8bb] mt-1">{note}</dd>}
    </div>
  );
}

function DailyChart({ perDay, total }: Pick<LinkStats, "perDay" | "total">) {
  const max = Math.max(...perDay.map((d) => d.n));
  const top = niceMax(max);
  const busiest = perDay.reduce((a, b) => (b.n > a.n ? b : a), perDay[0]!);
  const label = `Clicks per day for the last ${perDay.length} days: ${plural(total, "click", "clicks")} in total; busiest day ${shortDay(busiest.day)} with ${plural(busiest.n, "click", "clicks")}.`;
  return (
    <figure className="space-y-2">
      <figcaption className="text-sm font-semibold">Clicks per day</figcaption>
      {total === 0 ? (
        <p className="text-sm text-[#b4b8bb] rounded-xl border border-white/10 bg-[#0d0d0d] p-4">
          No clicks in the last {perDay.length} days yet.
        </p>
      ) : (
        <div className="flex gap-2" role="img" aria-label={label}>
          {/* y-axis: clean ticks, recessive */}
          <div className="flex flex-col justify-between text-right text-[11px] text-[#b4b8bb] h-40 pb-0 -mt-1.5 -mb-1.5" aria-hidden="true">
            <span>{top.toLocaleString("en-US")}</span>
            <span>{(top / 2).toLocaleString("en-US")}</span>
            <span>0</span>
          </div>
          <div className="flex-1 min-w-0" aria-hidden="true">
            <div className="relative h-40 border-b border-white/15">
              {/* hairline gridlines at the top and the middle */}
              <div className="absolute inset-x-0 top-0 border-t border-white/10" />
              <div className="absolute inset-x-0 top-1/2 border-t border-white/10" />
              <div className="absolute inset-0 flex items-end gap-[2px]">
                {perDay.map((d, i) => (
                  <div key={d.day} className="group relative flex-1 h-full flex items-end justify-center">
                    {d.n > 0 && (
                      <div
                        className={`${BAR} w-full max-w-[24px] rounded-t-[4px] group-hover:brightness-125`}
                        style={{ height: `${Math.max(2, (d.n / top) * 100)}%` }}
                      />
                    )}
                    <div
                      className={`pointer-events-none absolute bottom-full mb-1 hidden group-hover:block z-10 whitespace-nowrap rounded-md border border-white/15 bg-[#0d0d0d] px-2 py-1 text-xs text-white shadow-lg ${
                        i < 4 ? "left-0" : i > perDay.length - 5 ? "right-0" : "left-1/2 -translate-x-1/2"
                      }`}
                    >
                      {shortDay(d.day)}: {plural(d.n, "click", "clicks")}
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-between text-[11px] text-[#b4b8bb] mt-1">
              <span>{shortDay(perDay[0]!.day)}</span>
              <span>{shortDay(perDay[Math.floor(perDay.length / 2)]!.day)}</span>
              <span>{shortDay(perDay[perDay.length - 1]!.day)}</span>
            </div>
          </div>
        </div>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer text-[#b4b8bb] hover:text-white">Show the numbers</summary>
        <table className="mt-2 w-full text-left text-xs">
          <thead>
            <tr className="text-[#b4b8bb]">
              <th className="py-1 font-medium">Day (UTC)</th>
              <th className="py-1 font-medium text-right">Clicks</th>
            </tr>
          </thead>
          <tbody>
            {[...perDay].reverse().map((d) => (
              <tr key={d.day} className="border-t border-white/5">
                <td className="py-1">{shortDay(d.day)}</td>
                <td className="py-1 text-right tabular-nums">{d.n.toLocaleString("en-US")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function RankedList({ title, rows }: { title: string; rows: Ranked[] }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-xs text-[#b4b8bb]">No clicks yet.</p>
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.label} className="text-xs">
              <div className="flex justify-between gap-2 mb-1">
                <span className="truncate">{r.label}</span>
                <span className="tabular-nums text-[#b4b8bb]">{r.n.toLocaleString("en-US")}</span>
              </div>
              <div className="h-2 rounded-full bg-white/5" aria-hidden="true">
                <div className={`${BAR} h-2 rounded-full`} style={{ width: `${Math.max(2, (r.n / max) * 100)}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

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
  const stats = link ? await getShortLinkStats(link, STATS_DAYS) : null;
  const site = siteConfig.url.replace(/^https?:\/\//, "");

  return (
    <main className="min-h-screen bg-[#0d0d0d] text-white flex items-center justify-center px-4 py-16">
      <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#141414] p-6 sm:p-8 space-y-8">
        {link && stats ? (
          <>
            <div className="space-y-2">
              <p className="text-xs uppercase tracking-[0.18em] text-[#f52b47] font-semibold">Short link stats</p>
              <h1 className="font-display text-2xl font-bold break-all">
                {site}/s/{link.slug}
              </h1>
              <p className="text-sm font-mono break-all text-[#d5d8da]">
                <span className="sr-only">Goes to </span>→ {link.destination_url}
              </p>
              {link.active === false && (
                <p className="text-sm text-amber-300">This link has been turned off. {turnedOffReason(link)}</p>
              )}
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <StatTile label="Clicks, all time" value={(link.click_count ?? 0).toLocaleString("en-US")} />
              <StatTile label={`Last ${STATS_DAYS} days`} value={stats.total.toLocaleString("en-US")} />
              <StatTile
                label="From QR codes"
                value={stats.qr.toLocaleString("en-US")}
                note={stats.total ? `${Math.round((stats.qr / stats.total) * 100)}% of ${STATS_DAYS}-day clicks` : undefined}
              />
              <StatTile label="Created" value={formatDate(link.created_at)} />
            </dl>

            <DailyChart perDay={stats.perDay} total={stats.total} />

            <div className="grid gap-6 sm:grid-cols-3">
              <RankedList title="Top countries" rows={stats.countries} />
              <RankedList title="Devices" rows={stats.devices} />
              <RankedList title="Referring sites" rows={stats.referrers} />
            </div>

            <div className="space-y-1 text-xs text-[#b4b8bb]">
              <p>
                Figures cover the last {STATS_DAYS} days, by day in UTC. QR scans count when the code was made with this
                link&apos;s “Make QR” button. Bots and link previews aren&apos;t counted.
              </p>
              <p>
                Click details are kept for {CLICK_RETENTION_DAYS} days; the all-time total stays with the link. No IP
                addresses or browser details are stored. Keep this page&apos;s address private: anyone with it can see
                these stats.
              </p>
            </div>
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
