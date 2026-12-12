"use server";

import { z } from "zod";
import { updateTag } from "next/cache";
import { withAdmin, parse } from "@/lib/studio/action";
import { readSetting } from "@/lib/settings/server";
import { saveSettingPatch } from "@/lib/studio/queries/system";
import { CONTENT_TAGS } from "@/lib/content/tags";
import { indexNowPaths, notifyIndexNow } from "@/lib/indexnow-content";
import type { ActionResult, FormState } from "@/lib/studio/form-state";

// ---------------------------------------------------------------------------
// Field helpers
// ---------------------------------------------------------------------------
const text = (max: number) => z.string().trim().max(max);
const required = (max: number, message: string) => z.string().trim().min(1, message).max(max);
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
const optionalEmail = z.string().trim().toLowerCase().refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address.");
const httpsUrl = text(300).refine((v) => v === "" || /^https:\/\/[^\s]+$/i.test(v), "Use a full https:// link.");
const phone = text(40).refine((v) => v === "" || /^\+?[\d\s().-]{6,40}$/.test(v), "Enter a valid phone number.");
const imagePath = text(1000).refine((v) => v === "" || /^https:\/\/\S+$/i.test(v) || (v.startsWith("/") && !v.startsWith("//")), "Use an uploaded image, an https:// URL or a /path.");
const list = (maxItems: number, maxLength: number) => z.array(z.string().trim().min(1).max(maxLength)).max(maxItems, `Use at most ${maxItems} items.`);
const int = (min: number, max: number) => z.coerce.number().int("Use a whole number.").min(min, `Minimum is ${min}.`).max(max, `Maximum is ${max}.`);
const isValidTimeZone = (tz: string) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const str = (form: FormData, key: string) => String(form.get(key) ?? "");
const bool = (form: FormData, key: string) => form.get(key) === "on";
const all = (form: FormData, key: string) => form.getAll(key).map(String).map((v) => v.trim()).filter(Boolean);

// ---------------------------------------------------------------------------
// General: public profile + business (feed the website, emails and JSON-LD)
// ---------------------------------------------------------------------------
const profileSchema = z.object({
  full_name: required(120, "Enter your name."),
  brand_name: required(80, "Enter the brand / business name."),
  professional_title: text(120),
  tagline: text(200),
  bio: text(1000),
  email,
  phone,
  phone_raw: text(20).refine((v) => v === "" || /^\+?\d{6,20}$/.test(v), "Digits only, optionally starting with +."),
  location: text(120),
  avatar_url: imagePath,
  socials: z.object({
    linkedin: httpsUrl,
    twitter: httpsUrl,
    facebook: httpsUrl,
    instagram: httpsUrl,
    youtube: httpsUrl,
  }),
});

export async function saveProfileSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(profileSchema, {
        full_name: str(formData, "full_name"),
        brand_name: str(formData, "brand_name"),
        professional_title: str(formData, "professional_title"),
        tagline: str(formData, "tagline"),
        bio: str(formData, "bio"),
        email: str(formData, "email"),
        phone: str(formData, "phone"),
        phone_raw: str(formData, "phone_raw").replace(/[\s().-]/g, ""),
        location: str(formData, "location"),
        avatar_url: str(formData, "avatar_url"),
        socials: Object.fromEntries(["linkedin", "twitter", "facebook", "instagram", "youtube"].map((k) => [k, str(formData, `socials_${k}`)])),
      });
      if (!parsed.ok) return parsed;
      const socials = Object.fromEntries(Object.entries(parsed.data.socials).filter(([, v]) => v));
      await saveSettingPatch(supabase, userId, "profile", { ...parsed.data, socials });
      updateTag(CONTENT_TAGS.settings);
      notifyIndexNow(indexNowPaths.profile());
      return { ok: true, message: "Public profile saved", summary: "Updated public profile settings" };
    },
    { activity: { action: "settings.profile_updated", entityType: "site_settings" } }
  );
}

const businessSchema = z.object({
  available_for_hire: z.boolean(),
  availability_text: text(200),
  preferred_project_types: list(20, 60),
  budget_options: list(20, 60),
  timeline_options: list(20, 60),
  default_currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter currency code such as USD or PHP."),
  public_email: optionalEmail,
  public_phone: phone,
  location: text(120),
});

export async function saveBusinessSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(businessSchema, {
        available_for_hire: bool(formData, "available_for_hire"),
        availability_text: str(formData, "availability_text"),
        preferred_project_types: all(formData, "preferred_project_types"),
        budget_options: all(formData, "budget_options"),
        timeline_options: all(formData, "timeline_options"),
        default_currency: str(formData, "default_currency"),
        public_email: str(formData, "public_email"),
        public_phone: str(formData, "public_phone"),
        location: str(formData, "location"),
      });
      if (!parsed.ok) return parsed;
      await saveSettingPatch(supabase, userId, "business", parsed.data);
      updateTag(CONTENT_TAGS.settings);
      notifyIndexNow(indexNowPaths.profile());
      return { ok: true, message: "Business settings saved", summary: "Updated business settings" };
    },
    { activity: { action: "settings.business_updated", entityType: "site_settings" } }
  );
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------
const analyticsSchema = z.object({
  enabled: z.boolean(),
  consent_mode: z.enum(["off", "notice", "opt_in"]),
  respect_gpc: z.boolean(),
  raw_retention_days: int(30, 1095),
  live_window_minutes: int(1, 60),
  exclude_studio_browsers: z.boolean(),
  timezone: z.string().trim().min(1).max(64).refine(isValidTimeZone, "Choose a valid time zone."),
});

