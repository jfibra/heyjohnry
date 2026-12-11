import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession, safeStudioPath } from "@/lib/studio/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { Notice } from "@/components/studio/ui/primitives";
import { LoginForm } from "../AuthForms";

export const metadata: Metadata = { title: "Sign in" };

const MESSAGES: Record<string, { tone: "info" | "warning" | "critical"; text: string }> = {
  link_expired: { tone: "warning", text: "That link is invalid or has expired. Request a new one." },
  signed_out: { tone: "info", text: "You have been signed out." },
  no_access: { tone: "critical", text: "This account does not have Studio access." },
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeStudioPath(sp.next) : undefined;
  if (await getAdminSession()) redirect(next ?? "/studio");
  const notice = typeof sp.m === "string" ? MESSAGES[sp.m] : undefined;

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-[family-name:var(--font-outfit)] text-2xl font-semibold text-zinc-900">Sign in to Studio</h1>
        <p className="text-sm text-zinc-500">Use your administrator email and password.</p>
      </div>
      {!isSupabaseConfigured() && (
        <Notice tone="critical" title="Supabase is not configured">
          Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
        </Notice>
      )}
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      <LoginForm next={next} />
    </div>
  );
}
