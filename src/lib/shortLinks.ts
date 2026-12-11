import "server-only";
import { getSupabasePublic } from "@/lib/supabase/public";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";

export interface ShortLink {
  id: string;
  slug: string;
  destination_url: string;
  click_count: number;
  active: boolean;
  created_at: string;
  expires_at?: string | null;
}

// In-memory fallback so the free tool keeps working if the database is
// temporarily unreachable. Links created here last for the server's lifetime.
const memoryLinks = new Map<string, ShortLink>();

/**
 * Get an active short link by slug (public read, RLS: active & not expired).
 */
export async function getShortLinkBySlug(slug: string): Promise<ShortLink | null> {
  const normalizedSlug = slug.toLowerCase().trim();
  const supabase = getSupabasePublic();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from("short_links")
        .select("*")
        .eq("slug", normalizedSlug)
        .maybeSingle();

      if (!error && data) {
        return data as ShortLink;
      }
    } catch (err) {
      console.warn("DB short link fetch warning:", err);
    }
  }

  return memoryLinks.get(normalizedSlug) || null;
}

/**
 * Create a new short link. Inserts run server-side with the service role —
 * the public key can no longer write to this table directly.
 */
export async function createShortLink(
  slug: string,
  destinationUrl: string,
  expiresAt?: string | null
): Promise<ShortLink> {
  const normalizedSlug = slug.toLowerCase().trim();

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(destinationUrl.startsWith("http") ? destinationUrl : `https://${destinationUrl}`);
  } catch {
    throw new Error("Invalid destination URL format.");
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new Error("Only http and https links can be shortened.");
  }

  const finalUrl = parsedUrl.toString();

  if (hasSupabaseAdmin()) {
    try {
      const { data, error } = await getSupabaseAdmin()
        .from("short_links")
        .insert({
          slug: normalizedSlug,
          destination_url: finalUrl,
          expires_at: expiresAt || null,
        })
        .select()
        .single();

      if (!error && data) {
        return data as ShortLink;
      }
      if (error?.code === "23505") {
        throw new Error(`The custom slug '${normalizedSlug}' is already in use. Please try another.`);
      }
      console.warn("Supabase insert short link fallback:", error?.message);
    } catch (err) {
      if (err instanceof Error && err.message.includes("already in use")) throw err;
      console.warn("Supabase insert short link fallback:", err);
    }
  }

  const newLink: ShortLink = {
    id: `link-${Date.now()}`,
    slug: normalizedSlug,
    destination_url: finalUrl,
    click_count: 0,
    active: true,
    created_at: new Date().toISOString(),
    expires_at: expiresAt || null,
  };
  memoryLinks.set(normalizedSlug, newLink);
  return newLink;
}

/**
 * Increment a short link's click count.
 */
export async function incrementShortLinkClick(slug: string): Promise<void> {
  const normalizedSlug = slug.toLowerCase().trim();

  const existing = memoryLinks.get(normalizedSlug);
  if (existing) {
    existing.click_count += 1;
    return;
  }

  if (!hasSupabaseAdmin()) return;
  try {
    await getSupabaseAdmin().rpc("increment_short_link_click", { link_slug: normalizedSlug });
  } catch {
    // Click counting is best-effort; never block the redirect.
  }
}
