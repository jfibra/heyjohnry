"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Mail, RotateCcw } from "lucide-react";
import { analyticsIds } from "@/lib/analytics/browser";
import { siteConfig } from "@/data/siteConfig";

export interface InquiryFields {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  projectType?: string;
  budget?: string;
  timeline?: string;
  message: string;
  referenceUrl?: string;
}

/** Which form sent the inquiry (shown as a tag in the notification email). */
export type InquirySource = "contact_page" | "quick_chat" | "homepage";

export type InquiryErrorKind = "network" | "validation" | "rate_limit" | "server";

export class InquiryError extends Error {
  constructor(
    message: string,
    public kind: InquiryErrorKind
  ) {
    super(message);
    this.name = "InquiryError";
  }
}

export type InquiryStatus = "idle" | "sending" | "success" | "error";

const TIMEOUT_MS = 20_000;

async function post(body: Record<string, unknown>): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } catch {
    throw new InquiryError(
      "Your message couldn't be sent: the connection dropped or timed out. Check your connection and try again. Your message is still here.",
      "network"
    );
  } finally {
    clearTimeout(timer);
  }
  const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
  if (response.ok) return data.message || "Thank you! Your inquiry has been received.";
  if (response.status === 400 || response.status === 413) {
    throw new InquiryError(data.error || "Please check the form and try again.", "validation");
  }
  if (response.status === 429) {
    throw new InquiryError(data.error || "Too many messages in a short time. Please wait a few minutes and try again.", "rate_limit");
  }
  throw new InquiryError(data.error || "Something went wrong on my end and your message wasn't sent.", "server");
}

/**
 * Shared submission logic for the site's contact forms: adds the spam
 * honeypot and timing check, links the inquiry to the visitor's anonymous
 * analytics session (ids only — the server looks up the rest), blocks
 * double submits and keeps an error the form can show with a retry. Forms
 * should only clear their fields after `submit` resolves to true.
 */
export function useInquiry(source: InquirySource = "contact_page") {
  const openedAt = useRef(0);
  const honeypot = useRef<HTMLInputElement>(null);
  const inFlight = useRef(false);
  const lastFields = useRef<InquiryFields | null>(null);
  const [status, setStatus] = useState<InquiryStatus>("idle");
  const [error, setError] = useState<InquiryError | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    openedAt.current = Date.now();
  }, []);

  const submit = useCallback(
    async (fields: InquiryFields): Promise<boolean> => {
      if (inFlight.current) return false;
      inFlight.current = true;
      lastFields.current = fields;
      setStatus("sending");
      setError(null);
      try {
        const ids = analyticsIds();
        const message = await post({
          ...fields,
          source,
          website: honeypot.current?.value || "",
          elapsedMs: openedAt.current ? Date.now() - openedAt.current : null,
          visitorId: ids?.visitorId ?? null,
          sessionId: ids?.sessionId ?? null,
          page: window.location.pathname,
        });
        setSuccessMessage(message);
        setStatus("success");
        return true;
      } catch (err) {
        setError(err instanceof InquiryError ? err : new InquiryError("Something went wrong and your message wasn't sent.", "server"));
        setStatus("error");
        return false;
      } finally {
        inFlight.current = false;
      }
    },
    [source]
  );

  const retry = useCallback(() => (lastFields.current ? submit(lastFields.current) : Promise.resolve(false)), [submit]);

  /** Back to an empty form after a successful send ("Send another message"). */
  const reset = useCallback(() => {
    setStatus("idle");
    setError(null);
    setSuccessMessage(null);
    openedAt.current = Date.now();
  }, []);

  const honeypotField = (
    <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
      <label>
        Leave this field empty
        <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );

  return { submit, retry, reset, status, sending: status === "sending", error, successMessage, honeypotField };
}

/** mailto: link that carries the visitor's message, for when the form fails. */
export function directEmailHref(fields?: Partial<InquiryFields>): string {
  const subject = fields?.projectType ? `Project inquiry: ${fields.projectType}` : "Project inquiry";
  const body = [fields?.message?.slice(0, 1500), fields?.name ? `\n— ${fields.name}` : ""].filter(Boolean).join("\n");
  return `mailto:${siteConfig.email}?subject=${encodeURIComponent(subject)}${body ? `&body=${encodeURIComponent(body)}` : ""}`;
}

/**
 * Visible error for a failed submission, with a retry and a direct-email
 * fallback (the email is prefilled with the visitor's message).
 */
export function InquiryErrorNotice({
  error,
  onRetry,
  fields,
  compact = false,
}: {
  error: InquiryError;
  onRetry: () => void;
  fields?: Partial<InquiryFields>;
  compact?: boolean;
}) {
  const canRetry = error.kind !== "validation";
  return (
    <div
      role="alert"
      className={`rounded-xl border border-[#e40a2d]/40 bg-[#e40a2d]/10 text-white ${compact ? "p-3 text-xs" : "p-4 text-sm"}`}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className={`${compact ? "w-4 h-4" : "w-5 h-5"} text-[#e40a2d] shrink-0 mt-0.5`} aria-hidden="true" />
        <div className="space-y-2.5 min-w-0">
          <p className="leading-relaxed">{error.message}</p>
          <div className="flex flex-wrap items-center gap-2">
            {canRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#e40a2d] hover:bg-white hover:text-[#0d0d0d] px-3.5 py-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-white transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Try again
              </button>
            )}
            <a
              href={directEmailHref(fields)}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/20 hover:border-[#e40a2d] px-3.5 py-1.5 font-display text-[11px] font-bold uppercase tracking-wider text-white transition-colors"
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              Email me directly
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
