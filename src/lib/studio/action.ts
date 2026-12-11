import "server-only";
import { z } from "zod";
import { unstable_rethrow } from "next/navigation";
import { refresh } from "next/cache";
import { getAdminSession, type AdminSession } from "./auth";
import { logActivity } from "./activity";
import { reportError } from "@/lib/monitoring/errors";

import type { ActionResult } from "./form-state";
export type { ActionResult, FormState } from "./form-state";

export class ActionError extends Error {}

interface Options {
  /** Only the owner role may run this action (admin management). */
  owner?: boolean;
  /** Re-render the current route after success (default true). */
  refresh?: boolean;
  /** Activity log entry written after a successful run. */
  activity?: {
    action: string;
    entityType?: string;
    summary?: string;
  };
}

/**
 * Wraps every Studio server action:
 *   1. re-verifies the admin server-side (never trusts the client),
 *   2. maps thrown ActionErrors / unexpected errors to a safe result,
 *   3. records an activity-log entry.
 */
export async function withAdmin<T>(
  run: (session: AdminSession) => Promise<ActionResult<T> & { entityId?: string; summary?: string }>,
  options: Options = {}
): Promise<ActionResult<T>> {
  const session = await getAdminSession();
  if (!session) return { ok: false, error: "Your session has expired. Please sign in again." };
  if (options.owner && session.profile.role !== "owner") {
    return { ok: false, error: "Only the owner can perform this action." };
  }

  try {
    const result = await run(session);
    if (result.ok && options.activity) {
      await logActivity(session, {
        action: options.activity.action,
        entityType: options.activity.entityType,
        entityId: result.entityId,
        summary: result.summary ?? options.activity.summary,
      });
    }
    // Strip internal fields before returning to the client
    if (result.ok) {
      if (options.refresh !== false) refresh();
      return { ok: true, data: result.data, message: result.message };
    }
    return { ok: false, error: result.error, fieldErrors: result.fieldErrors };
  } catch (err) {
    unstable_rethrow(err); // let redirect()/notFound() through
    if (err instanceof ActionError) return { ok: false, error: err.message };
    await reportError(err, { route: "studio:action", source: "server" });
    return { ok: false, error: "Something went wrong. The error has been logged." };
  }
}

/** Validate input with Zod and return a typed value or a form-friendly error. */
export function parse<S extends z.ZodType>(
  schema: S,
  input: unknown
): { ok: true; data: z.infer<S> } | { ok: false; error: string; fieldErrors: Record<string, string[] | undefined> } {
  const result = schema.safeParse(input);
  if (result.success) return { ok: true, data: result.data };
  const flat = z.flattenError(result.error);
  const first = result.error.issues[0];
  return {
    ok: false,
    error: first ? `${first.path.length ? first.path.join(".") + ": " : ""}${first.message}` : "Invalid input.",
    fieldErrors: flat.fieldErrors as Record<string, string[] | undefined>,
  };
}

/** Throw a friendly error from a Supabase/PostgREST error. */
export function assertNoDbError(error: { message: string; code?: string } | null, context = "save") {
  if (!error) return;
  if (error.code === "23505") throw new ActionError("That value is already in use (must be unique).");
  if (error.code === "23503") throw new ActionError("This record is linked to other data and cannot be changed that way.");
  if (error.code === "42501") throw new ActionError("You are not allowed to do that.");
  if (error.code === "23514") throw new ActionError("One of the values is not allowed.");
  throw new Error(`Database error during ${context}: ${error.message}`);
}

/** Convert FormData into a plain object (repeated keys become arrays). */
export function formToObject(form: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of form.entries()) {
    if (key.startsWith("$ACTION")) continue;
    const v = value;
    if (key in out) {
      const prev = out[key];
      out[key] = Array.isArray(prev) ? [...prev, v] : [prev, v];
    } else {
      out[key] = v;
    }
  }
  return out;
}