export async function saveAnalyticsSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(analyticsSchema, {
        enabled: bool(formData, "enabled"),
        consent_mode: str(formData, "consent_mode"),
        respect_gpc: bool(formData, "respect_gpc"),
        raw_retention_days: str(formData, "raw_retention_days"),
        live_window_minutes: str(formData, "live_window_minutes"),
        exclude_studio_browsers: bool(formData, "exclude_studio_browsers"),
        timezone: str(formData, "timezone"),
      });
      if (!parsed.ok) return parsed;
      await saveSettingPatch(supabase, userId, "analytics", parsed.data);
      updateTag(CONTENT_TAGS.settings); // the public site reads these settings
      return { ok: true, message: "Analytics settings saved", summary: "Updated analytics settings" };
    },
    { activity: { action: "settings.analytics_updated", entityType: "site_settings" } }
  );
}

/** Owner only: roll up and delete raw analytics older than the retention window now. */
export async function purgeAnalyticsNow(): Promise<ActionResult> {
  return withAdmin(
    async ({ supabase }) => {
      const settings = await readSetting("analytics", supabase);
      const days = Math.min(1095, Math.max(30, Math.round(Number(settings.raw_retention_days) || 395)));
      const { data, error } = await supabase.rpc("analytics_apply_retention", { p_raw_days: days, p_tz: settings.timezone || "Asia/Manila" });
      if (error) throw new Error(`analytics_apply_retention: ${error.message}`);
      const result = (data ?? {}) as { sessions_deleted?: number; visitors_deleted?: number };
      const sessions = Number(result.sessions_deleted ?? 0);
      const visitors = Number(result.visitors_deleted ?? 0);
      return {
        ok: true,
        message: sessions || visitors ? `Removed ${sessions} sessions and ${visitors} visitors older than ${days} days` : `Nothing older than ${days} days to remove`,
        summary: `Purged raw analytics older than ${days} days (${sessions} sessions, ${visitors} visitors)`,
      };
    },
    { owner: true, activity: { action: "analytics.retention_applied", entityType: "analytics" } }
  );
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
const notificationsSchema = z.object({
  email_on_new_lead: z.boolean(),
  lead_email_recipient: email,
  deadline_days_ahead: int(0, 30),
  follow_up_reminders: z.boolean(),
  analytics_milestones: z.boolean(),
});

export async function saveNotificationSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(notificationsSchema, {
        email_on_new_lead: bool(formData, "email_on_new_lead"),
        lead_email_recipient: str(formData, "lead_email_recipient"),
        deadline_days_ahead: str(formData, "deadline_days_ahead"),
        follow_up_reminders: bool(formData, "follow_up_reminders"),
        analytics_milestones: bool(formData, "analytics_milestones"),
      });
      if (!parsed.ok) return parsed;
      await saveSettingPatch(supabase, userId, "notifications", parsed.data);
      return { ok: true, message: "Notification settings saved", summary: "Updated notification settings" };
    },
    { activity: { action: "settings.notifications_updated", entityType: "site_settings" } }
  );
}

// ---------------------------------------------------------------------------
// Monitoring
// ---------------------------------------------------------------------------
const monitoringSchema = z.object({
  uptime_enabled: z.boolean(),
  target_url: z
    .string()
    .trim()
    .max(300)
    .refine((v) => {
      try {
        const u = new URL(v);
        return (u.protocol === "https:" || u.protocol === "http:") && !u.username && !u.password;
      } catch {
        return false;
      }
    }, "Enter a full URL such as https://heyjohnry.com."),
  slow_response_ms: int(200, 30000),
  alert_on_down: z.boolean(),
});

export async function saveMonitoringSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  return withAdmin(
    async ({ supabase, userId }) => {
      const parsed = parse(monitoringSchema, {
        uptime_enabled: bool(formData, "uptime_enabled"),
        target_url: str(formData, "target_url"),
        slow_response_ms: str(formData, "slow_response_ms"),
        alert_on_down: bool(formData, "alert_on_down"),
      });
      if (!parsed.ok) return parsed;
      await saveSettingPatch(supabase, userId, "monitoring", parsed.data);
      return { ok: true, message: "Monitoring settings saved", summary: "Updated monitoring settings" };
    },
    { activity: { action: "settings.monitoring_updated", entityType: "site_settings" } }
  );
}
