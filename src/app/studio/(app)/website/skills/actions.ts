"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import { SKILL_LEVELS } from "@/lib/studio/types";
import { EMPLOYMENT_TYPES } from "@/components/studio/cms/site/options";
import {
  moveRow,
  nextDisplayOrder,
  zBool,
  zId,
  zLines,
  zNullable,
  zOptionalId,
  zOptionalInt,
  zRequired,
  type OrderedTable,
} from "@/lib/studio/queries/cms-site";

const direction = z.enum(["up", "down"]);

async function setVisible(table: OrderedTable, rawId: string, visible: boolean, tag: string, label: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(z.object({ id: zId, visible: z.boolean() }), { id: rawId, visible });
      if (!parsed.ok) return parsed;
      const { error } = await supabase.from(table).update({ is_visible: parsed.data.visible }).eq("id", parsed.data.id);
      assertNoDbError(error, `update ${label}`);
      updateTag(tag);
      if (tag === CONTENT_TAGS.experiences) notifyIndexNow(indexNowPaths.experiences());
      return { ok: true, message: parsed.data.visible ? `${label} shown on the site` : `${label} hidden from the site`, entityId: parsed.data.id };
    },
    { activity: { action: `website.${table}_visibility`, entityType: table, summary: `${visible ? "Showed" : "Hid"} ${label.toLowerCase()}` } }
  );
}

async function move(table: OrderedTable, rawId: string, dir: "up" | "down", tag: string, scopeColumn?: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = parse(z.object({ id: zId, dir: direction }), { id: rawId, dir });
    if (!parsed.ok) return parsed;
    await moveRow(supabase, table, parsed.data.id, parsed.data.dir, scopeColumn);
    updateTag(tag);
    if (tag === CONTENT_TAGS.experiences) notifyIndexNow(indexNowPaths.experiences());
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Skill categories
// ---------------------------------------------------------------------------
const categorySchema = z.object({
  id: zOptionalId,
  name: zRequired(120),
  description: zNullable(300),
  color: zNullable(200),
  placement: z.enum(["about", "homepage", "both"], "Choose where the group appears."),
  is_visible: zBool,
  display_order: zOptionalInt(0, 1_000_000),
});

export async function saveSkillCategory(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(categorySchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { id, display_order, ...fields } = parsed.data;
      if (id) {
        const { error } = await supabase
          .from("skill_categories")
          .update({ ...fields, ...(display_order !== null ? { display_order } : {}) })
          .eq("id", id);
        assertNoDbError(error, "update skill group");
        updateTag(CONTENT_TAGS.skills);
        return { ok: true, message: "Skill group updated", entityId: id, summary: `Updated skill group ${fields.name}` };
      }
      const order = display_order ?? (await nextDisplayOrder(supabase, "skill_categories"));
      const { data, error } = await supabase.from("skill_categories").insert({ ...fields, display_order: order }).select("id").single();
      assertNoDbError(error, "create skill group");
      updateTag(CONTENT_TAGS.skills);
      return { ok: true, message: "Skill group added", entityId: data?.id, summary: `Added skill group ${fields.name}` };
    },
    { activity: { action: "website.skill_category_saved", entityType: "skill_category" } }
  );
}

export async function deleteSkillCategory(categoryId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, categoryId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("skill_categories").delete().eq("id", parsed.data).select("name").maybeSingle();
      assertNoDbError(error, "delete skill group");
      updateTag(CONTENT_TAGS.skills);
      return { ok: true, message: "Skill group deleted", entityId: parsed.data, summary: `Deleted skill group ${data?.name ?? ""}`.trim() };
    },
    { activity: { action: "website.skill_category_deleted", entityType: "skill_category" } }
  );
}

export async function moveSkillCategory(categoryId: string, dir: "up" | "down"): Promise<ActionResult> {
  return move("skill_categories", categoryId, dir, CONTENT_TAGS.skills);
}

export async function setSkillCategoryVisible(categoryId: string, visible: boolean): Promise<ActionResult> {
  return setVisible("skill_categories", categoryId, visible, CONTENT_TAGS.skills, "Skill group");
}

// ---------------------------------------------------------------------------
// Skills
// ---------------------------------------------------------------------------
const skillSchema = z.object({
  id: zOptionalId,
  category_id: zId,
  name: zRequired(120),
  level: z.enum(SKILL_LEVELS, "Choose a level."),
  icon: zNullable(40).refine((v) => v === null || /^[A-Za-z0-9]+$/.test(v), "Use an icon name such as Code2."),
  proficiency: zOptionalInt(0, 100),
  years_experience: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number("Enter a number.").min(0).max(99.9).nullable()
  ),
  is_highlighted: zBool,
  is_visible: zBool,
  display_order: zOptionalInt(0, 1_000_000),
});

