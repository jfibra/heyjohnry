import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { specializedServices } from "@/data/specializedServices";

/**
 * Cards linking to the service landing pages (all four, or the `routes`
 * given, in that order). Server-rendered with no client JavaScript, so the
 * links are in the HTML of every page that uses it.
 */
export function ServiceLinks({
  heading,
  text,
  routes,
  className = "",
}: {
  heading: string;
  text?: string;
  routes?: readonly string[];
  className?: string;
}) {
  const items = routes
    ? routes.flatMap((route) => specializedServices.filter((s) => s.route === route))
    : specializedServices;
  if (items.length === 0) return null;
  return (
    <section className={`space-y-6 ${className}`}>
      <div className="space-y-2">
        <h2 className="font-display text-2xl font-bold uppercase text-white">{heading}</h2>
        {text && <p className="text-sm sm:text-base text-[#b4b8bb] leading-relaxed max-w-2xl">{text}</p>}
      </div>
      <ul className={`grid grid-cols-1 sm:grid-cols-2 gap-5 ${items.length > 2 ? "lg:grid-cols-4" : ""}`}>
        {items.map((s) => (
          <li key={s.route}>
            <Link
              href={s.route}
              className="mystory-card group p-6 h-full flex flex-col gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e40a2d]"
            >
              <span className="flex items-start justify-between gap-2 font-display text-lg font-bold uppercase text-white group-hover:text-[#e40a2d] transition-colors">
                <span>{s.label}</span>
                <ArrowUpRight className="w-4 h-4 text-[#e40a2d] shrink-0 mt-1" aria-hidden="true" />
              </span>
              <span className="text-sm text-[#b4b8bb] leading-relaxed">{s.blurb}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
