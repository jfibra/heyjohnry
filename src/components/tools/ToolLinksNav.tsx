import Link from "next/link";

/** A row of links to related tool pages, minus the current one (server component). */
export default function ToolLinksNav({
  label,
  heading,
  pages,
  current,
}: {
  label: string;
  heading: string;
  pages: readonly { href: string; label: string }[];
  current: string;
}) {
  return (
    <nav aria-label={label} className="bg-[#0d0d0d] border-t border-white/5">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <p className="text-xs font-bold uppercase tracking-wide text-[#878c8f] mb-3">{heading}</p>
        <ul className="flex flex-wrap gap-2">
          {pages
            .filter((p) => p.href !== current)
            .map((p) => (
              <li key={p.href}>
                <Link href={p.href} className="inline-flex items-center min-h-11 px-4 rounded-full border border-white/10 text-sm text-[#d2d5d7] hover:text-white hover:border-white/30">
                  {p.label}
                </Link>
              </li>
            ))}
        </ul>
      </div>
    </nav>
  );
}
