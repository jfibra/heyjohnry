import { ArrowUpRight } from "lucide-react";
import { shownVerifiedProfiles } from "@/lib/content/profiles";

/**
 * "Verified elsewhere": LinkedIn, plus Upwork and Clutch once their URLs are
 * filled in src/data/trust.ts. Renders nothing when no profile is set. No
 * hooks: usable from server pages and from client components.
 */
export function VerifiedElsewhere({ className = "" }: { className?: string }) {
  const profiles = shownVerifiedProfiles();
  if (profiles.length === 0) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-3 gap-y-2 ${className}`}>
      <span className="font-display text-[11px] font-semibold uppercase tracking-[0.2em] text-[#f52b47]">
        Verified elsewhere
      </span>
      <ul className="flex flex-wrap gap-2" aria-label="Profiles on other sites">
        {profiles.map((p) => (
          <li key={p.name}>
            <a
              href={p.url}
              target="_blank"
              rel="noopener noreferrer me"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#191919] border border-white/12 hover:border-[#e40a2d] text-white font-display text-xs uppercase tracking-wider transition-colors"
            >
              {p.name}
              <span className="sr-only"> (opens in a new tab)</span>
              <ArrowUpRight className="w-3.5 h-3.5 text-[#e40a2d]" aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
