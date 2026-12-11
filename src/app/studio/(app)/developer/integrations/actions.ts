"use server";

import { z } from "zod";
import { withAdmin, parse } from "@/lib/studio/action";
import { saveSettingPatch } from "@/lib/studio/queries/system";
import type { FormState } from "@/lib/studio/form-state";

const schema = z.object({
  search_console_property: z
    .string()
    .trim()
    .max(200)
    .refine(
      (v) => v === "" || /^sc-domain:[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i.test(v) || /^https:\/\/[^\s/$.?#].[^\s]*$/i.test(v),
      "Use sc-domain:example.com or a URL-prefix property such as https://example.com/."
    ),
  email_provider: z.enum(["smtp", "resend", "none"]),
});

/** Owner only: non-secret integration settings (site_settings.integrations). */
export async function saveIntegrationSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(schema, {
        search_console_property: formData.get("search_console_property") ?? "",
        email_provider: formData.get("email_provider"),
      });
      if (!parsed.ok) return parsed;
      await saveSettingPatch(supabase, userId, "integrations", {
        search_console: { property: parsed.data.search_console_property || undefined },
        email_provider: parsed.data.email_provider,
      });
      return { ok: true, message: "Integration settings saved", summary: "Updated integration settings" };
    },
    { owner: true, activity: { action: "settings.integrations_updated", entityType: "site_settings" } }
  );
}
