import type { Metadata } from "next";
import { ForgotPasswordForm } from "../AuthForms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <h1 className="font-studio-display text-[32px] font-semibold leading-tight tracking-[-0.02em] text-zinc-900">Reset your password</h1>
        <p className="text-[15px] text-zinc-500">Enter your administrator email and we will send you a secure reset link.</p>
      </div>
      <ForgotPasswordForm />
    </div>
  );
}
