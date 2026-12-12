"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import { moveRow, nextDisplayOrder, zId, zOptionalId, zOptionalInt, zRequired, zStatus } from "@/lib/studio/queries/cms-site";

const schema = z.object({
  id: zOptionalId,
  question: zRequired(500),
  answer: zRequired(5000),
  placement: zRequired(40)
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/, "Use a simple key such as homepage or services."),
  status: zStatus,
  display_order: zOptionalInt(0, 1_000_000),
});

export async function saveFaq(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(schema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { id, display_order, ...fields } = parsed.data;
      if (id) {
        const { error } = await supabase
          .from("faqs")
          .update({ ...fields, ...(display_order !== null ? { display_order } : {}) })
          .eq("id", id);
        assertNoDbError(error, "update FAQ");
        updateTag(CONTENT_TAGS.faqs);
        notifyIndexNow(indexNowPaths.faqs());
        return { ok: true, message: "FAQ updated", entityId: id, summary: `Updated FAQ “${fields.question.slice(0, 80)}”` };
      }
      const order = display_order ?? (await nextDisplayOrder(supabase, "faqs", { column: "placement", value: fields.placement }));
      const { data, error } = await supabase.from("faqs").insert({ ...fields, display_order: order }).select("id").single();
      assertNoDbError(error, "create FAQ");
      updateTag(CONTENT_TAGS.faqs);
      notifyIndexNow(indexNowPaths.faqs());
      return { ok: true, message: "FAQ added", entityId: data?.id, summary: `Added FAQ “${fields.question.slice(0, 80)}”` };
    },
    { activity: { action: "website.faq_saved", entityType: "faq" } }
  );
}

export async function setFaqStatus(faqId: string, status: "draft" | "published"): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(z.object({ id: zId, status: zStatus }), { id: faqId, status });
      if (!parsed.ok) return parsed;
      const { error } = await supabase.from("faqs").update({ status: parsed.data.status }).eq("id", parsed.data.id);
      assertNoDbError(error, "update FAQ status");
      updateTag(CONTENT_TAGS.faqs);
      notifyIndexNow(indexNowPaths.faqs());
      return {
        ok: true,
        message: parsed.data.status === "published" ? "FAQ published" : "FAQ hidden",
        entityId: parsed.data.id,
        summary: `Set FAQ status to ${parsed.data.status}`,
      };
    },
    { activity: { action: "website.faq_status", entityType: "faq" } }
  );
}

export async function moveFaq(faqId: string, direction: "up" | "down"): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(z.object({ id: zId, direction: z.enum(["up", "down"]) }), { id: faqId, direction });
    if (!parsed.ok) return parsed;
    await moveRow(supabase, "faqs", parsed.data.id, parsed.data.direction, "placement");
    updateTag(CONTENT_TAGS.faqs);
    notifyIndexNow(indexNowPaths.faqs());
    return { ok: true };
  });
}

export async function deleteFaq(faqId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, faqId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("faqs").delete().eq("id", parsed.data).select("question").maybeSingle();
      assertNoDbError(error, "delete FAQ");
      updateTag(CONTENT_TAGS.faqs);
      notifyIndexNow(indexNowPaths.faqs());
      return { ok: true, message: "FAQ deleted", entityId: parsed.data, summary: `Deleted FAQ “${(data?.question ?? "").slice(0, 80)}”` };
    },
    { activity: { action: "website.faq_deleted", entityType: "faq" } }
  );
}
