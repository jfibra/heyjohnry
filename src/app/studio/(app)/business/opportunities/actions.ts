"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import type { OpportunityStage } from "@/lib/studio/types";
import { OPPORTUNITY_STAGES, STAGE_DEFAULT_PROBABILITY, STAGE_LABELS } from "@/components/studio/business/constants";
import {
  currencySchema,
  idSchema,
  optionalAmount,
  optionalDate,
  optionalId,
  optionalText,
  percentSchema,
  requiredText,
} from "@/components/studio/business/validation";

const BASE = "/studio/business/opportunities";
const CLOSED: OpportunityStage[] = ["won", "lost"];

const opportunitySchema = z.object({
  title: requiredText(200, "Title"),
  client_id: optionalId,
  lead_id: optionalId,
  stage: z.enum(OPPORTUNITY_STAGES).default("new"),
  probability: z.preprocess((v) => (v === "" || v === null ? undefined : v), percentSchema.optional()),
  estimated_value: optionalAmount,
  currency: currencySchema,
  expected_close_date: optionalDate,
  requirements: optionalText(10000),
  notes: optionalText(10000),
  lost_reason: optionalText(500),
});

/** Won/lost probability is owned by the DB trigger; open stages fall back to a stage default. */
function toRecord(data: z.infer<typeof opportunitySchema>) {
  const { probability, ...rest } = data;
  if (CLOSED.includes(data.stage)) return { ...rest, lost_reason: data.stage === "lost" ? data.lost_reason : null };
  return { ...rest, lost_reason: null, probability: probability ?? STAGE_DEFAULT_PROBABILITY[data.stage] };
}

export async function createOpportunity(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(opportunitySchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("opportunities").insert(toRecord(parsed.data)).select("id").single();
      assertNoDbError(error, "create opportunity");
      if (!data) throw new Error("Insert returned no row");
      return { ok: true, message: "Opportunity created", entityId: data.id, summary: `Created opportunity ${parsed.data.title}` };
    },
    { activity: { action: "opportunity.created", entityType: "opportunity" } }
  );
}

export async function updateOpportunity(opportunityId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, opportunityId);
      if (!id.ok) return id;
      const parsed = parse(opportunitySchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("opportunities").update(toRecord(parsed.data)).eq("id", id.data).select("id").maybeSingle();
      assertNoDbError(error, "update opportunity");
      if (!data) return { ok: false, error: "This opportunity no longer exists." };
      return { ok: true, message: "Opportunity saved", entityId: id.data, summary: `Updated opportunity ${parsed.data.title}` };
    },
    { activity: { action: "opportunity.updated", entityType: "opportunity" } }
  );
}

const moveSchema = z.object({ id: idSchema, stage: z.enum(OPPORTUNITY_STAGES) });

/** Board move: changes the stage (the DB trigger handles closed_at and won/lost probability). */
export async function moveOpportunity(opportunityId: string, stage: string): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(moveSchema, { id: opportunityId, stage });
      if (!parsed.ok) return parsed;
      const { data: current, error: readError } = await supabase
        .from("opportunities")
        .select("id, title, stage")
        .eq("id", parsed.data.id)
        .maybeSingle<{ id: string; title: string; stage: OpportunityStage }>();
      assertNoDbError(readError, "load opportunity");
      if (!current) return { ok: false, error: "This opportunity no longer exists." };
      if (current.stage === parsed.data.stage) return { ok: true };

      const patch: Record<string, unknown> = { stage: parsed.data.stage };
      // Re-opening a closed deal: its 100%/0% probability no longer applies.
      if (CLOSED.includes(current.stage) && !CLOSED.includes(parsed.data.stage)) {
        patch.probability = STAGE_DEFAULT_PROBABILITY[parsed.data.stage];
      }
      if (parsed.data.stage !== "lost") patch.lost_reason = null;
      const { error } = await supabase.from("opportunities").update(patch).eq("id", current.id);
      assertNoDbError(error, "move opportunity");
      return {
        ok: true,
        entityId: current.id,
        summary: `${current.title}: ${STAGE_LABELS[current.stage]} → ${STAGE_LABELS[parsed.data.stage]}`,
      };
    },
    { activity: { action: "opportunity.stage_changed", entityType: "opportunity" } }
  );
}

/** Proposals linked to the opportunity are kept (unlinked); its follow-ups are deleted. */
export async function deleteOpportunity(opportunityId: string): Promise<ActionResult> {
  const result = await withAdmin<undefined>(
    async ({ supabase }) => {
      const id = parse(idSchema, opportunityId);
      if (!id.ok) return id;
      const { data, error } = await supabase.from("opportunities").delete().eq("id", id.data).select("id, title").maybeSingle();
      assertNoDbError(error, "delete opportunity");
      if (!data) return { ok: false, error: "This opportunity no longer exists." };
      return { ok: true, message: "Opportunity deleted", entityId: data.id, summary: `Deleted opportunity ${data.title}` };
    },
    { activity: { action: "opportunity.deleted", entityType: "opportunity" }, refresh: false }
  );
  if (result.ok) redirect(BASE);
  return result;
}
