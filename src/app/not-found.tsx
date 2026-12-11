import Link from "next/link";
import type { Metadata } from "next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "Page not found | HeyJohnry",
  robots: { index: false, follow: true },
};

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
      <Footer />
    </>
  );
}
