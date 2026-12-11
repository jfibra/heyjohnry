"use client";

import { useCallback, useEffect, useRef } from "react";
import { analyticsIds } from "@/lib/analytics/browser";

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

/**
 * Shared submission logic for the site's contact forms: adds the spam
 * honeypot and timing check, and links the inquiry to the visitor's
 * anonymous analytics session (ids only — the server looks up the rest).
 */
export function useInquiry() {
  const openedAt = useRef(0);
  const honeypot = useRef<HTMLInputElement>(null);

  useEffect(() => {
    openedAt.current = Date.now();
  }, []);

  const submit = useCallback(async (fields: InquiryFields): Promise<{ message: string }> => {
    const ids = analyticsIds();
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...fields,
        website: honeypot.current?.value || "",
        elapsedMs: openedAt.current ? Date.now() - openedAt.current : null,
        visitorId: ids?.visitorId ?? null,
        sessionId: ids?.sessionId ?? null,
        page: window.location.pathname,
      }),
    });
    const data = (await response.json().catch(() => ({}))) as { error?: string; message?: string };
    if (!response.ok) throw new Error(data.error || "Failed to submit project inquiry.");
    return { message: data.message || "Thank you! Your inquiry has been received." };
  }, []);

  const honeypotField = (
    <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
      <label>
        Leave this field empty
        <input ref={honeypot} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
      </label>
    </div>
  );

  return { submit, honeypotField };
}
