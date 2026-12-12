"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { notifyIndexNow } from "@/lib/indexnow-content";
import { CHANGE_FREQUENCIES } from "@/components/studio/cms/site/options";
import {
  normalizeSitePath,
  sitePathOf,
  wouldLoop,
  zBool,
  zId,
  zNullable,
  zOptionalId,
  zRedirectDestination,
  zSitePath,
  zText,
} from "@/lib/studio/queries/cms-site";

// ---------------------------------------------------------------------------
// Page overrides (seo_pages)
// ---------------------------------------------------------------------------
function isSiteOrHttpUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith("/")) return !value.startsWith("//") && !/\s/.test(value);
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const seoPageSchema = z.object({
  path: zSitePath,
  title: zNullable(200),
  description: zNullable(400),
  og_title: zNullable(200),
  og_description: zNullable(400),
  og_image_url: zText(2048)
    .refine(isSiteOrHttpUrl, "Upload an image or use a site path / https:// URL.")
    .transform((v) => v || null),
  canonical_url: zText(2048)
    .refine(isSiteOrHttpUrl, "Use a site path (/page) or a full https:// URL.")
    .transform((v) => v || null),
  robots_index: zBool,
  robots_follow: zBool,
  include_in_sitemap: zBool,
  sitemap_priority: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number("Choose a priority.").min(0).max(1).nullable()
  ),
  change_frequency: z.preprocess((v) => (v === "" || v === undefined ? null : v), z.enum(CHANGE_FREQUENCIES, "Choose a frequency.").nullable()),
  notes: zNullable(1000),
});

export async function saveSeoPage(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(seoPageSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const row = { ...parsed.data, sitemap_priority: parsed.data.sitemap_priority === null ? null : Math.round(parsed.data.sitemap_priority * 10) / 10 };
      const { data, error } = await supabase.from("seo_pages").upsert(row, { onConflict: "path" }).select("id").single();
      assertNoDbError(error, "save SEO override");
      updateTag(CONTENT_TAGS.seo);
      // Title, description or robots changed: ask engines to recrawl the page.
      notifyIndexNow([row.path]);
      return { ok: true, message: `SEO saved for ${row.path}`, entityId: data?.id, summary: `Updated SEO for ${row.path}` };
    },
    { activity: { action: "website.seo_page_saved", entityType: "seo_page" } }
  );
}

export async function deleteSeoPage(seoPageId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, seoPageId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("seo_pages").delete().eq("id", parsed.data).select("path").maybeSingle();
      assertNoDbError(error, "remove SEO override");
      updateTag(CONTENT_TAGS.seo);
      if (data?.path) notifyIndexNow([data.path as string]);
      return { ok: true, message: "Override removed — the page uses its default SEO again", entityId: parsed.data, summary: `Removed SEO override for ${data?.path ?? "a page"}` };
    },
    { activity: { action: "website.seo_page_deleted", entityType: "seo_page" } }
  );
}

// ---------------------------------------------------------------------------
// Redirects
// ---------------------------------------------------------------------------
const redirectSchema = z.object({
  id: zOptionalId,
  source_path: zSitePath,
  destination: zRedirectDestination,
  status_code: z.preprocess((v) => Number(v), z.union([z.literal(301), z.literal(302), z.literal(307), z.literal(308)], "Choose a status code.")),
  is_active: zBool,
  notes: zNullable(500),
});

