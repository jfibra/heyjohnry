import "server-only";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";
import {
  GATE_DEFAULTS,
  getToolGateSpec,
  NEVER_GATED_SLUGS,
  resolveEffectiveGateMode,
  type GateMode,
} from "./config";
import { createUnsubscribeToken } from "./unsubscribe";

export interface ResolvedToolGateConfig {
  slug: string;
  name: string;
  group: "A" | "B" | "C" | "never";
  mode: GateMode;
  heading: string;
  buttonText: string;
}

/** Reads per-tool gate settings from `developer_tools` with safe defaults. */
export async function getToolGateConfig(slug: string): Promise<ResolvedToolGateConfig> {
  const spec = getToolGateSpec(slug);
  let dbMode: GateMode | null = null;
  let dbHeading: string | null = null;
  let dbButton: string | null = null;

  if (!NEVER_GATED_SLUGS.has(spec.slug) && hasSupabaseAdmin()) {
    try {
      const { data } = await getSupabaseAdmin()
        .from("developer_tools")
        .select("email_gate, gate_heading, gate_button_text")
        .eq("slug", spec.slug)
        .maybeSingle();
      if (data) {
        if (data.email_gate === "off" || data.email_gate === "optional" || data.email_gate === "required") {
          dbMode = data.email_gate;
        }
        if (typeof data.gate_heading === "string" && data.gate_heading.trim()) {
          dbHeading = data.gate_heading.trim();
        }
        if (typeof data.gate_button_text === "string" && data.gate_button_text.trim()) {
          dbButton = data.gate_button_text.trim();
        }
      }
    } catch {
      // Fallback safely before migration runs or when DB is offline
    }
  }

  const mode = resolveEffectiveGateMode(spec.slug, dbMode);
  return {
    slug: spec.slug,
    name: spec.name,
    group: spec.group,
    mode,
    heading: dbHeading || GATE_DEFAULTS.heading,
    buttonText:
      dbButton || (mode === "optional" ? GATE_DEFAULTS.buttonOptional : GATE_DEFAULTS.buttonRequired),
  };
}

export interface SaveToolLeadInput {
  email: string;
  name?: string | null;
  toolSlug: string;
  toolName: string;
  consentResult: boolean;
  consentMarketing: boolean;
  checkedUrl?: string | null;
  checkedDomain?: string | null;
  score?: number | null;
  grade?: string | null;
  /** When true, logs a repeat visit from the 30-day cookie without creating duplicate leads. */
  isRepeatCookieUse?: boolean;
}

/**
 * Saves or updates a tool lead in `public.leads`.
 * Stores ONLY email, name, consents+timestamps, source="tool:{slug}", tool name,
 * and for URL tools checkedUrl/domain/score/grade. Never stores pasted/uploaded content.
 */
