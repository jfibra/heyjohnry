import Link from "next/link";
import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";

export const metadata: Metadata = {
  title: "Page not found | HeyJohnry",
  robots: { index: false, follow: true },
};

const FOOTER_LINKS = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/projects", label: "Projects" },
  { href: "/tools", label: "Free tools" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
];

/**
 * The 404 page. Next.js sends the root not-found tree in every page's React
 * payload, so it gets a short footer instead of the full site footer (which
 * would otherwise be serialized twice on every page).
 */
export default function NotFound() {
  return (
    <>
      <Navbar />
      <main className="flex-1 relative z-10 flex items-center justify-center px-4 py-40">
        <div className="max-w-xl text-center">
          <p className="font-display text-sm uppercase tracking-[0.3em] text-[#e40a2d]">Error 404</p>
          <h1 className="mt-4 font-display text-4xl sm:text-5xl uppercase text-white">
            This page wandered off
          </h1>
          <p className="mt-5 text-[#b4b8bb]">
            The link may be outdated or the page may have moved. Try one of these instead.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3 font-display text-xs uppercase tracking-widest">
            <Link href="/" className="rounded-full bg-[#e40a2d] px-6 py-3 text-white hover:bg-[#c50826] transition-colors">
              Back home
            </Link>
            <Link href="/projects" className="rounded-full border border-white/15 px-6 py-3 text-white hover:border-[#e40a2d] transition-colors">
              Projects
            </Link>
            <Link href="/tools" className="rounded-full border border-white/15 px-6 py-3 text-white hover:border-[#e40a2d] transition-colors">
              Free tools
            </Link>
          </div>
        </div>
      </main>
      <footer className="relative z-10 border-t border-white/10 px-4 py-8">
        <nav aria-label="Footer" className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-[#b4b8bb]">
          {FOOTER_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="inline-flex min-h-6 items-center hover:text-[#e40a2d] transition-colors">
              {link.label}
            </Link>
          ))}
        </nav>
        <p className="mt-4 text-center text-xs text-[#878c8f]">© {new Date().getFullYear()} HeyJohnry · Johnry Fibra</p>
      </footer>
    </>
  );
}
