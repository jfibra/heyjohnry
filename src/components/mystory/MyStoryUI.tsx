"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { SOCIAL_LINKS } from "@/config/social";
import { CONTACT, whatsappHref } from "@/lib/contact";
import { SocialIcon } from "@/components/social/SocialIcons";
import { Mail, Phone, Globe, ArrowUpRight, Wrench } from "lucide-react";
import Link from "next/link";

export { SplitPillButton } from "@/components/ui/SplitPillButton";
export { SectionTitle } from "@/components/ui/SectionTitle";
export { PageBanner } from "@/components/ui/PageBanner";

/**
 * "Follow & Reach Out" grid on /contact: every social profile from
 * src/config/social.ts plus WhatsApp, email, phone, projects and free tools
 * (12 equal cards: 2 columns on mobile, 4 on desktop).
 */
export function FollowUsStrip() {
  const pathname = usePathname();
  type Channel = { name: string; detail: string; href: string; kind: "external" | "direct" | "internal"; icon: React.ReactNode; ariaLabel?: string };
  const channels: Channel[] = [
    ...SOCIAL_LINKS.map((s) => ({
      name: s.label,
      detail: s.handle,
      href: s.url,
      kind: "external" as const,
      icon: <SocialIcon id={s.id} className="w-5 h-5" />,
      ariaLabel: `HeyJohnry on ${s.label} (${s.handle})`,
    })),
    {
      name: "WhatsApp",
      detail: CONTACT.whatsappNumber,
      href: whatsappHref(pathname),
      kind: "external",
      icon: <SocialIcon id="whatsapp" className="w-5 h-5" />,
      ariaLabel: `Message HeyJohnry on WhatsApp (${CONTACT.whatsappNumber})`,
    },
    { name: "Email", detail: CONTACT.email, href: `mailto:${CONTACT.email}`, kind: "direct", icon: <Mail className="w-5 h-5" /> },
    { name: "Phone", detail: CONTACT.phoneDisplay, href: CONTACT.phoneHref, kind: "direct", icon: <Phone className="w-5 h-5" /> },
    { name: "Projects", detail: "Case studies", href: "/projects", kind: "internal", icon: <Globe className="w-5 h-5" /> },
    { name: "Free Tools", detail: "10 web utilities", href: "/tools", kind: "internal", icon: <Wrench className="w-5 h-5" /> },
  ];

  const cardClass =
    "group h-full flex flex-col items-center justify-center gap-2.5 p-4 sm:p-5 rounded-[20px] bg-[#141414] border border-white/10 hover:border-[#e40a2d] hover:bg-[#191919] transition-all duration-300 hover:-translate-y-1 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e40a2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0d]";

  return (
    <section aria-labelledby="follow-heading" className="relative bg-[#0d0d0d] border-t border-white/10 py-14 sm:py-16 overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center gap-2.5 mb-2">
            <span className="w-8 h-[2px] bg-[#e40a2d]" />
            <span className="font-display text-xs font-semibold uppercase tracking-[0.22em] text-[#f52b47]">
              CONNECT WITH ME
            </span>
            <span className="w-8 h-[2px] bg-[#e40a2d]" />
          </div>
          <h2 id="follow-heading" className="font-display text-2xl sm:text-3xl font-bold uppercase tracking-tight text-white">
            FOLLOW &amp; REACH OUT
          </h2>
        </div>

        <ul className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          {channels.map((ch) => {
            const inner = (
              <>
                <span className="w-11 h-11 rounded-full bg-[#191919] border border-white/10 text-[#b4b8bb] group-hover:text-[#e40a2d] group-hover:border-[#e40a2d] flex items-center justify-center transition-colors">
                  {ch.icon}
                </span>
                <span className="font-display text-sm font-semibold uppercase tracking-[0.14em] text-white flex items-center gap-1">
                  {ch.name}
                  <ArrowUpRight className="w-3 h-3 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 text-[#e40a2d] transition-all" aria-hidden="true" />
                </span>
                <span className="text-xs text-[#878c8f] max-w-full truncate">{ch.detail}</span>
              </>
            );
            return (
              <li key={ch.name} className="min-w-0">
                {ch.kind === "internal" ? (
                  <Link href={ch.href} className={cardClass}>
                    {inner}
                  </Link>
                ) : (
                  <a
                    href={ch.href}
                    aria-label={ch.ariaLabel}
                    className={cardClass}
                    {...(ch.kind === "external" ? { target: "_blank", rel: `noopener noreferrer${ch.name === "WhatsApp" ? "" : " me"}` } : {})}
                  >
                    {inner}
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
