"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import type { ProposalStatus } from "@/lib/studio/types";
import { PROPOSAL_STATUSES, PROPOSAL_STATUS_LABELS } from "@/components/studio/business/constants";
import {
  currencySchema,
  idSchema,
  optionalAmount,
  optionalDate,
  optionalHttpUrl,
  optionalId,
  optionalLocalDateTime,
  optionalText,
  requiredText,
} from "@/components/studio/business/validation";

const BASE = "/studio/business/proposals";
const SENT_STATES: ProposalStatus[] = ["sent", "viewed", "accepted", "declined"];

const proposalSchema = z.object({
  title: requiredText(200, "Title"),
  client_id: optionalId,
  opportunity_id: optionalId,
  summary: optionalText(10000),
  amount: optionalAmount,
  currency: currencySchema,
  status: z.enum(PROPOSAL_STATUSES).default("draft"),
  sent_at: optionalLocalDateTime,
  valid_until: optionalDate,
  document_url: optionalHttpUrl,
  notes: optionalText(10000),
});

/** A proposal that has reached the client always has a sent date. */
function withSentAt<T extends { status: ProposalStatus; sent_at: string | null }>(data: T): T {
  if (SENT_STATES.includes(data.status) && !data.sent_at) return { ...data, sent_at: new Date().toISOString() };
  return data;
}

export async function createProposal(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(proposalSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("proposals").insert(withSentAt(parsed.data)).select("id").single();
      assertNoDbError(error, "create proposal");
      if (!data) throw new Error("Insert returned no row");
      return { ok: true, message: "Proposal created", entityId: data.id, summary: `Created proposal ${parsed.data.title}` };
    },
    { activity: { action: "proposal.created", entityType: "proposal" } }
  );
}

export async function updateProposal(proposalId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, proposalId);
      if (!id.ok) return id;
      const parsed = parse(proposalSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("proposals").update(withSentAt(parsed.data)).eq("id", id.data).select("id").maybeSingle();
      assertNoDbError(error, "update proposal");
      if (!data) return { ok: false, error: "This proposal no longer exists." };
      return { ok: true, message: "Proposal saved", entityId: id.data, summary: `Updated proposal ${parsed.data.title}` };
    },
    { activity: { action: "proposal.updated", entityType: "proposal" } }
  );
}

const statusSchema = z.object({ id: idSchema, status: z.enum(PROPOSAL_STATUSES) });

/** Quick transitions: mark sent / viewed / accepted / declined / expired. */
export async function setProposalStatus(proposalId: string, status: ProposalStatus): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const parsed = parse(statusSchema, { id: proposalId, status });
      if (!parsed.ok) return parsed;
      const { data: current, error: readError } = await supabase
        .from("proposals")
        .select("id, title, status, sent_at")
        .eq("id", parsed.data.id)
        .maybeSingle<{ id: string; title: string; status: ProposalStatus; sent_at: string | null }>();
      assertNoDbError(readError, "load proposal");
      if (!current) return { ok: false, error: "This proposal no longer exists." };
      if (current.status === parsed.data.status) return { ok: true };
      const patch = withSentAt({ status: parsed.data.status, sent_at: current.sent_at });
      const { error } = await supabase.from("proposals").update(patch).eq("id", current.id);
      assertNoDbError(error, "update proposal status");
      return {
        ok: true,
        message: `Marked as ${PROPOSAL_STATUS_LABELS[parsed.data.status].toLowerCase()}`,
        entityId: current.id,
        summary: `${current.title}: ${PROPOSAL_STATUS_LABELS[current.status]} → ${PROPOSAL_STATUS_LABELS[parsed.data.status]}`,
      };
    },
    { activity: { action: "proposal.status_changed", entityType: "proposal" } }
  );
}

/** Nothing references proposals, so deleting never cascades. */
export async function deleteProposal(proposalId: string, backToList = false): Promise<ActionResult> {
  const result = await withAdmin<undefined>(
    async ({ supabase }) => {
      const id = parse(idSchema, proposalId);
      if (!id.ok) return id;
      const { data, error } = await supabase.from("proposals").delete().eq("id", id.data).select("id, title").maybeSingle();
      assertNoDbError(error, "delete proposal");
      if (!data) return { ok: false, error: "This proposal no longer exists." };
      return { ok: true, message: "Proposal deleted", entityId: data.id, summary: `Deleted proposal ${data.title}` };
    },
    { activity: { action: "proposal.deleted", entityType: "proposal" }, refresh: !backToList }
  );
  if (result.ok && backToList) redirect(BASE);
  return result;
}
