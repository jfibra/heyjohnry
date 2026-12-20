import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, CalendarClock, FileText, Send, Wrench } from "lucide-react";
import { SOCIAL_LINKS } from "@/config/social";
import { CONTACT } from "@/lib/contact";
import { WhatsAppLink } from "@/components/contact/WhatsAppLink";
import { siteConfig } from "@/data/siteConfig";
import { BOOK_CALL_LABEL, bookingUrl } from "@/lib/booking";
import { getPublishedPosts } from "@/lib/content/public";
import { SocialIcon } from "@/components/social/SocialIcons";

/**
 * Bio-link page for Instagram / TikTok profiles: big tappable buttons for the
 * main actions, then every social profile. Every button sends an analytics
 * event (data-track): conversions keep their usual names (hire_me_click,
 * book_call, whatsapp_click, email_click, social_click); the rest are links_click. Not indexed (it duplicates the
 * site's navigation), but links are followed.
 */
export const metadata: Metadata = {
  title: "Johnry Fibra · Links | HeyJohnry",
  description: "Start a project, read the latest article, try the free tools or follow HeyJohnry everywhere.",
  robots: { index: false, follow: true },
  openGraph: {
    title: "Johnry Fibra · Links",
    description: "Start a project, read the latest article, try the free tools or follow HeyJohnry everywhere.",
    siteName: siteConfig.name,
    url: "/links",
    images: [{ url: siteConfig.ogImage }],
  },
};

const buttonBase =
  "group w-full min-h-14 px-5 py-3.5 rounded-full flex items-center gap-3 font-display text-sm font-semibold uppercase tracking-[0.12em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e40a2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0d]";
const primary = `${buttonBase} bg-[#e40a2d] text-white hover:bg-white hover:text-[#0d0d0d]`;
const secondary = `${buttonBase} bg-[#141414] border border-white/12 text-white hover:border-[#e40a2d]`;

export default async function LinksPage() {
  const [latest] = await getPublishedPosts();
  const booking = bookingUrl();

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#0d0d0d]">
      <div className="mystory-glow-tl opacity-60" aria-hidden="true" />
      <div className="relative z-10 mx-auto w-full max-w-md px-5 py-12 sm:py-16 flex flex-col items-center text-center">
        <Link href="/" aria-label="HeyJohnry home" className="mb-8 hover:opacity-90 transition-opacity">
          <Image src="/heyjohnry-logo.svg" alt="HeyJohnry" width={184} height={40} className="h-10 w-auto" preload />
        </Link>

        <Image
          src="/images/johnry-fibra-avatar.jpg"
          alt="Johnry Fibra"
          width={96}
          height={96}
          sizes="96px"
          className="h-24 w-24 rounded-full object-cover border-2 border-[#e40a2d]"
        />
        <h1 className="mt-4 font-display text-3xl font-bold uppercase tracking-tight text-white">{siteConfig.author}</h1>
        <p className="mt-2 text-sm text-[#b4b8bb] leading-relaxed">
          Full-stack web developer in {siteConfig.location}. I build fast websites, web apps and custom tools.
        </p>

        <nav aria-label="Main links" className="mt-8 w-full space-y-3 text-left">
          <Link href="/contact" className={primary} data-track="hire_me_click" data-track-category="conversion" data-track-label="links: start a project">
            <Send className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="flex-1">Start a Project</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </Link>

          {booking && (
            <a href={booking} target="_blank" rel="noopener noreferrer" className={secondary} data-track="book_call" data-track-category="conversion" data-track-label="links">
              <CalendarClock className="w-5 h-5 shrink-0 text-[#e40a2d]" aria-hidden="true" />
              <span className="flex-1">{BOOK_CALL_LABEL}</span>
              <ArrowUpRight className="w-4 h-4 shrink-0 text-[#e40a2d]" aria-hidden="true" />
            </a>
          )}

          <WhatsAppLink from="/links" className={secondary} data-track="whatsapp_click" data-track-category="conversion" data-track-label="links: whatsapp">
            <SocialIcon id="whatsapp" className="w-5 h-5 shrink-0 text-[#e40a2d]" />
            <span className="flex-1">WhatsApp Me</span>
            <ArrowUpRight className="w-4 h-4 shrink-0 text-[#e40a2d]" aria-hidden="true" />
          </WhatsAppLink>

          {latest && (
            <Link href={`/news/${latest.slug}`} className={secondary} data-track="links_click" data-track-category="links" data-track-label={`latest article: ${latest.slug}`}>
              <FileText className="w-5 h-5 shrink-0 text-[#e40a2d]" aria-hidden="true" />
              <span className="flex-1 min-w-0">
                <span className="block text-[11px] tracking-[0.18em] text-[#f52b47]">Latest article</span>
                <span className="block normal-case tracking-normal font-sans text-sm text-white line-clamp-2">{latest.title}</span>
              </span>
              <ArrowUpRight className="w-4 h-4 shrink-0 text-[#e40a2d]" aria-hidden="true" />
            </Link>
          )}

          <Link href="/tools" className={secondary} data-track="links_click" data-track-category="links" data-track-label="free tools">
            <Wrench className="w-5 h-5 shrink-0 text-[#e40a2d]" aria-hidden="true" />
            <span className="flex-1">Free Web Tools</span>
            <ArrowUpRight className="w-4 h-4 shrink-0 text-[#e40a2d]" aria-hidden="true" />
          </Link>
        </nav>

        <h2 className="mt-10 mb-4 font-display text-xs font-semibold uppercase tracking-[0.22em] text-[#f52b47]">
          Follow HeyJohnry
        </h2>
        <ul className="w-full grid grid-cols-2 gap-3 text-left">
          {SOCIAL_LINKS.map((profile) => (
            <li key={profile.id}>
              <a
                href={profile.url}
                target="_blank"
                rel="noopener noreferrer me"
                aria-label={`HeyJohnry on ${profile.label} (${profile.handle})`}
                data-track="social_click"
                data-track-category="navigation"
                data-track-label={`links: ${profile.id}`}
                className="group min-h-14 h-full px-4 py-3 rounded-2xl bg-[#141414] border border-white/10 hover:border-[#e40a2d] flex items-center gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e40a2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0d]"
              >
                <SocialIcon id={profile.id} className="w-5 h-5 shrink-0 text-[#b4b8bb] group-hover:text-[#e40a2d] transition-colors" />
                <span className="min-w-0">
                  <span className="block font-display text-sm font-semibold uppercase tracking-wider text-white">{profile.label}</span>
                  <span className="block text-xs text-[#878c8f] truncate">{profile.handle}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>

        <p className="mt-10 text-xs text-[#878c8f]">
          <a href={`mailto:${CONTACT.email}`} className="hover:text-[#e40a2d] transition-colors" data-track="email_click" data-track-category="conversion" data-track-label="links: email">
            {CONTACT.email}
          </a>
          <span aria-hidden="true" className="mx-2 text-white/20">·</span>
          <Link href="/" className="hover:text-[#e40a2d] transition-colors">
            heyjohnry.com
          </Link>
        </p>
      </div>
    </div>
  );
}
