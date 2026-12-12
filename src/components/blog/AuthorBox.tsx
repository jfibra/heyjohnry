import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/data/siteConfig";
import { SocialIcons } from "@/components/social/SocialIcons";

/** "Written by" card at the end of every blog post. */
export function AuthorBox() {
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
          businesses since 2019.{" "}
          <Link href="/about" className="text-white underline underline-offset-2 hover:text-[#e40a2d] transition-colors">
            More about me
          </Link>
        </p>
        <SocialIcons
          variant="compact"
          only={["x", "linkedin", "devto", "youtube"]}
          ariaLabel="Follow Johnry on X, LinkedIn, DEV and YouTube"
          className="pt-1"
        />
      </div>
    </aside>
  );
}
