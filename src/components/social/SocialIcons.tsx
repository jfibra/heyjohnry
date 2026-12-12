import { SOCIAL_LINKS, type SocialId } from "@/config/social";
import { SOCIAL_ICON_PATHS, type SocialIconName } from "./socialIconPaths";

/** One brand mark (Simple Icons, currentColor). Decorative: label the link instead. */
export function SocialIcon({ id, className = "w-4 h-4" }: { id: SocialIconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" className={className}>
      <path d={SOCIAL_ICON_PATHS[id]} />
    </svg>
  );
}

const VARIANTS = {
  // 40px circles like the original footer GitHub/LinkedIn buttons.
  footer: { list: "gap-3", button: "w-10 h-10", icon: "w-[18px] h-[18px]" },
  // Same 40px tap target, tighter spacing for headers, drawers and cards.
  compact: { list: "gap-2", button: "w-10 h-10", icon: "w-4 h-4" },
  large: { list: "gap-3 sm:gap-4", button: "w-12 h-12", icon: "w-5 h-5" },
} as const;

/**
 * Row of social profile buttons. Grey icons that turn brand red on hover,
 * each opening the profile in a new tab with rel="me" so the platforms can
 * verify heyjohnry.com. No hooks: works in server and client components.
 */
export function SocialIcons({
  variant = "footer",
  only,
  className = "",
  ariaLabel = "HeyJohnry on social media",
}: {
  variant?: keyof typeof VARIANTS;
  /** Show only these profiles, in this order. */
  only?: SocialId[];
  className?: string;
  ariaLabel?: string;
}) {
  const style = VARIANTS[variant];
  const links = only ? only.map((id) => SOCIAL_LINKS.find((s) => s.id === id)!).filter(Boolean) : SOCIAL_LINKS;
  return (
    <ul aria-label={ariaLabel} className={`flex flex-wrap items-center ${style.list} ${className}`}>
      {links.map((link) => (
        <li key={link.id}>
          <a
            href={link.url}
            target="_blank"
            rel="noopener noreferrer me"
            aria-label={`HeyJohnry on ${link.label}`}
            title={`${link.label} · ${link.handle}`}
            className={`${style.button} rounded-full border border-white/15 bg-[#141414] text-[#b4b8bb] hover:text-[#e40a2d] hover:border-[#e40a2d] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e40a2d] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0d]`}
          >
            <SocialIcon id={link.id} className={style.icon} />
          </a>
        </li>
      ))}
    </ul>
  );
}
