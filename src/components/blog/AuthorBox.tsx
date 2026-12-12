import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/data/siteConfig";

/** "Written by" card at the end of every blog post. */
export function AuthorBox() {
  const links = [
    { label: "About me", href: "/about", external: false },
    { label: "LinkedIn", href: siteConfig.links.linkedin, external: true },
    { label: "GitHub", href: siteConfig.links.github, external: true },
    { label: "Email", href: siteConfig.links.email, external: false },
  ];
  return (
    <aside aria-label="About the author" className="rounded-[20px] bg-[#141414] border border-white/10 p-6 sm:p-8 flex flex-col sm:flex-row gap-5 sm:items-center">
      <Image
        src="/images/johnry-fibra-avatar.jpg"
        alt="Portrait of Johnry Fibra"
        width={96}
        height={96}
        sizes="96px"
        className="h-20 w-20 sm:h-24 sm:w-24 rounded-full object-cover border-2 border-[#e40a2d] shrink-0"
      />
      <div className="space-y-2 min-w-0">
        <div className="font-display text-[11px] uppercase tracking-[0.2em] text-[#f52b47]">Written by</div>
        <div className="font-display text-xl font-bold uppercase text-white">{siteConfig.author}</div>
        <p className="text-sm text-[#b4b8bb] leading-relaxed">
          Full-stack web developer in {siteConfig.location}, building fast websites, web apps and integrations for
          businesses since 2019.
        </p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs font-display uppercase tracking-wider">
          {links.map((link) => (
            <li key={link.label}>
              {link.external ? (
                <a href={link.href} target="_blank" rel="noopener noreferrer" className="text-white hover:text-[#e40a2d] transition-colors">
                  {link.label}
                </a>
              ) : (
                <Link href={link.href} className="text-white hover:text-[#e40a2d] transition-colors">
                  {link.label}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
