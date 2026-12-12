import { SocialIcon } from "@/components/social/SocialIcons";

/**
 * Share-intent links for a post (no third-party scripts): X, LinkedIn and
 * Facebook, each opening the platform's share dialog with the post URL and
 * title filled in.
 */
export function ShareButtons({ url, title }: { url: string; title: string }) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const targets = [
    { id: "x" as const, label: "X", href: `https://x.com/intent/post?url=${u}&text=${t}` },
    { id: "linkedin" as const, label: "LinkedIn", href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { id: "facebook" as const, label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
  ];
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="font-display text-xs uppercase tracking-[0.18em] text-[#f52b47]">Share this article</span>
      <ul className="flex items-center gap-2" aria-label="Share this article">
        {targets.map((target) => (
          <li key={target.id}>
            <a
              href={target.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Share on ${target.label}`}
              title={`Share on ${target.label}`}
              className="w-10 h-10 rounded-full border border-white/15 bg-[#141414] text-[#b4b8bb] hover:text-[#e40a2d] hover:border-[#e40a2d] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e40a2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0d]"
            >
              <SocialIcon id={target.id} className="w-4 h-4" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
