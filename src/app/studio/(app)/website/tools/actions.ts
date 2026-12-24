"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import { TOOL_CATEGORIES } from "@/lib/studio/types";
import {
  moveRow,
  nextDisplayOrder,
  zBool,
  zHref,
  zIcon,
  zId,
  zLines,
  zNullable,
  zOptionalId,
  zOptionalInt,
  zRequired,
  zSlug,
  zStatus,
  zText,
} from "@/lib/studio/queries/cms-site";

const schema = z.object({
  id: zOptionalId,
  slug: zSlug,
  name: zRequired(120),
  description: zText(600),
  category: z.enum(TOOL_CATEGORIES, "Choose a category."),
  icon_name: zIcon,
  badge: zNullable(40),
  tags: zLines(12, 40),
  url: zHref.refine((v) => !v.startsWith("#") && !/^(mailto|tel):/i.test(v), "Use a site path or an https:// URL.").transform((v) => v || null),
  email_gate: z.enum(["off", "optional", "required"]).default("off"),
  gate_heading: zNullable(160),
  gate_button_text: zNullable(60),
  is_featured: zBool,
  is_new: zBool,
  status: zStatus,
  display_order: zOptionalInt(0, 1_000_000),
});

export async function saveTool(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(schema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { id, display_order, ...fields } = parsed.data;

      if (id) {
        const { error } = await supabase
          .from("developer_tools")
          .update({ ...fields, ...(display_order !== null ? { display_order } : {}) })
          .eq("id", id);
        assertNoDbError(error, "update tool");
        updateTag(CONTENT_TAGS.tools);
        notifyIndexNow(indexNowPaths.tools());
        return { ok: true, message: "Tool updated", entityId: id, summary: `Updated tool ${fields.name}` };
      }

      const order = display_order ?? (await nextDisplayOrder(supabase, "developer_tools"));
      const { data, error } = await supabase
        .from("developer_tools")
        .insert({ ...fields, display_order: order })
        .select("id")
        .single();
      assertNoDbError(error, "create tool");
      updateTag(CONTENT_TAGS.tools);
      notifyIndexNow(indexNowPaths.tools());
      return { ok: true, message: "Tool added", entityId: data?.id, summary: `Added tool ${fields.name}` };
    },
    { activity: { action: "website.tool_saved", entityType: "developer_tool" } }
  );
}

export async function setToolStatus(toolId: string, status: "draft" | "published"): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(z.object({ id: zId, status: zStatus }), { id: toolId, status });
      if (!parsed.ok) return parsed;
      const { error } = await supabase.from("developer_tools").update({ status: parsed.data.status }).eq("id", parsed.data.id);
      assertNoDbError(error, "update tool status");
      updateTag(CONTENT_TAGS.tools);
      notifyIndexNow(indexNowPaths.tools());
      return {
        ok: true,
        message: parsed.data.status === "published" ? "Tool published" : "Tool hidden from the directory",
        entityId: parsed.data.id,
        summary: `Set tool status to ${parsed.data.status}`,
      };
    },
    { activity: { action: "website.tool_status", entityType: "developer_tool" } }
  );
}

export async function moveTool(toolId: string, direction: "up" | "down"): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(z.object({ id: zId, direction: z.enum(["up", "down"]) }), { id: toolId, direction });
    if (!parsed.ok) return parsed;
    await moveRow(supabase, "developer_tools", parsed.data.id, parsed.data.direction);
    updateTag(CONTENT_TAGS.tools);
    notifyIndexNow(indexNowPaths.tools());
    return { ok: true };
  });
}

export async function deleteTool(toolId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, toolId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("developer_tools").delete().eq("id", parsed.data).select("name").maybeSingle();
      assertNoDbError(error, "delete tool");
      updateTag(CONTENT_TAGS.tools);
      notifyIndexNow(indexNowPaths.tools());
      return { ok: true, message: "Tool removed from the directory", entityId: parsed.data, summary: `Deleted tool ${data?.name ?? parsed.data}` };
    },
    { activity: { action: "website.tool_deleted", entityType: "developer_tool" } }
  );
}
