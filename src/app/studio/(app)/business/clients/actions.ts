"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { withAdmin, parse, assertNoDbError, formToObject } from "@/lib/studio/action";
import type { ActionResult, FormState } from "@/lib/studio/form-state";
import { CLIENT_STATUSES } from "@/components/studio/business/constants";
import { idSchema, optionalEmail, optionalHttpUrl, optionalText, requiredText } from "@/components/studio/business/validation";

const clientSchema = z.object({
  name: requiredText(160, "Name"),
  company: optionalText(160),
  email: optionalEmail,
  phone: optionalText(40),
  website: optionalHttpUrl,
  country: optionalText(80),
  status: z.enum(CLIENT_STATUSES).default("active"),
  notes: optionalText(10000),
});

export async function createClientRecord(_prev: FormState, formData: FormData): Promise<FormState> {
  const result = await withAdmin<{ id: string }>(
    async ({ supabase }) => {
      const parsed = parse(clientSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("clients").insert(parsed.data).select("id").single();
      assertNoDbError(error, "create client");
      if (!data) throw new Error("Insert returned no row");
      return { ok: true, message: "Client created", data: { id: data.id }, entityId: data.id, summary: `Created client ${parsed.data.name}` };
    },
    { activity: { action: "client.created", entityType: "client" }, refresh: false }
  );
  if (result.ok && result.data) redirect(`/studio/business/clients/${result.data.id}`);
  return result;
}

export async function updateClient(clientId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase }) => {
      const id = parse(idSchema, clientId);
      if (!id.ok) return id;
      const parsed = parse(clientSchema, formToObject(formData));
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase.from("clients").update(parsed.data).eq("id", id.data).select("id").maybeSingle();
      assertNoDbError(error, "update client");
      if (!data) return { ok: false, error: "This client no longer exists." };
      return { ok: true, message: "Client saved", entityId: id.data, summary: `Updated client ${parsed.data.name}` };
    },
    { activity: { action: "client.updated", entityType: "client" } }
  );
}

/**
 * FK rules: projects, opportunities, proposals and leads keep their data and
 * are unlinked (ON DELETE SET NULL); follow-ups linked to the client are
 * deleted (ON DELETE CASCADE).
 */
export async function deleteClient(clientId: string): Promise<ActionResult> {
  const result = await withAdmin<undefined>(
    async ({ supabase }) => {
      const id = parse(idSchema, clientId);
      if (!id.ok) return id;
      const { data, error } = await supabase.from("clients").delete().eq("id", id.data).select("id, name").maybeSingle();
      assertNoDbError(error, "delete client");
      if (!data) return { ok: false, error: "This client no longer exists." };
      return { ok: true, message: "Client deleted", entityId: data.id, summary: `Deleted client ${data.name}` };
    },
    { activity: { action: "client.deleted", entityType: "client" }, refresh: false }
  );
  if (result.ok) redirect("/studio/business/clients");
  return result;
}
