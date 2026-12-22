"use server";

import { z } from "zod";
import { withAdmin, parse, assertNoDbError } from "@/lib/studio/action";
import type { FormState } from "@/lib/studio/form-state";

const revokeSchema = z.object({ id: z.uuid("Unknown connection") });

/**
 * Disconnects an app: revoking the grant stops every access and refresh
 * token it was issued, on the next request.
 */
export async function revokeConnectedApp(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(revokeSchema, { id: formData.get("id") });
      if (!parsed.ok) return parsed;
      const { data, error } = await supabase
        .from("mcp_oauth_grants")
        .update({ revoked_at: new Date().toISOString(), revoked_by: userId })
        .eq("id", parsed.data.id)
        .is("revoked_at", null)
        .select("id, mcp_oauth_clients(client_name)")
        .maybeSingle();
      assertNoDbError(error, "disconnect app");
      if (!data) return { ok: false, error: "That app was already disconnected." };
      const client = (data as { mcp_oauth_clients: { client_name: string } | { client_name: string }[] | null }).mcp_oauth_clients;
      const name = (Array.isArray(client) ? client[0] : client)?.client_name ?? "An app";
      return { ok: true, message: `${name} was disconnected`, entityId: parsed.data.id, summary: `Disconnected “${name}” from the Studio connector` };
    },
    { activity: { action: "mcp.connect.revoked", entityType: "mcp_grant" } }
  );
}
