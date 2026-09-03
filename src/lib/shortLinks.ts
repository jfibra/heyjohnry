import { supabase } from "@/lib/supabase";

export interface ShortLink {
  id: string;
  slug: string;
  destination_url: string;
  click_count: number;
  active: boolean;
  created_at: string;
  expires_at?: string | null;
}

// In-memory fallback map for shortlinks in case table is not yet migrated in Supabase
const memoryLinks = new Map<string, ShortLink>();

// Pre-seed a few example links
memoryLinks.set("github", {
  id: "gh-link",
  slug: "github",
  destination_url: "https://github.com/jfibra/heyjohnry",
  click_count: 142,
  active: true,
  created_at: new Date().toISOString(),
});
memoryLinks.set("alienshipper", {
  id: "as-link",
  slug: "alienshipper",
  destination_url: "https://alienshipper.com",
  click_count: 320,
  active: true,
  created_at: new Date().toISOString(),
});

/**
 * Get short link by slug
 */
export async function getShortLinkBySlug(slug: string): Promise<ShortLink | null> {
  const normalizedSlug = slug.toLowerCase().trim();

  try {
    const { data, error } = await supabase
      .from("short_links")
      .select("*")
      .eq("slug", normalizedSlug)
      .eq("active", true)
      .single();

    if (!error && data) {
      return data as ShortLink;
    }
  } catch (err) {
    console.warn("DB short link fetch warning:", err);
  }

  // Fallback to in-memory store
  return memoryLinks.get(normalizedSlug) || null;
}

/**
 * Create a new short link
 */
export async function createShortLink(
  slug: string,
  destinationUrl: string,
  expiresAt?: string | null
): Promise<ShortLink> {
  const normalizedSlug = slug.toLowerCase().trim();

  // Validate URL
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(destinationUrl.startsWith("http") ? destinationUrl : `https://${destinationUrl}`);
  } catch {
    throw new Error("Invalid destination URL format.");
  }

  const finalUrl = parsedUrl.toString();

  const newLink: ShortLink = {
    id: `link-${Date.now()}`,
    slug: normalizedSlug,
    destination_url: finalUrl,
    click_count: 0,
    active: true,
    created_at: new Date().toISOString(),
    expires_at: expiresAt || null,
  };

  try {
    const { data, error } = await supabase
      .from("short_links")
      .insert({
        slug: normalizedSlug,
        destination_url: finalUrl,
        click_count: 0,
        active: true,
        expires_at: expiresAt || null,
      })
      .select()
      .single();

    if (!error && data) {
      memoryLinks.set(normalizedSlug, data as ShortLink);
      return data as ShortLink;
    }
  } catch (err) {
    console.warn("Supabase insert short link fallback:", err);
  }

  // Save to memory store
  memoryLinks.set(normalizedSlug, newLink);
  return newLink;
}

/**
 * Increment short link click count
 */
export async function incrementShortLinkClick(slug: string): Promise<void> {
  const normalizedSlug = slug.toLowerCase().trim();

  // Update in-memory
  const existing = memoryLinks.get(normalizedSlug);
  if (existing) {
    existing.click_count += 1;
  }

  // Update in Supabase
  try {
    await supabase.rpc("increment_short_link_click", { link_slug: normalizedSlug });
  } catch {
    // If RPC does not exist, update direct
    try {
      if (existing) {
        await supabase
          .from("short_links")
          .update({ click_count: existing.click_count })
          .eq("slug", normalizedSlug);
      }
    } catch {
      // safe fallback
    }
  }
}