export async function saveRedirect(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(redirectSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { id, ...fields } = parsed.data;
      const source = normalizeSitePath(fields.source_path);
      const sourceKey = source.toLowerCase();

      if (sitePathOf(fields.destination)?.toLowerCase() === sourceKey) {
        return { ok: false, error: "A redirect can't point to itself.", fieldErrors: { destination: ["Destination is the same as the source."] } };
      }

      const { data: existing, error: readError } = await supabase.from("redirects").select("id, source_path, destination, is_active");
      assertNoDbError(readError, "read redirects");
      const rules = (existing ?? []) as { id: string; source_path: string; destination: string; is_active: boolean }[];
      if (rules.some((r) => r.id !== id && normalizeSitePath(r.source_path).toLowerCase() === sourceKey)) {
        return { ok: false, error: "A redirect for this path already exists.", fieldErrors: { source_path: ["Edit the existing redirect instead."] } };
      }
      if (fields.is_active && wouldLoop(source, fields.destination, rules.filter((r) => r.is_active), id)) {
        return { ok: false, error: "This would create a redirect loop.", fieldErrors: { destination: ["Following the existing redirects leads back to the source."] } };
      }

      const row = { ...fields, source_path: source };
      if (id) {
        const { error } = await supabase.from("redirects").update(row).eq("id", id);
        assertNoDbError(error, "update redirect");
        // The old and new source paths now redirect (or stopped redirecting).
        notifyIndexNow([source, rules.find((r) => r.id === id)?.source_path]);
        return { ok: true, message: "Redirect updated — live within a minute", entityId: id, summary: `Updated redirect ${source} → ${fields.destination}` };
      }
      const { data, error } = await supabase.from("redirects").insert(row).select("id").single();
      assertNoDbError(error, "create redirect");
      if (fields.is_active) notifyIndexNow([source]);
      return { ok: true, message: "Redirect added — live within a minute", entityId: data?.id, summary: `Added redirect ${source} → ${fields.destination}` };
    },
    { activity: { action: "website.redirect_saved", entityType: "redirect" } }
  );
}

export async function setRedirectActive(redirectId: string, active: boolean): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(z.object({ id: zId, active: z.boolean() }), { id: redirectId, active });
      if (!parsed.ok) return parsed;
      if (parsed.data.active) {
        const { data, error } = await supabase.from("redirects").select("id, source_path, destination, is_active");
        assertNoDbError(error, "read redirects");
        const rules = (data ?? []) as { id: string; source_path: string; destination: string; is_active: boolean }[];
        const self = rules.find((r) => r.id === parsed.data.id);
        if (self && wouldLoop(self.source_path, self.destination, rules.filter((r) => r.is_active), self.id)) {
          return { ok: false, error: "Turning this on would create a redirect loop." };
        }
      }
      const { data: toggled, error } = await supabase.from("redirects").update({ is_active: parsed.data.active }).eq("id", parsed.data.id).select("source_path").maybeSingle();
      assertNoDbError(error, "update redirect");
      if (toggled) notifyIndexNow([toggled.source_path as string]);
      return { ok: true, message: parsed.data.active ? "Redirect enabled" : "Redirect disabled", entityId: parsed.data.id, summary: `${parsed.data.active ? "Enabled" : "Disabled"} a redirect` };
    },
    { activity: { action: "website.redirect_toggled", entityType: "redirect" } }
  );
}

export async function deleteRedirect(redirectId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, redirectId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("redirects").delete().eq("id", parsed.data).select("source_path, is_active").maybeSingle();
      assertNoDbError(error, "delete redirect");
      if (data?.is_active) notifyIndexNow([data.source_path as string]);
      return { ok: true, message: "Redirect deleted", entityId: parsed.data, summary: `Deleted redirect ${data?.source_path ?? ""}`.trim() };
    },
    { activity: { action: "website.redirect_deleted", entityType: "redirect" } }
  );
}

// ---------------------------------------------------------------------------
// Broken links (found by the daily scanner)
// ---------------------------------------------------------------------------
export async function updateBrokenLink(linkId: string, change: "resolve" | "ignore" | "reopen"): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(z.object({ id: zId, change: z.enum(["resolve", "ignore", "reopen"]) }), { id: linkId, change });
      if (!parsed.ok) return parsed;
      const now = new Date().toISOString();
      const patch =
        parsed.data.change === "resolve"
          ? { resolved_at: now, ignored_at: null }
          : parsed.data.change === "ignore"
            ? { ignored_at: now }
            : { resolved_at: null, ignored_at: null };
      const { error } = await supabase.from("broken_links").update(patch).eq("id", parsed.data.id);
      assertNoDbError(error, "update broken link");
      const message = { resolve: "Marked as fixed", ignore: "Ignored — it won't be listed as open again", reopen: "Moved back to open" }[parsed.data.change];
      return { ok: true, message, entityId: parsed.data.id, summary: `Broken link ${parsed.data.change}` };
    },
    { activity: { action: "website.broken_link_updated", entityType: "broken_link" } }
  );
}