export async function saveSkill(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(skillSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { id, display_order, ...fields } = parsed.data;
      const row = { ...fields, years_experience: fields.years_experience === null ? null : Math.round(fields.years_experience * 10) / 10 };
      if (id) {
        const { error } = await supabase
          .from("skills")
          .update({ ...row, ...(display_order !== null ? { display_order } : {}) })
          .eq("id", id);
        assertNoDbError(error, "update skill");
        updateTag(CONTENT_TAGS.skills);
        return { ok: true, message: "Skill updated", entityId: id, summary: `Updated skill ${fields.name}` };
      }
      const order = display_order ?? (await nextDisplayOrder(supabase, "skills", { column: "category_id", value: fields.category_id }));
      const { data, error } = await supabase.from("skills").insert({ ...row, display_order: order }).select("id").single();
      assertNoDbError(error, "create skill");
      updateTag(CONTENT_TAGS.skills);
      return { ok: true, message: "Skill added", entityId: data?.id, summary: `Added skill ${fields.name}` };
    },
    { activity: { action: "website.skill_saved", entityType: "skill" } }
  );
}

export async function deleteSkill(skillId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, skillId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("skills").delete().eq("id", parsed.data).select("name").maybeSingle();
      assertNoDbError(error, "delete skill");
      updateTag(CONTENT_TAGS.skills);
      return { ok: true, message: "Skill deleted", entityId: parsed.data, summary: `Deleted skill ${data?.name ?? ""}`.trim() };
    },
    { activity: { action: "website.skill_deleted", entityType: "skill" } }
  );
}

export async function moveSkill(skillId: string, dir: "up" | "down"): Promise<ActionResult> {
  return move("skills", skillId, dir, CONTENT_TAGS.skills, "category_id");
}

export async function setSkillVisible(skillId: string, visible: boolean): Promise<ActionResult> {
  return setVisible("skills", skillId, visible, CONTENT_TAGS.skills, "Skill");
}

// ---------------------------------------------------------------------------
// Experience
// ---------------------------------------------------------------------------
const experienceSchema = z.object({
  id: zOptionalId,
  role: zRequired(160),
  organization: zRequired(160),
  period: zRequired(60),
  location: zNullable(120),
  description: zNullable(2000),
  achievements: zLines(12, 400),
  skills: zLines(20, 60),
  employment_type: z.enum(EMPLOYMENT_TYPES, "Choose a type."),
  is_visible: zBool,
  display_order: zOptionalInt(0, 1_000_000),
});

export async function saveExperience(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(experienceSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { id, display_order, ...fields } = parsed.data;
      if (id) {
        const { error } = await supabase
          .from("experiences")
          .update({ ...fields, ...(display_order !== null ? { display_order } : {}) })
          .eq("id", id);
        assertNoDbError(error, "update experience");
        updateTag(CONTENT_TAGS.experiences);
        notifyIndexNow(indexNowPaths.experiences());
        return { ok: true, message: "Experience updated", entityId: id, summary: `Updated experience ${fields.role} at ${fields.organization}` };
      }
      const order = display_order ?? (await nextDisplayOrder(supabase, "experiences"));
      const { data, error } = await supabase.from("experiences").insert({ ...fields, display_order: order }).select("id").single();
      assertNoDbError(error, "create experience");
      updateTag(CONTENT_TAGS.experiences);
      notifyIndexNow(indexNowPaths.experiences());
      return { ok: true, message: "Experience added", entityId: data?.id, summary: `Added experience ${fields.role} at ${fields.organization}` };
    },
    { activity: { action: "website.experience_saved", entityType: "experience" } }
  );
}

export async function deleteExperience(experienceId: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(zId, experienceId);
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("experiences").delete().eq("id", parsed.data).select("role").maybeSingle();
      assertNoDbError(error, "delete experience");
      updateTag(CONTENT_TAGS.experiences);
      notifyIndexNow(indexNowPaths.experiences());
      return { ok: true, message: "Experience deleted", entityId: parsed.data, summary: `Deleted experience ${data?.role ?? ""}`.trim() };
    },
    { activity: { action: "website.experience_deleted", entityType: "experience" } }
  );
}

export async function moveExperience(experienceId: string, dir: "up" | "down"): Promise<ActionResult> {
  return move("experiences", experienceId, dir, CONTENT_TAGS.experiences);
}

export async function setExperienceVisible(experienceId: string, visible: boolean): Promise<ActionResult> {
  return setVisible("experiences", experienceId, visible, CONTENT_TAGS.experiences, "Experience");
}
