import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/studio/auth";
import { ResetPasswordForm } from "../AuthForms";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const session = await getAdminSession();
  if (!session) redirect("/studio/login?m=link_expired");
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-[family-name:var(--font-outfit)] text-2xl font-semibold text-zinc-900">Choose a new password</h1>
        <p className="text-sm text-zinc-500">Signed in as {session.email}. Other sessions stay signed in until they expire; you can sign them out from Settings → Security.</p>
      </div>
      <ResetPasswordForm />
    </div>
  );
}