export async function saveToolLead(input: SaveToolLeadInput): Promise<{ leadId: string | null }> {
  if (!hasSupabaseAdmin()) return { leadId: null };
  const admin = getSupabaseAdmin();
  const spec = getToolGateSpec(input.toolSlug);
  const nowIso = new Date().toISOString();
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = (input.name?.trim() || cleanEmail.split("@")[0] || "Visitor").slice(0, 160);
  const unsubToken = createUnsubscribeToken(cleanEmail);

  const safeUrl = spec.isUrlTool && input.checkedUrl ? input.checkedUrl.slice(0, 2048) : null;
  const safeDomain = spec.isUrlTool && input.checkedDomain ? input.checkedDomain.slice(0, 253) : null;
  const safeScore = spec.isUrlTool && typeof input.score === "number" ? Math.round(input.score) : null;
  const safeGrade = spec.isUrlTool && input.grade ? input.grade.slice(0, 8) : null;

  try {
    // Check for an existing tool lead for this email so repeat uses increment tool_uses_count
    const { data: existing } = await admin
      .from("leads")
      .select("id, tool_uses_count, consent_marketing, unsubscribed_at")
      .ilike("email", cleanEmail)
      .like("source", "tool:%")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      const updates: Record<string, unknown> = {
        last_tool_used_at: nowIso,
        tool_uses_count: (existing.tool_uses_count || 1) + 1,
        tool_slug: spec.slug,
        tool_name: input.toolName,
      };
      if (input.name?.trim()) updates.full_name = cleanName;
      if (safeUrl) updates.checked_url = safeUrl;
      if (safeDomain) updates.checked_domain = safeDomain;
      if (safeScore !== null) updates.result_score = safeScore;
      if (safeGrade) updates.result_grade = safeGrade;
      if (!input.isRepeatCookieUse && input.consentResult) {
        updates.consent_result = true;
        updates.consent_result_at = nowIso;
      }
      // Never re-enable marketing consent if the person explicitly unsubscribed, unless they newly tick it
      if (!input.isRepeatCookieUse && input.consentMarketing && !existing.unsubscribed_at) {
        updates.consent_marketing = true;
        updates.consent_marketing_at = nowIso;
        updates.follow_up_consent = true;
      }

      await admin.from("leads").update(updates).eq("id", existing.id);
      return { leadId: existing.id };
    }

    const descriptionParts = [
      `Unlocked ${input.toolName}`,
      safeDomain ? `for ${safeDomain}` : null,
      safeScore !== null ? `(${safeScore}/100${safeGrade ? ` ${safeGrade}` : ""})` : null,
    ].filter(Boolean);

    const { data: inserted, error } = await admin
      .from("leads")
      .insert({
        full_name: cleanName,
        email: cleanEmail,
        description: descriptionParts.join(" "),
        reference_url: safeUrl,
        source: `tool:${spec.slug}`,
        status: "new",
        notification_status: "skipped",
        landing_page: `/tools/${spec.slug}`,
        utm_source: "tools",
        utm_medium: "result_gate",
        utm_campaign: spec.slug,
        consent_result: input.consentResult,
        consent_result_at: input.consentResult ? nowIso : null,
        consent_marketing: input.consentMarketing,
        consent_marketing_at: input.consentMarketing ? nowIso : null,
        follow_up_consent: input.consentMarketing,
        tool_slug: spec.slug,
        tool_name: input.toolName,
        checked_url: safeUrl,
        checked_domain: safeDomain,
        result_score: safeScore,
        result_grade: safeGrade,
        unsubscribe_token: unsubToken,
        last_tool_used_at: nowIso,
        tool_uses_count: 1,
      })
      .select("id")
      .maybeSingle();

    if (error) {
      console.warn("Tool lead insert failed:", error.message);
      return { leadId: null };
    }
    return { leadId: inserted?.id ?? null };
  } catch (err) {
    console.warn("saveToolLead error:", err);
    return { leadId: null };
  }
}

/** Saves a 30-day shareable interactive report for Group A URL checkers. */
export async function saveShareableToolReport(input: {
  toolSlug: string;
  toolName: string;
  url: string;
  domain: string;
  headline: string;
  score?: number | null;
  grade?: string | null;
  payload: Record<string, unknown>;
}): Promise<string | null> {
  if (!hasSupabaseAdmin()) return null;
  try {
    const { data, error } = await getSupabaseAdmin()
      .from("tool_result_reports")
      .insert({
        tool_slug: input.toolSlug,
        tool_name: input.toolName,
        url: input.url.slice(0, 2048),
        domain: input.domain.slice(0, 253),
        headline: input.headline.slice(0, 300),
        score: typeof input.score === "number" ? Math.round(input.score) : null,
        grade: input.grade ? input.grade.slice(0, 8) : null,
        payload: input.payload,
      })
      .select("id")
      .maybeSingle();
    if (error || !data?.id) return null;
    return data.id as string;
  } catch {
    return null;
  }
}
