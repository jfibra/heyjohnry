import type { Metadata } from "next";
import { ForgotPasswordForm } from "../AuthForms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="font-[family-name:var(--font-outfit)] text-2xl font-semibold text-zinc-900">Reset your password</h1>
        <p className="text-sm text-zinc-500">Enter your administrator email and we will send you a secure reset link.</p>
      </div>
      <ForgotPasswordForm />
    </div>
  );
}
