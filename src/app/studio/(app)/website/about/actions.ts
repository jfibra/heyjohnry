"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import { zIcon, zImage, zJsonList, zLines, zRequired } from "@/lib/studio/queries/cms-site";

const schema = z.object({
  banner_subtitle: zRequired(300),
  eyebrow: zRequired(60),
  headline: zRequired(160),
  biography: zLines(8, 2000).refine((v) => v.length > 0, "Add at least one paragraph."),
  availability_label: zRequired(80),
  profile_image: zImage.refine((v) => v.length > 0, "Add a profile image."),
  profile_image_caption: zRequired(120),
  principles: zJsonList(z.object({ icon: zIcon, title: zRequired(80), description: zRequired(500) }), 6, 1),
});

/** Merge-saves site_settings.about (keys not edited here are preserved). */
export async function saveAbout(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(schema, formToObject(formData));
      if (!parsed.ok) return parsed;

      const { data: current, error: readError } = await supabase.from("site_settings").select("value").eq("key", "about").maybeSingle();
      assertNoDbError(readError, "read about settings");
      const previous =
        current?.value && typeof current.value === "object" && !Array.isArray(current.value) ? (current.value as Record<string, unknown>) : {};

      const { error } = await supabase
        .from("site_settings")
        .upsert({ key: "about", value: { ...previous, ...parsed.data }, is_public: true, updated_by: userId }, { onConflict: "key" });
      assertNoDbError(error, "save about settings");
      updateTag(CONTENT_TAGS.settings);
      notifyIndexNow(indexNowPaths.about());
      return { ok: true, message: "About page saved — the website is updated." };
    },
    { activity: { action: "website.about_updated", entityType: "site_settings", summary: "Updated About page content" } }
  );
}
