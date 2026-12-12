"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import { HOME_SECTION_KEYS } from "@/components/studio/cms/site/options";
import { zHref, zIcon, zImage, zJsonList, zLines, zRequired, zRequiredHref, zText } from "@/lib/studio/queries/cms-site";

const number = z.preprocess(
  (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
  z.number("Enter a number.").min(0, "Must be 0 or more.").max(1_000_000_000)
);

const schema = z.object({
  hero_badge: zRequired(60),
  hero_title: zRequired(80),
  hero_role: zRequired(80),
  hero_description: zRequired(600),
  hero_image: zImage.refine((v) => v.length > 0, "Add a hero image."),
  hero_image_alt: zRequired(160),
  hero_location_label: zRequired(80),
  cta_primary_label: zRequired(40),
  cta_primary_href: zRequiredHref,
  cta_secondary_label: zRequired(40),
  cta_secondary_href: zRequiredHref,
  marquee_items: zLines(20, 60).refine((v) => v.length > 0, "Add at least one marquee item."),
  about_eyebrow: zRequired(60),
  about_title: zRequired(120),
  about_description: zRequired(600),
  about_body: zRequired(2000),
  personal_info: zJsonList(z.object({ label: zRequired(40), value: zRequired(160) }), 16, 1),
  stats: zJsonList(z.object({ value: number, suffix: zText(8), label: zRequired(60) }), 3, 1),
  service_highlights: zJsonList(
    z.object({ title: zRequired(80), icon: zIcon, description: zRequired(400), href: zHref.transform((v) => v || "/services") }),
    6,
    1
  ),
  capability_milestones: zJsonList(z.object({ title: zRequired(120), subtitle: zText(120), description: zRequired(500) }), 8, 1),
  client_platforms: zLines(12, 60).refine((v) => v.length > 0, "Add at least one client or platform."),
  featured_project_slugs: zLines(24, 120),
  visible_sections: zLines(HOME_SECTION_KEYS.length, 40),
});

/** Merge-saves site_settings.homepage (keys not edited here are preserved). */
export async function saveHomepage(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(schema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const d = parsed.data;

      const slugs = [...new Set(d.featured_project_slugs)];
      if (slugs.length) {
        const { data: found, error } = await supabase.from("projects").select("slug").in("slug", slugs);
        assertNoDbError(error, "check featured projects");
        const known = new Set((found ?? []).map((p: { slug: string }) => p.slug));
        const missing = slugs.filter((s) => !known.has(s));
        if (missing.length) return { ok: false, error: `Unknown project: ${missing.join(", ")}`, fieldErrors: { featured_project_slugs: ["Pick projects from the list."] } };
      }

      const { data: current, error: readError } = await supabase.from("site_settings").select("value").eq("key", "homepage").maybeSingle();
      assertNoDbError(readError, "read homepage settings");
      const previous =
        current?.value && typeof current.value === "object" && !Array.isArray(current.value) ? (current.value as Record<string, unknown>) : {};

      const visible = new Set(d.visible_sections);
      const value = {
        ...previous,
        hero_badge: d.hero_badge,
        hero_title: d.hero_title,
        hero_role: d.hero_role,
        hero_description: d.hero_description,
        hero_image: d.hero_image,
        hero_image_alt: d.hero_image_alt,
        hero_location_label: d.hero_location_label,
        cta_primary: { label: d.cta_primary_label, href: d.cta_primary_href },
        cta_secondary: { label: d.cta_secondary_label, href: d.cta_secondary_href },
        marquee_items: d.marquee_items,
        about_eyebrow: d.about_eyebrow,
        about_title: d.about_title,
        about_description: d.about_description,
        about_body: d.about_body,
        personal_info: d.personal_info,
        stats: d.stats,
        service_highlights: d.service_highlights,
        capability_milestones: d.capability_milestones,
        client_platforms: d.client_platforms,
        featured_project_slugs: slugs,
        hidden_sections: HOME_SECTION_KEYS.filter((key) => !visible.has(key)),
      };

      const { error } = await supabase
        .from("site_settings")
        .upsert({ key: "homepage", value, is_public: true, updated_by: userId }, { onConflict: "key" });
      assertNoDbError(error, "save homepage settings");
      updateTag(CONTENT_TAGS.settings);
      notifyIndexNow(indexNowPaths.homepage());
      return { ok: true, message: "Homepage saved — the website is updated." };
    },
    { activity: { action: "website.homepage_updated", entityType: "site_settings", summary: "Updated homepage content" } }
  );
}
