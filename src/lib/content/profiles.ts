import { SOCIAL_URLS } from "@/config/social";
import { verifiedProfiles } from "@/data/trust";
import { filled } from "@/lib/todo";

/** "Verified elsewhere" profiles with a real https URL (TODO-JOHNRY ones are left out). */
export function shownVerifiedProfiles(): { name: string; url: string }[] {
  return verifiedProfiles.flatMap((p) => {
    const url = filled(p.url);
    return url && url.startsWith("https://") ? [{ name: p.name, url }] : [];
  });
}

/** Every public profile for JSON-LD sameAs: the social links plus filled verified profiles. */
export const SAME_AS: string[] = [...new Set([...SOCIAL_URLS, ...shownVerifiedProfiles().map((p) => p.url)])];
