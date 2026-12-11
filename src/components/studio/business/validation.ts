/** Zod building blocks for the business forms (FormData values arrive as strings). */
import { z } from "zod";
import { fromLocalDateTime } from "@/lib/studio/date-range";

export const idSchema = z.uuid();

export const requiredText = (max: number, label = "This field") =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be at most ${max} characters`);

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .optional()
    .transform((v) => (v ? v : null));

export const optionalId = z
  .union([z.literal(""), z.uuid()])
  .optional()
  .transform((v) => (v ? v : null));

export const optionalDate = z
  .union([z.literal(""), z.iso.date()])
  .optional()
  .transform((v) => (v ? v : null));

export const optionalEmail = z
  .string()
  .trim()
  .max(254)
  .pipe(z.union([z.literal(""), z.email("Enter a valid email address")]))
  .optional()
  .transform((v) => (v ? v.toLowerCase() : null));

export const currencySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code");

const MAX_AMOUNT = 9_999_999_999.99;

function parseAmount(v: string | undefined, ctx: z.RefinementCtx, allowZero: boolean): number | null {
  if (!v) return null;
  const n = Number(v.replace(/,/g, ""));
  if (!Number.isFinite(n) || n < 0 || n > MAX_AMOUNT || (!allowZero && n === 0)) {
    ctx.addIssue({ code: "custom", message: allowZero ? "Enter an amount of 0 or more" : "Enter an amount greater than 0" });
    return z.NEVER;
  }
  return Math.round(n * 100) / 100;
}

/** Empty → null; otherwise a non-negative amount rounded to cents. */
export const optionalAmount = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => parseAmount(v, ctx, true));

/** Required positive amount. */
export const requiredAmount = z
  .string({ error: "Amount is required" })
  .trim()
  .min(1, "Amount is required")
  .transform((v, ctx) => parseAmount(v, ctx, false) as number);

/** http(s) URL; bare domains get https:// prepended. */
export const optionalHttpUrl = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const candidate = /^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`;
    try {
      const url = new URL(candidate);
      if ((url.protocol === "http:" || url.protocol === "https:") && url.hostname.includes(".")) return candidate;
    } catch {
      // fall through
    }
    ctx.addIssue({ code: "custom", message: "Enter a valid http(s) URL" });
    return z.NEVER;
  });

/** datetime-local / date input (business timezone) → ISO timestamp. */
export const requiredLocalDateTime = z
  .string({ error: "Date is required" })
  .trim()
  .min(1, "Date is required")
  .transform((v, ctx) => {
    const iso = fromLocalDateTime(v);
    if (!iso) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date and time" });
      return z.NEVER;
    }
    return iso;
  });

export const optionalLocalDateTime = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v) return null;
    const iso = fromLocalDateTime(v);
    if (!iso) {
      ctx.addIssue({ code: "custom", message: "Enter a valid date" });
      return z.NEVER;
    }
    return iso;
  });

/** Repeated form field → trimmed, de-duplicated string list. */
export const tagList = (maxItems = 30, maxLength = 60) =>
  z.preprocess(
    (v) => (v === undefined || v === null || v === "" ? [] : Array.isArray(v) ? v : [v]),
    z
      .array(z.string().trim().min(1).max(maxLength))
      .max(maxItems)
      .transform((list) => Array.from(new Set(list)))
  );

export const percentSchema = z.coerce
  .number({ error: "Enter a number between 0 and 100" })
  .int("Use a whole number")
  .min(0, "Must be between 0 and 100")
  .max(100, "Must be between 0 and 100");
