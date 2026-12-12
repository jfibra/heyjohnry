import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/studio/auth";
import { ResetPasswordForm } from "../AuthForms";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const session = await getAdminSession();
  if (!session) redirect("/studio/login?m=link_expired");
  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <h1 className="font-studio-display text-[32px] font-semibold leading-tight tracking-[-0.02em] text-zinc-900">Choose a new password</h1>
        <p className="text-[15px] text-zinc-500">Signed in as {session.email}. Other sessions stay signed in until they expire; you can sign them out from Settings → Security.</p>
      </div>
      <ResetPasswordForm />
    </div>
  );
}
