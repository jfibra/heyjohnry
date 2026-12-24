import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { CheckCircle2, AlertCircle } from "lucide-react";
import { verifyUnsubscribeToken } from "@/lib/gate/unsubscribe";
import { getSupabaseAdmin, hasSupabaseAdmin } from "@/lib/supabase/admin";

export const metadata: Metadata = {
  title: "Unsubscribe | HeyJohnry",
  robots: { index: false, follow: false },
};

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const email = verifyUnsubscribeToken(token);

  if (email && hasSupabaseAdmin()) {
    try {
      await getSupabaseAdmin()
        .from("leads")
        .update({
          consent_marketing: false,
          follow_up_consent: false,
          unsubscribed_at: new Date().toISOString(),
        })
        .ilike("email", email);
    } catch (err) {
      console.warn("Unsubscribe update failed:", err);
    }
  }

  return (
    <div className="bg-[#0d0d0d] min-h-[70vh] flex items-center justify-center px-4 py-20">
      <div className="max-w-lg w-full rounded-[20px] bg-[#141414] border border-white/10 p-8 text-center space-y-5">
        {email ? (
          <>
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <h1 className="font-display text-3xl font-bold uppercase text-white">
              You&apos;re unsubscribed
            </h1>
            <p className="text-sm text-[#b4b8bb] leading-relaxed">
              We&apos;ve removed <strong className="text-white">{email}</strong> from
              all marketing and follow-up emails. If you request a specific tool
              result in the future, you&apos;ll still receive only the report you asked for.
            </p>
          </>
        ) : (
          <>
            <AlertCircle className="w-12 h-12 text-[#e40a2d] mx-auto" />
            <h1 className="font-display text-3xl font-bold uppercase text-white">
              Invalid unsubscribe link
            </h1>
            <p className="text-sm text-[#b4b8bb] leading-relaxed">
              This unsubscribe link is missing or invalid. To opt out or request
              data deletion, email{" "}
              <a href="mailto:build@heyjohnry.com" className="text-[#e40a2d] underline">
                build@heyjohnry.com
              </a>
              .
            </p>
          </>
        )}
        <div className="pt-2">
          <Link
            href="/tools"
            className="inline-flex items-center justify-center rounded-full bg-[#e40a2d] hover:bg-white hover:text-[#0d0d0d] text-white font-display text-xs font-semibold uppercase tracking-widest px-6 py-3 transition-colors"
          >
            Back to Free Tools
          </Link>
        </div>
      </div>
    </div>
  );
}
