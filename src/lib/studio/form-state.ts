/**
 * Result types shared by server actions and client forms (no server-only
 * imports here, so client components can use them).
 */
export type ActionResult<T = undefined> =
  | { ok: true; data?: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string[] | undefined> };

/** State for useActionState-driven forms; `ok: null` means "not submitted yet". */
export type FormState<T = unknown> = ActionResult<T> | { ok: null; error?: undefined; message?: undefined; fieldErrors?: undefined; data?: undefined };

export const IDLE: FormState = { ok: null };
